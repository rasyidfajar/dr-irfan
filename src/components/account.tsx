"use client";

import { useState } from "react";
import { LogOut, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDemo, useTask } from "./demo-provider";
import { AccountChoices, Privacy } from "./shell";
import { ErrorText, Field, Modal, PageHead, Status } from "./shared";
import { dateTime, initials, roleNames } from "@/lib/practice";

export function Account() {
  const { data, mutate, toast } = useDemo();
  const user = data.user!;
  const consents = user.consents;
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const task = useTask();
  return (
    <div className="content">
      <PageHead title="Akun saya" description="Kelola profil dan kontak yang digunakan praktik." />
      <div className="split-form">
        <form
          className="panel form-panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              await mutate({ type: "profile", name, email, phone });
              toast("Profil berhasil diperbarui.");
            });
          }}
        >
          <div className="profile-heading">
            <span className="avatar big">{initials(user.name)}</span>
            <div>
              <h2>{user.name}</h2>
              <Status dot={false} tone="green">
                {roleNames[user.role]}
              </Status>
            </div>
          </div>
          <Field label="Nama lengkap" error={task.fields.name}>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Alamat email" error={task.fields.email}>
            <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Nomor kontak" error={task.fields.phone}>
            <Input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <ErrorText>{task.error}</ErrorText>
          <Button disabled={task.busy}>{task.busy ? "Menyimpan…" : "Simpan profil"}</Button>
          {consents && (
            <div className="consent-record">
              <h3>Persetujuan saya</h3>
              <dl>
                {(["privacy", "teleconsultation"] as const).map((key) => (
                  <div key={key}>
                    <dt>
                      {key === "privacy" ? "Privasi layanan" : "Telekonsultasi"} · v
                      {consents[key].version}
                    </dt>
                    <dd>{dateTime(consents[key].acceptedAt)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </form>
        <aside className="panel form-panel stack align-start">
          <h2 className="panel-title">Akses demo</h2>
          <p className="subtle">
            Coba alur yang sama sebagai pasien, dokter, atau admin praktik. Gunakan data contoh di
            setiap akun.
          </p>
          <Modal
            title="Ganti akun demo"
            description="Pilih peran untuk mencoba portal praktik."
            trigger={
              <Button variant="outline">
                <UsersRound /> Ganti akun demo
              </Button>
            }
          >
            <AccountChoices />
          </Modal>
          <Privacy trigger={<button className="text-link">Privasi layanan</button>} />
          <Button
            variant="ghost"
            disabled={task.busy}
            onClick={() => task.run(() => mutate({ type: "logout" }))}
          >
            <LogOut /> Keluar
          </Button>
        </aside>
      </div>
    </div>
  );
}
