/**
 * Comprobación parcial de geometría con Firefox WebDriver BiDi, sin dependencias.
 * El navegador debe usar un perfil temporal y exponer BiDi solo en localhost:9222.
 */
const [baseArgument, ...paths] = process.argv.slice(2);
if (!baseArgument || paths.length === 0) {
  console.error('Uso: node scripts/qa-movil-viewport.mjs <origen> <ruta> [ruta ...]');
  process.exit(2);
}

const base = new URL(baseArgument);
if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
  throw new Error('El origen debe ser HTTP(S), sin credenciales, parámetros ni fragmento.');
}
const targets = paths.map((path) => {
  const url = new URL(path, base.origin);
  if (url.origin !== base.origin || url.username || url.password) {
    throw new Error('Todas las rutas deben pertenecer al mismo origen.');
  }
  return url;
});

const viewports = [[320, 640], [360, 800], [390, 844], [430, 932], [768, 1024], [900, 1024], [844, 390], [1440, 900]];
const socket = new WebSocket('ws://127.0.0.1:9222/session');
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Firefox BiDi no respondió en localhost:9222.')), 10000);
  socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
  socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('No se pudo conectar a Firefox BiDi.')); }, { once: true });
});

const pending = new Map();
let sequence = 0;
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  const request = pending.get(message.id);
  if (!request) return;
  pending.delete(message.id);
  clearTimeout(request.timer);
  if (message.type === 'error') request.reject(new Error(`${message.error}: ${message.message}`));
  else request.resolve(message.result);
});
socket.addEventListener('close', () => {
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(new Error('La conexión con Firefox se cerró.'));
  }
  pending.clear();
});
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Firefox no respondió a ${method}.`));
    }, 60000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

let sessionStarted = false;
try {
  await send('session.new', { capabilities: {} });
  sessionStarted = true;
  const { context } = await send('browsingContext.create', { type: 'tab' });
  const results = [];
  for (const [index, target] of targets.entries()) {
    await send('browsingContext.navigate', { context, url: target.href, wait: 'complete' });
    for (const [width, height] of viewports) {
      await send('browsingContext.setViewport', { context, viewport: { width, height }, devicePixelRatio: 1 });
      const evaluated = await send('script.evaluate', {
        target: { context },
        awaitPromise: true,
        expression: `JSON.stringify({innerWidth,innerHeight,documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,menu:(()=>{const el=document.querySelector('.nav-toggle');return el ? getComputedStyle(el).display!=='none' : null})(),theme:document.documentElement.dataset.theme||null})`,
      });
      if (evaluated.type === 'exception' || typeof evaluated.result?.value !== 'string') {
        throw new Error(`No se pudo inspeccionar la ruta ${index + 1}.`);
      }
      // No se imprimen query params ni fragmentos, que podrían contener datos sensibles.
      results.push({ route: target.pathname, routeIndex: index + 1, width, height, ...JSON.parse(evaluated.result.value) });
    }
  }
  console.log(JSON.stringify(results, null, 2));
  console.error('Solo mide ancho de documento, visibilidad CSS del menú y tema; no valida HTTP, interacciones, zoom, áreas seguras ni dispositivos reales.');
  if (results.some((result) => result.documentWidth > result.innerWidth || result.bodyWidth > result.innerWidth)) process.exitCode = 1;
} finally {
  if (sessionStarted) await send('session.end').catch(() => undefined);
  socket.close();
}
