import { type FormEvent, useState, useSyncExternalStore } from "react";
import {
  PORTAL_FORM_MESSAGES,
  type PortalFieldErrors,
  type PortalFormBanner,
  type PortalFormStatus,
  focusFirstInvalidField,
  isValidEmail,
  postPortalForm,
} from "./portal-form-utils.js";

export type PortalContactFormProps = {
  initialBanner?: PortalFormBanner | null;
};

const FIELD_ORDER = [
  { errorKeys: ["firstName", "name"], id: "firstName" },
  { errorKeys: ["lastName"], id: "lastName" },
  { errorKeys: ["email"], id: "email" },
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

function mapServerFieldErrors(
  fieldErrors: PortalFieldErrors,
): PortalFieldErrors {
  const mapped = { ...fieldErrors };

  if (mapped.name && !mapped.firstName) {
    mapped.firstName = mapped.name;
  }

  return mapped;
}

export function PortalContactForm({
  initialBanner = null,
}: PortalContactFormProps) {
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

    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();
    const fullName = `${firstName} ${lastName}`.trim();

    const errors: PortalFieldErrors = {};
    if (!firstName) {
      errors.firstName = "Ingresá tu nombre.";
    }
    if (!lastName) {
      errors.lastName = "Ingresá tu apellido.";
    }
    if (fullName.length > 100) {
      errors.firstName = "El nombre puede tener hasta 100 caracteres.";
    }
    if (!email) {
      errors.email = "Ingresá un email para que podamos responderte.";
    } else if (!isValidEmail(email)) {
      errors.email =
        "Revisá el email. Debe tener el formato nombre@correo.com.";
    }
    if (!message) {
      errors.message = "Escribí tu consulta.";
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
      endpoint: "/api/contact",
      payload: {
        name: fullName,
        email,
        message,
        privacy: privacyAccepted,
      },
      fallbackSuccessMessage: PORTAL_FORM_MESSAGES.contactSuccess,
    });

    if (!result.ok) {
      const mappedErrors = mapServerFieldErrors(result.fieldErrors);
      setStatus("error");
      setFeedback(result.message);
      setFieldErrors(mappedErrors);
      focusFirstInvalidField(form, mappedErrors, FIELD_ORDER);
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
      action="/api/contact"
      noValidate
      aria-busy={status === "pending"}
      onSubmit={handleSubmit}
    >
      <div className="form-row">
        <label htmlFor="firstName">Nombre</label>
        <input
          id="firstName"
          name="firstName"
          autoComplete="given-name"
          required
          maxLength={60}
          aria-invalid={fieldErrors.firstName ? true : undefined}
          aria-describedby={
            fieldErrors.firstName ? "contact-first-name-error" : undefined
          }
        />
        {fieldErrors.firstName ? (
          <p className="form-field-error" id="contact-first-name-error">
            {fieldErrors.firstName}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="lastName">Apellido</label>
        <input
          id="lastName"
          name="lastName"
          autoComplete="family-name"
          required
          maxLength={60}
          aria-invalid={fieldErrors.lastName ? true : undefined}
          aria-describedby={
            fieldErrors.lastName ? "contact-last-name-error" : undefined
          }
        />
        {fieldErrors.lastName ? (
          <p className="form-field-error" id="contact-last-name-error">
            {fieldErrors.lastName}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={120}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={
            fieldErrors.email ? "contact-email-error" : undefined
          }
        />
        {fieldErrors.email ? (
          <p className="form-field-error" id="contact-email-error">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="message">Mensaje</label>
        <textarea
          id="message"
          name="message"
          required
          maxLength={1000}
          aria-invalid={fieldErrors.message ? true : undefined}
          aria-describedby={
            fieldErrors.message ? "contact-message-error" : undefined
          }
        />
        {fieldErrors.message ? (
          <p className="form-field-error" id="contact-message-error">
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
                ? "contact-privacy-error"
                : "contact-privacy-note"
            }
          />
          <span>
            Acepto que Fósforo use mis datos para responder este mensaje, según
            el aviso de privacidad.
          </span>
        </label>
        <p className="form-privacy-note" id="contact-privacy-note">
          Usamos tu nombre, email y mensaje solo para responder tu consulta.
          Podés leer cómo los tratamos en{" "}
          <a href="/privacidad">el aviso de privacidad</a>.
        </p>
        {fieldErrors.privacy ? (
          <p className="form-field-error" id="contact-privacy-error">
            {fieldErrors.privacy}
          </p>
        ) : null}
      </div>

      <button
        className="button"
        type="submit"
        disabled={status === "pending" || (hydrated && !privacyAccepted)}
      >
        {status === "pending" ? "Enviando tu mensaje..." : "Enviar mensaje"}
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
