"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, MailOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useDemo } from "./demo-provider";
import { ErrorText } from "./shared";
import {
  AccessForm,
  AccessHeading,
  AccessInput,
  AccessSubmit,
  formValue,
  NewPasswordFields,
  useAccountForm,
  useAccountHref,
} from "./access-fields";

function RequestLink() {
  const { mutate } = useDemo();
  const task = useAccountForm();
  const href = useAccountHref();
  const [preview, setPreview] = useState<{ email: string; token: string } | null>(null);
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview) message.current?.focus();
  }, [preview]);
  if (preview) {
    return (
      <div ref={message} tabIndex={-1} className="recovery-preview">
        <AccessHeading title="Periksa email simulasi">
          Jika email Anda terdaftar, tautan pemulihan dapat digunakan selama 15 menit.
        </AccessHeading>
        <div className="mock-letter">
          <div className="letter-heading">
            <MailOpen size={23} />
            <div>
              <strong>Email simulasi</strong>
              <p>Kepada {preview.email}</p>
            </div>
          </div>
          <p>Buka tautan di browser ini untuk membuat kata sandi baru.</p>
          <Button asChild className="access-submit">
            <Link href={href("/lupa-password", { token: preview.token })}>
              Buka tautan pemulihan <ArrowRight size={17} />
            </Link>
          </Button>
        </div>
        <button type="button" className="access-link" onClick={() => setPreview(null)}>
          Gunakan alamat lain
        </button>
      </div>
    );
  }
  return (
    <>
      <AccessHeading title="Lupa kata sandi?">
        Masukkan email akun pasien. Tautan pemulihan akan ditampilkan di sini sebagai email
        simulasi.
      </AccessHeading>
      <AccessForm
        fields={task.fields}
        onSubmit={(form) => {
          const email = formValue(form, "email").trim();
          void task.run(async () => {
            const token = await mutate({ type: "requestReset", email });
            if (!token) throw new Error("Tautan pemulihan belum tersedia.");
            setPreview({ email, token });
          });
        }}
      >
        <AccessInput
          name="email"
          type="email"
          label="Alamat email"
          autoComplete="email"
          placeholder="nama@contoh.test"
          error={task.fields.email}
        />
        <ErrorText>{task.formError}</ErrorText>
        <AccessSubmit busy={task.busy} pending="Membuat tautan…">
          Kirim tautan pemulihan <ArrowRight size={17} />
        </AccessSubmit>
      </AccessForm>
    </>
  );
}

function ResetPassword({ token }: { token: string }) {
  const { mutate } = useDemo();
  const task = useAccountForm();
  const router = useRouter();
  const href = useAccountHref();
  return (
    <>
      <AccessHeading title="Buat kata sandi baru">
        Gunakan kata sandi baru ini saat masuk kembali ke akun pasien.
      </AccessHeading>
      <AccessForm
        fields={task.fields}
        onSubmit={(form) => {
          void task.run(async () => {
            await mutate({
              type: "resetPassword",
              token,
              password: formValue(form, "password"),
              passwordConfirmation: formValue(form, "passwordConfirmation"),
            });
            router.replace(href("/login", { pemulihan: "berhasil" }));
          });
        }}
      >
        <NewPasswordFields fields={task.fields} />
        <ErrorText>{task.fields.token || task.formError}</ErrorText>
        <AccessSubmit busy={task.busy} pending="Menyimpan…">
          Simpan kata sandi
        </AccessSubmit>
      </AccessForm>
      <Link href={href("/lupa-password")} replace className="access-link request-new-link">
        Minta tautan baru
      </Link>
    </>
  );
}

export function RecoveryForm() {
  const token = useSearchParams().get("token");
  const href = useAccountHref();
  return (
    <>
      {token ? <ResetPassword key={token} token={token} /> : <RequestLink />}
      <div className="access-account-link">
        <Link href={href("/login")} className="access-link">
          <ArrowLeft size={16} /> Kembali ke halaman masuk
        </Link>
      </div>
    </>
  );
}
