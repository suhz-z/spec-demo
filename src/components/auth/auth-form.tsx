"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { navigateTo } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";

export type AuthMode = "signin" | "signup";

type AuthFormProps = {
  mode: AuthMode;
  next: string;
};

type FieldName = "fullName" | "email" | "password";
type FieldErrors = Partial<Record<FieldName, string>>;
type FormValues = Record<FieldName, string>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return "That email and password do not match. Please try again.";
    case "email_taken":
      return "An account already exists with that email. Sign in instead.";
    case "invalid_request":
      return "Check the details you entered and try again.";
    case "invalid_origin":
      return "This request could not be verified. Reload the page and try again.";
    default:
      return "We could not complete that request right now. Please try again.";
  }
}

function validateField(
  field: FieldName,
  values: FormValues,
  isSignUp: boolean,
): string | undefined {
  if (field === "fullName") {
    if (!isSignUp) return undefined;
    const name = values.fullName.trim();
    if (!name) return "Enter your full name.";
    if (name.length < 2) return "Use at least 2 characters.";
    if (name.length > 160) return "Use 160 characters or fewer.";
    return undefined;
  }

  if (field === "email") {
    const email = values.email.trim();
    if (!email) return "Enter your email address.";
    if (!EMAIL_PATTERN.test(email)) return "Enter a valid email address.";
    return undefined;
  }

  if (!values.password) return "Enter your password.";
  if (isSignUp && values.password.length < 10) return "Use at least 10 characters.";
  if (values.password.length > 128) return "Use 128 characters or fewer.";
  return undefined;
}

export function AuthForm({ mode, next }: AuthFormProps) {
  const isSignUp = mode === "signup";
  const [values, setValues] = useState<FormValues>({ fullName: "", email: "", password: "" });
  const [dirty, setDirty] = useState<Record<FieldName, boolean>>({
    fullName: false,
    email: false,
    password: false,
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function errorsFor(nextValues: FormValues, nextDirty: Record<FieldName, boolean>): FieldErrors {
    const errors: FieldErrors = {};
    for (const field of ["fullName", "email", "password"] as const) {
      if (!nextDirty[field]) continue;
      const message = validateField(field, nextValues, isSignUp);
      if (message) errors[field] = message;
    }
    return errors;
  }

  function update(field: FieldName, value: string) {
    const nextValues = { ...values, [field]: value };
    const nextDirty = { ...dirty, [field]: true };
    setValues(nextValues);
    setDirty(nextDirty);
    setFieldErrors(errorsFor(nextValues, nextDirty));
    if (formError) setFormError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const allFields: Record<FieldName, boolean> = { fullName: true, email: true, password: true };
    const validation = errorsFor(values, allFields);
    setFieldErrors(validation);
    setFormError(null);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isSignUp
            ? {
                fullName: values.fullName.trim(),
                email: values.email.trim(),
                password: values.password,
              }
            : { email: values.email.trim(), password: values.password },
        ),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const code =
          typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
        const reason = typeof code === "string" ? code : undefined;
        if (reason === "email_taken") {
          setFieldErrors({ email: errorMessage(reason) });
        } else if (reason === "invalid_credentials") {
          setFieldErrors({ password: "That email and password do not match." });
        } else {
          setFormError(errorMessage(reason));
        }
        return;
      }
      // Full navigation is intentional. The session cookie was just set by the
      // fetch response, but the client router can still hold the anonymous
      // redirect to the login page for `next` (the guest arrived via the flow
      // gate). A hard load forces a fresh server render with the new cookie
      // instead of replaying a cached redirect or racing a refresh.
      navigateTo(next);
    } catch {
      setFormError("We could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const otherMode = isSignUp ? "signin" : "signup";
  const otherLabel = isSignUp ? "Sign in" : "Create an account";
  const otherHref = `/${otherMode}?next=${encodeURIComponent(next)}`;

  return (
    <form className="sg-auth-form" noValidate onSubmit={submit}>
      {formError ? (
        <p className="sg-auth-error" role="alert">
          {formError}
        </p>
      ) : null}

      {isSignUp ? (
        <TextField
          label="Full name"
          name="fullName"
          autoComplete="name"
          value={values.fullName}
          onChange={(event) => update("fullName", event.target.value)}
          error={fieldErrors.fullName}
          required
        />
      ) : null}

      <TextField
        label="Email address"
        type="email"
        name="email"
        autoComplete="email"
        value={values.email}
        onChange={(event) => update("email", event.target.value)}
        error={fieldErrors.email}
        required
      />

      <TextField
        label="Password"
        type="password"
        name="password"
        autoComplete={isSignUp ? "new-password" : "current-password"}
        value={values.password}
        onChange={(event) => update("password", event.target.value)}
        hint={isSignUp && !fieldErrors.password ? "Use at least 10 characters." : undefined}
        error={fieldErrors.password}
        minLength={isSignUp ? 10 : undefined}
        required
      />

      <Button className="sg-cta" type="submit" isLoading={submitting} block>
        {isSignUp ? "Create account" : "Sign in"}
      </Button>

      <p className="sg-auth-alt">
        {isSignUp ? "Already have an account? " : "New to Spectra Gardens? "}
        <Link className="sg-text-link" href={otherHref}>
          {otherLabel}
        </Link>
      </p>
    </form>
  );
}
