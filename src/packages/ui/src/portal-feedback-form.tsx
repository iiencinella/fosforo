import { type FormEvent, useState, useSyncExternalStore } from "react";
import {
  PORTAL_FORM_MESSAGES,
  type PortalFieldErrors,
  type PortalFormBanner,
  type PortalFormStatus,
  focusFirstInvalidField,
  postPortalForm,
} from "./portal-form-utils.js";

export type PortalFeedbackFormProps = {
  initialBanner?: PortalFormBanner | null;
};

const FIELD_ORDER = [
  { errorKeys: ["name"], id: "name" },
  { errorKeys: ["contact_channel"], id: "contact_channel" },
  { errorKeys: ["category"], id: "category" },
  { errorKeys: ["message"], id: "message" },
  { errorKeys: ["privacy"], id: "privacy" },
] as const;

function subscribeToHydration() {
  return () => {};
}

function getClientSnapshot() {
  return true;
}

function getServerSnapshot() {
  return false;
}

export function PortalFeedbackForm({
  initialBanner = null,
}: PortalFeedbackFormProps) {
  const [status, setStatus] = useState<PortalFormStatus>(
    initialBanner?.status ?? "idle",
  );
  const [feedback, setFeedback] = useState(initialBanner?.message ?? "");
  const [fieldErrors, setFieldErrors] = useState<PortalFieldErrors>({});
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const name = String(formData.get("name") ?? "").trim();
    const contactChannel = String(formData.get("contact_channel") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();

    const errors: PortalFieldErrors = {};
    if (!name) {
      errors.name = "Ingresá tu nombre.";
    } else if (name.length > 100) {
      errors.name = "El nombre puede tener hasta 100 caracteres.";
    }
    if (!contactChannel) {
      errors.contact_channel = "Ingresá un email u otro medio de contacto.";
    } else if (contactChannel.length > 120) {
      errors.contact_channel =
        "El medio de contacto puede tener hasta 120 caracteres.";
    }
    if (
      category !== "producto" &&
      category !== "contenido" &&
      category !== "ux"
    ) {
      errors.category = "Elegí una categoría para tu sugerencia.";
    }
    if (!message) {
      errors.message =
        "Contanos un poco más sobre tu idea (mínimo 20 caracteres).";
    } else if (message.length < 20) {
      errors.message =
        "Contanos un poco más sobre tu idea (mínimo 20 caracteres).";
    } else if (message.length > 1000) {
      errors.message = "El mensaje puede tener hasta 1000 caracteres.";
    }
    if (!privacyAccepted) {
      errors.privacy = PORTAL_FORM_MESSAGES.privacy;
    }

    if (Object.keys(errors).length > 0) {
      setStatus("error");
      setFeedback(PORTAL_FORM_MESSAGES.validation);
      setFieldErrors(errors);
      focusFirstInvalidField(form, errors, FIELD_ORDER);
      return;
    }

    setStatus("pending");
    setFeedback(PORTAL_FORM_MESSAGES.sending);
    setFieldErrors({});

    const result = await postPortalForm({
      endpoint: "/api/feedback",
      payload: {
        name,
        contact_channel: contactChannel,
        category,
        message,
        privacy: privacyAccepted,
      },
      fallbackSuccessMessage: PORTAL_FORM_MESSAGES.feedbackSuccess,
    });

    if (!result.ok) {
      setStatus("error");
      setFeedback(result.message);
      setFieldErrors(result.fieldErrors);
      focusFirstInvalidField(form, result.fieldErrors, FIELD_ORDER);
      return;
    }

    setStatus("success");
    setFeedback(result.message);
    setFieldErrors({});
    setPrivacyAccepted(false);
    form.reset();
  }

  return (
    <form
      className="form"
      method="post"
      action="/api/feedback"
      noValidate
      aria-busy={status === "pending"}
      onSubmit={handleSubmit}
    >
      <div className="form-row">
        <label htmlFor="name">Nombre</label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          required
          maxLength={100}
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={
            fieldErrors.name ? "feedback-name-error" : undefined
          }
        />
        {fieldErrors.name ? (
          <p className="form-field-error" id="feedback-name-error">
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="contact_channel">Email o medio de contacto</label>
        <input
          id="contact_channel"
          name="contact_channel"
          autoComplete="email"
          required
          maxLength={120}
          aria-invalid={fieldErrors.contact_channel ? true : undefined}
          aria-describedby={
            fieldErrors.contact_channel
              ? "feedback-contact-channel-error"
              : undefined
          }
        />
        {fieldErrors.contact_channel ? (
          <p className="form-field-error" id="feedback-contact-channel-error">
            {fieldErrors.contact_channel}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="category">Categoría</label>
        <select
          id="category"
          name="category"
          required
          aria-invalid={fieldErrors.category ? true : undefined}
          aria-describedby={
            fieldErrors.category ? "feedback-category-error" : undefined
          }
        >
          <option value="">Seleccionar</option>
          <option value="producto">Producto</option>
          <option value="contenido">Contenido</option>
          <option value="ux">Experiencia de usuario</option>
        </select>
        {fieldErrors.category ? (
          <p className="form-field-error" id="feedback-category-error">
            {fieldErrors.category}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="message">Mensaje</label>
        <textarea
          id="message"
          name="message"
          required
          minLength={20}
          maxLength={1000}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={
            fieldErrors.message ? "feedback-message-error" : undefined
          }
        />
        {fieldErrors.message ? (
          <p className="form-field-error" id="feedback-message-error">
            {fieldErrors.message}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label className="form-check" htmlFor="privacy">
          <input
            id="privacy"
            name="privacy"
            type="checkbox"
            value="true"
            required
            checked={privacyAccepted}
            onChange={(event) =>
              setPrivacyAccepted(event.currentTarget.checked)
            }
            aria-invalid={fieldErrors.privacy ? true : undefined}
            aria-describedby={
              fieldErrors.privacy
                ? "feedback-privacy-error"
                : "feedback-privacy-note"
            }
          />
          <span>
            Acepto que Fósforo use mis datos para revisar esta sugerencia y
            responderme si hace falta, según el aviso de privacidad.
          </span>
        </label>
        <p className="form-privacy-note" id="feedback-privacy-note">
          Usamos tus datos solo para revisar tu sugerencia y responderte si hace
          falta. Podés leer cómo los tratamos en{" "}
          <a href="/privacidad">el aviso de privacidad</a>.
        </p>
        {fieldErrors.privacy ? (
          <p className="form-field-error" id="feedback-privacy-error">
            {fieldErrors.privacy}
          </p>
        ) : null}
      </div>

      <button
        className="button"
        type="submit"
        disabled={status === "pending" || (hydrated && !privacyAccepted)}
      >
        {status === "pending" ? "Enviando tu mensaje..." : "Enviar sugerencia"}
      </button>

      {feedback ? (
        <p
          className={`form-status ${status}`}
          role={status === "error" ? "alert" : "status"}
          aria-live={status === "error" ? "assertive" : "polite"}
          aria-atomic="true"
        >
          {feedback}
        </p>
      ) : null}
    </form>
  );
}
