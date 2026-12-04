"use client";

import { useState } from "react";
import { CalendarCheck, Clock3, Copy, Landmark, ReceiptText, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDemo, useTask } from "./demo-provider";
import { ErrorText, Field, Status } from "./shared";
import { fileError, Preview, PrivateMedia, ProofPicker } from "./media";
import { SlotPicker } from "./booking";
import { dateTime, remaining, rupiah, type Invoice, type Session } from "@/lib/practice";

export function TransferDetails({ invoice }: { invoice: Invoice }) {
  const { toast } = useDemo();
  const [manual, setManual] = useState("");
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast(label + " disalin.");
      setManual("");
    } catch {
      setManual(value);
    }
  }
  return (
    <div className="transfer-details">
      <div className="bank">
        <span className="bank-mark">
          <Landmark />
        </span>
        <div>
          <strong>Bank simulasi</strong>
          <small>a.n. Praktik dr. Irfan</small>
        </div>
      </div>
      <div className="copy-row">
        <div>
          <small>Nomor rekening contoh</small>
          <strong>{invoice.account}</strong>
        </div>
        <button
          className="icon-button"
          aria-label="Salin nomor rekening"
          onClick={() => copy(invoice.account.replaceAll(" ", ""), "Nomor rekening")}
        >
          <Copy size={17} />
        </button>
      </div>
      <dl className="kv">
        <div>
          <dt>Tarif dasar</dt>
          <dd>{rupiah(invoice.base)}</dd>
        </div>
        <div>
          <dt>Penyesuaian kode {invoice.code}</dt>
          <dd>{rupiah(invoice.total - invoice.base)}</dd>
        </div>
      </dl>
      <div className="total-row">
        <div>
          <small>Nominal transfer persis</small>
          <strong>{rupiah(invoice.total)}</strong>
        </div>
        <Button variant="outline" onClick={() => copy(String(invoice.total), "Nominal")}>
          <Copy /> Salin nominal
        </Button>
      </div>
      {manual && (
        <Field label="Salin secara manual">
          <Input readOnly value={manual} onFocus={(e) => e.target.select()} />
        </Field>
      )}
    </div>
  );
}
export function PaymentPanel({ session: s }: { session: Session }) {
  const { data, mutate, toast } = useDemo();
  const [file, setFile] = useState<File>();
  const [validation, setValidation] = useState("");
  const task = useTask();
  const submitted = s.invoice.claim === "submitted";
  if (s.booking === "expired")
    return (
      <div className="inner-panel stack">
        <h3>Tagihan diarsipkan</h3>
        <p>
          Tenggat berakhir {dateTime(s.deadline)}.{" "}
          {submitted && "Klaim tersimpan untuk rekonsiliasi manual."}
        </p>
      </div>
    );
  return (
    <div className="inner-panel stack">
      <div className="icon-title">
        <ReceiptText />
        <h3>{submitted ? "Menunggu verifikasi" : "Tagihan konsultasi"}</h3>
      </div>
      {submitted ? (
        <>
          <div className="callout">
            <ShieldCheck />
            <div>
              <strong>Klaim transfer sudah dikirim</strong>
              <p>Praktik sedang mencocokkan mutasi. Hasil pemeriksaan akan muncul di sini.</p>
            </div>
          </div>
          <dl className="kv">
            <div>
              <dt>Nominal tagihan</dt>
              <dd>{rupiah(s.invoice.total)}</dd>
            </div>
            <div>
              <dt>Konfirmasi dikirim</dt>
              <dd>{dateTime(s.invoice.submittedAt!)}</dd>
            </div>
          </dl>
          {s.invoice.proof && (
            <div>
              <p className="subtle">Bukti transfer</p>
              <PrivateMedia media={s.invoice.proof} />
            </div>
          )}
        </>
      ) : (
        <>
          <TransferDetails invoice={s.invoice} />
          <div className="callout warm">
            <Clock3 />
            <div>
              <strong>Batas bayar {dateTime(s.deadline)}</strong>
              <p>Sisa waktu {remaining(s.deadline, data.now)}.</p>
            </div>
          </div>
        </>
      )}
      {s.invoice.correction && (
        <div className="callout warm">
          <p>
            <strong>Koreksi dari praktik</strong>
            <br />
            {s.invoice.correction}
          </p>
        </div>
      )}
      {!submitted && (
        <>
          <ProofPicker
            choose={(f) => {
              const error = fileError(f, true);
              setValidation(error);
              if (!error) setFile(f);
            }}
          />
          {file && (
            <Preview
              file={file}
              remove={() => {
                setFile(undefined);
                setValidation("");
              }}
            />
          )}
          <ErrorText>{validation}</ErrorText>
          {validation && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setFile(undefined);
                setValidation("");
              }}
            >
              Lanjut tanpa bukti
            </Button>
          )}
          <Button
            disabled={task.busy || !!validation}
            onClick={() =>
              task.run(async () => {
                await mutate({ type: "claim", id: s.id }, file);
                setFile(undefined);
                toast("Konfirmasi pembayaran terkirim.");
              })
            }
          >
            {task.busy ? "Mengirim konfirmasi…" : "Konfirmasi pembayaran"}
          </Button>
          <p className="subtle">Tagihan ini untuk simulasi. Gunakan bukti transfer contoh.</p>
        </>
      )}
      <ErrorText>{task.error}</ErrorText>
    </div>
  );
}
export function WaitingPanel({ session: s }: { session: Session }) {
  const { data, mutate } = useDemo();
  const [slot, setSlot] = useState<number>();
  const [agree, setAgree] = useState(false);
  const task = useTask();
  return (
    <div className="inner-panel stack">
      <div className="icon-title">
        <CalendarCheck />
        <h3>Jadwal terkonfirmasi</h3>
      </div>
      <Status tone="green">Pembayaran diterima</Status>
      <p>
        Chat tersedia mulai <strong>{dateTime(s.scheduledAt!)}</strong> selama 12 jam.
      </p>
      {s.rescheduleRequest ? (
        <div className="callout">
          <Clock3 />
          <p>Perubahan jadwal sudah diminta.</p>
        </div>
      ) : (
        data.user?.role === "patient" && (
          <Button
            variant="outline"
            disabled={task.busy}
            onClick={() => task.run(() => mutate({ type: "reschedule", id: s.id }))}
          >
            Ajukan perubahan jadwal
          </Button>
        )
      )}
      {s.rescheduleRequest && data.user?.role !== "patient" && (
        <>
          <SlotPicker value={slot} onChange={setSlot} error={task.fields.slot} />
          <label className="check-label">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            Pasien menyetujui jam pengganti ini.
          </label>
          <Button
            disabled={!slot || !agree || task.busy}
            onClick={() => task.run(() => mutate({ type: "reschedule", id: s.id, slot }))}
          >
            Simpan jadwal baru
          </Button>
        </>
      )}
      <ErrorText>{task.error}</ErrorText>
    </div>
  );
}
