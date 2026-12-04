"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, UsersRound } from "lucide-react";
import { consentVersions } from "@/lib/practice";
import { useDemo } from "./demo-provider";
import { AccountChoices, Privacy } from "./shell";
import { ErrorText, Modal, PracticeInfo } from "./shared";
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
import type { ReactElement } from "react";

export function PublicPractice() {
  const { data } = useDemo();
  return (
    <aside
      className="access-practice"
      id="informasi-praktik"
      aria-label="Informasi praktik"
      tabIndex={-1}
    >
      <PracticeInfo fee={data.fee} portrait />
      <p className="access-emergency">
        <AlertCircle size={16} /> Untuk kondisi darurat, kunjungi IGD terdekat.
      </p>
    </aside>
  );
}

export function LoginForm() {
  const { mutate } = useDemo();
  const task = useAccountForm();
  const href = useAccountHref();
  const recovered = useSearchParams().get("pemulihan") === "berhasil";
  return (
    <>
      <AccessHeading title="Masuk ke akun pasien">
        Akses konsultasi, resep, dan pesanan obat Anda.
      </AccessHeading>
      {recovered && (
        <p className="access-success" role="status">
          <CheckCircle2 size={19} /> Kata sandi berhasil diperbarui. Masuk dengan kata sandi baru
          Anda.
        </p>
      )}
      <AccessForm
        fields={task.fields}
        onSubmit={(form) => {
          void task.run(() =>
            mutate({
              type: "login",
              email: formValue(form, "email"),
              password: formValue(form, "password"),
            }),
          );
        }}
      >
        <AccessInput
          name="email"
          type="email"
          autoComplete="username"
          label="Alamat email"
          placeholder="nama@contoh.test"
          error={task.fields.email}
        />
        <AccessInput
          name="password"
          type="password"
          autoComplete="current-password"
          label="Kata sandi"
          error={task.fields.password}
          action={
            <Link href={href("/lupa-password")} className="access-link">
              Lupa kata sandi?
            </Link>
          }
        />
        <ErrorText>{task.formError}</ErrorText>
        <AccessSubmit busy={task.busy} pending="Sedang masuk…">
          Masuk <ArrowRight size={17} />
        </AccessSubmit>
      </AccessForm>
      <p className="access-account-link">
        Belum punya akun?{" "}
        <Link href={href("/daftar")} className="access-link">
          Daftar akun
        </Link>
      </p>
      <div className="access-demo">
        <Modal
          title="Pilih akun demo"
          description="Coba portal sebagai pasien, dokter, atau admin dengan data contoh."
          trigger={
            <button type="button" className="demo-trigger">
              <UsersRound size={18} /> Coba akun demo <ArrowRight size={16} />
            </button>
          }
        >
          <AccountChoices />
        </Modal>
      </div>
    </>
  );
}

function ConsentChoice({
  name,
  label,
  error,
  terms,
}: {
  name: string;
  label: string;
  error?: string;
  terms: ReactElement;
}) {
  return (
    <div className="consent-choice">
      <div>
        <label htmlFor={name}>
          <input
            type="checkbox"
            id={name}
            name={name}
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? name + "-error" : undefined}
          />
          {label}
        </label>
        {terms}
      </div>
      {error && (
        <span id={name + "-error"} className="field-error">
          {error}
        </span>
      )}
    </div>
  );
}

export function RegisterForm() {
  const { mutate } = useDemo();
  const task = useAccountForm();
  const href = useAccountHref();
  return (
    <>
      <AccessHeading title="Daftar akun pasien">
        Gunakan nama dan kontak contoh untuk mencoba layanan praktik.
      </AccessHeading>
      <AccessForm
        fields={task.fields}
        onSubmit={(form) => {
          void task.run(() =>
            mutate({
              type: "register",
              name: formValue(form, "name"),
              email: formValue(form, "email"),
              phone: formValue(form, "phone"),
              password: formValue(form, "password"),
              passwordConfirmation: formValue(form, "passwordConfirmation"),
              privacy: form.has("privacy"),
              teleconsultation: form.has("teleconsultation"),
            }),
          );
        }}
      >
        <AccessInput
          name="name"
          autoComplete="name"
          label="Nama lengkap"
          error={task.fields.name}
        />
        <AccessInput
          name="email"
          type="email"
          autoComplete="email"
          label="Alamat email"
          placeholder="nama@contoh.test"
          error={task.fields.email}
        />
        <AccessInput
          name="phone"
          type="tel"
          autoComplete="tel"
          label="Nomor kontak"
          placeholder="0812 0000 1234"
          error={task.fields.phone}
        />
        <NewPasswordFields fields={task.fields} />
        <fieldset className="access-consents">
          <legend>Persetujuan pasien</legend>
          <ConsentChoice
            name="privacy"
            label="Saya menyetujui kebijakan privasi."
            error={task.fields.privacy}
            terms={
              <Privacy
                trigger={
                  <button
                    type="button"
                    className="consent-reader"
                    aria-label="Baca kebijakan privasi"
                  >
                    <BookOpen size={15} /> Baca
                  </button>
                }
              />
            }
          />
          <ConsentChoice
            name="teleconsultation"
            label="Saya menyetujui ketentuan telekonsultasi."
            error={task.fields.teleconsultation}
            terms={
              <Modal
                title="Ketentuan telekonsultasi"
                description={"Ketentuan versi " + consentVersions.teleconsultation}
                trigger={
                  <button
                    type="button"
                    className="consent-reader"
                    aria-label="Baca ketentuan telekonsultasi"
                  >
                    <BookOpen size={15} /> Baca
                  </button>
                }
              >
                <div className="prose-small">
                  <p>
                    Konsultasi berlangsung melalui chat dengan dr. Irfan. Ruang chat terbuka setelah
                    pembayaran terverifikasi dan, untuk sesi terjadwal, saat jadwal dimulai.
                  </p>
                  <p>
                    Dokter mencatat hasil konsultasi dan dapat menyarankan pemeriksaan langsung.
                    Untuk kondisi darurat, kunjungi IGD terdekat.
                  </p>
                </div>
              </Modal>
            }
          />
        </fieldset>
        <ErrorText>{task.formError}</ErrorText>
        <AccessSubmit busy={task.busy} pending="Membuat akun…">
          Buat akun <ArrowRight size={17} />
        </AccessSubmit>
      </AccessForm>
      <p className="access-account-link">
        Sudah punya akun?{" "}
        <Link href={href("/login")} className="access-link">
          Masuk
        </Link>
      </p>
    </>
  );
}
