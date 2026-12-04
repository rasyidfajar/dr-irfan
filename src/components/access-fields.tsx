"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { accountHref, portalDestination, type AccountPath } from "@/lib/account-routes";
import { useTask } from "./demo-provider";

export function useAccountHref() {
  const next = portalDestination(useSearchParams().get("next"));
  return (path: AccountPath, extra?: Record<string, string>) => accountHref(path, next, extra);
}

export function useAccountForm() {
  const task = useTask();
  return { ...task, formError: Object.keys(task.fields).length ? "" : task.error };
}

export function AccessForm({
  fields,
  onSubmit,
  children,
}: {
  fields: Record<string, string>;
  onSubmit: (form: FormData) => void;
  children: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [fields]);
  return (
    <form
      className="access-form"
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget));
      }}
    >
      {children}
    </form>
  );
}

export function AccessHeading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="access-heading">
      <h1 id="access-title">{title}</h1>
      <p>{children}</p>
    </header>
  );
}

type AccessInputProps = Pick<
  ComponentProps<"input">,
  "name" | "type" | "autoComplete" | "placeholder" | "maxLength"
> & {
  label: string;
  hint?: string;
  error?: string;
  action?: ReactNode;
};
export function AccessInput({
  label,
  type = "text",
  hint,
  error,
  action,
  ...props
}: AccessInputProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const description = [hint && id + "-hint", error && id + "-error"].filter(Boolean).join(" ");
  return (
    <div className="access-field">
      <div className="access-label">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      <div className={password ? "password-control" : undefined}>
        <Input
          {...props}
          id={id}
          type={password && visible ? "text" : type}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={description || undefined}
        />
        {password && (
          <button
            type="button"
            className="password-toggle"
            aria-label={(visible ? "Sembunyikan " : "Tampilkan ") + label.toLowerCase()}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {hint && <small id={id + "-hint"}>{hint}</small>}
      {error && (
        <span className="field-error" id={id + "-error"}>
          {error}
        </span>
      )}
    </div>
  );
}

export function NewPasswordFields({ fields }: { fields: Record<string, string> }) {
  return (
    <>
      <AccessInput
        name="password"
        type="password"
        autoComplete="new-password"
        label="Kata sandi baru"
        hint="Gunakan minimal 8 karakter."
        error={fields.password}
      />
      <AccessInput
        name="passwordConfirmation"
        type="password"
        autoComplete="new-password"
        label="Ulangi kata sandi"
        error={fields.passwordConfirmation}
      />
    </>
  );
}

export function AccessSubmit({
  busy,
  pending,
  children,
}: {
  busy: boolean;
  pending: string;
  children: ReactNode;
}) {
  return (
    <Button type="submit" className="access-submit" disabled={busy}>
      {busy ? (
        <>
          <LoaderCircle className="spin" /> {pending}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

export const formValue = (form: FormData, key: string) => String(form.get(key) ?? "");
