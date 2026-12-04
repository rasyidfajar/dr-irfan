"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { dateTime, rupiah, type Session, type TransferReview } from "@/lib/practice";
import { bookingNames, chatNames, paymentName } from "@/lib/staff-work";
import { SlotPicker } from "./booking";
import { useDemo, useTask } from "./demo-provider";
import { PrivateMedia } from "./media";
import { ErrorText, Field, Modal } from "./shared";

const reviewNames: Record<TransferReview["kind"], string> = {
  claim: "Klaim diterima",
  correction: "Koreksi diminta",
  verified: "Pembayaran diverifikasi",
  restored: "Booking dipulihkan",
};

function ReviewHistory({ s }: { s: Session }) {
  const events = s.invoice.reviews ?? [];
  return (
    <details className="review-disclosure">
      <summary>Riwayat pemeriksaan</summary>
      <ol className="review-history">
        <li>
          <strong>Booking dibuat</strong>
          <span>{s.patientName}</span>
          <small>{dateTime(s.createdAt)}</small>
        </li>
        {s.invoice.submittedAt && !events.some((e) => e.kind === "claim") && (
          <li>
            <strong>Klaim diterima</strong>
            <span>{s.patientName}</span>
            <small>{dateTime(s.invoice.submittedAt)}</small>
          </li>
        )}
        {events.map((event, i) => (
          <li key={i}>
            <strong>{reviewNames[event.kind]}</strong>
            <span>{event.actor.name}</span>
            <small>{dateTime(event.at)}</small>
            {event.reason && <p>{event.reason}</p>}
          </li>
        ))}
        {s.invoice.verifiedAt &&
          !events.some((e) => e.kind === "verified" || e.kind === "restored") && (
            <li>
              <strong>Pembayaran diverifikasi</strong>
              <span>{s.invoice.verifiedBy?.name}</span>
              <small>{dateTime(s.invoice.verifiedAt)}</small>
            </li>
          )}
      </ol>
    </details>
  );
}

function CompareTransfer({ s }: { s: Session }) {
  const { mutate, toast } = useDemo();
  const task = useTask();
  const [reason, setReason] = useState("");
  const [slot, setSlot] = useState<number>();
  const [agree, setAgree] = useState(false);
  const bill = s.invoice,
    entry = bill.bankEntry,
    issue = bill.reviewIssue;
  const changeSlot = issue?.kind === "slot";
  return (
    <section className="review-content" aria-labelledby="compare-title">
      <h3 id="compare-title">Pencocokan mutasi</h3>
      <p className="review-lead">
        Cocokkan dana masuk dengan tagihan {s.id} sebelum menandai pembayaran lunas.
      </p>
      <div className="transfer-comparison">
        <section>
          <h4>Tagihan praktik</h4>
          <strong className="comparison-amount">{rupiah(bill.total)}</strong>
          <dl>
            <div>
              <dt>Rekening tujuan</dt>
              <dd>{bill.account}</dd>
            </div>
            <div>
              <dt>Kode transfer</dt>
              <dd>{bill.code}</dd>
            </div>
            <div>
              <dt>Batas bayar</dt>
              <dd>{dateTime(s.deadline)}</dd>
            </div>
          </dl>
        </section>
        <section>
          <h4>Mutasi simulasi</h4>
          {entry ? (
            <>
              <strong className="comparison-amount">{rupiah(entry.amount)}</strong>
              <dl>
                <div>
                  <dt>Rekening penerima</dt>
                  <dd>{entry.account}</dd>
                </div>
                <div>
                  <dt>Referensi mutasi</dt>
                  <dd>{entry.reference}</dd>
                </div>
                <div>
                  <dt>Dana masuk</dt>
                  <dd>{dateTime(entry.receivedAt)}</dd>
                </div>
              </dl>
            </>
          ) : (
            <p>Mutasi masuk belum tersedia.</p>
          )}
        </section>
      </div>
      {issue && <p className="review-note">{issue.message}</p>}
      {s.booking === "expired" && !issue && (
        <p className="review-note">
          Dana masuk sebelum tenggat. Verifikasi akan memulihkan booking ini.
        </p>
      )}
      {bill.proof ? (
        <details className="review-disclosure">
          <summary>Lihat bukti transfer pasien</summary>
          <PrivateMedia media={bill.proof} />
        </details>
      ) : (
        <p className="proof-note">Pasien mengirim klaim tanpa lampiran.</p>
      )}
      {changeSlot && (
        <div className="stack">
          <SlotPicker value={slot} onChange={setSlot} error={task.fields.slot} />
          <label className="check-label">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            Pasien menyetujui jadwal pengganti ini.
          </label>
        </div>
      )}
      <ErrorText>{task.error}</ErrorText>
      <Button
        disabled={
          task.busy || !entry || issue?.kind === "transfer" || (changeSlot && (!slot || !agree))
        }
        onClick={() =>
          task.run(async () => {
            if (!entry) return;
            await mutate({
              type: "verify",
              id: s.id,
              reference: entry.reference,
              replacement: changeSlot && slot && agree ? { slot, consent: true } : undefined,
            });
            toast("Pembayaran lunas. Booking " + s.id + " terkonfirmasi.");
          })
        }
      >
        {task.busy ? "Memproses…" : "Tandai lunas"}
      </Button>
      {s.booking !== "expired" && (
        <details className="review-disclosure">
          <summary>Minta koreksi pembayaran</summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                await mutate({ type: "correct", id: s.id, reason });
                toast("Alasan koreksi dikirim ke pasien.");
              });
            }}
          >
            <Field label="Alasan koreksi" error={task.fields.reason}>
              <Input required value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Button variant="outline" disabled={task.busy}>
              Kirim permintaan koreksi
            </Button>
          </form>
        </details>
      )}
    </section>
  );
}

export function StaffPayment({ session: s }: { session: Session }) {
  const { data, mutate, switchDemo } = useDemo();
  const task = useTask();
  const bill = s.invoice,
    paid = bill.payment === "paid",
    admin = data.user?.role === "admin";
  return (
    <div className="staff-payment">
      <dl className="booking-states">
        <div>
          <dt>Pembayaran</dt>
          <dd>{paymentName(s)}</dd>
        </div>
        <div>
          <dt>Booking</dt>
          <dd>{bookingNames[s.booking]}</dd>
        </div>
        <div>
          <dt>Chat</dt>
          <dd>{chatNames[s.chat]}</dd>
        </div>
      </dl>
      {paid ? (
        <section className="review-content">
          <h3>Ringkasan booking</h3>
          <p className="review-lead">
            {s.chat === "active"
              ? "Pembayaran sudah diterima. Sesi siap dibuka oleh dokter."
              : s.chat === "waiting_start"
                ? "Pembayaran sudah diterima. Chat akan terbuka pada jam konsultasi."
                : "Pembayaran sudah diterima dan sesi telah selesai."}
          </p>
          <dl className="receipt-facts">
            <div>
              <dt>Nominal diterima</dt>
              <dd>{rupiah(bill.total)}</dd>
            </div>
            {bill.reference && (
              <div>
                <dt>Referensi mutasi</dt>
                <dd>{bill.reference}</dd>
              </div>
            )}
            {bill.receivedAt && (
              <div>
                <dt>Dana masuk</dt>
                <dd>{dateTime(bill.receivedAt)}</dd>
              </div>
            )}
            {bill.verifiedAt && (
              <div>
                <dt>Waktu verifikasi</dt>
                <dd>{dateTime(bill.verifiedAt)}</dd>
              </div>
            )}
            {bill.verifiedBy && (
              <div>
                <dt>Diperiksa oleh</dt>
                <dd>{bill.verifiedBy.name}</dd>
              </div>
            )}
            {s.scheduledAt && (
              <div>
                <dt>Jadwal konsultasi</dt>
                <dd>{dateTime(s.scheduledAt)}</dd>
              </div>
            )}
          </dl>
          {admin && (s.chat === "active" || s.chat === "waiting_start") && (
            <div className="demo-handoff">
              <p>Lanjutkan simulasi dengan akun dr. Irfan.</p>
              <Button
                variant="outline"
                disabled={task.busy}
                onClick={() =>
                  task.run(() => switchDemo("irfan", "/?sesi=" + encodeURIComponent(s.id)))
                }
              >
                Buka dashboard dokter
              </Button>
            </div>
          )}
          {bill.proof && (
            <details className="review-disclosure">
              <summary>Lihat bukti transfer pasien</summary>
              <PrivateMedia media={bill.proof} />
            </details>
          )}
        </section>
      ) : bill.claim === "submitted" ? (
        <CompareTransfer s={s} />
      ) : (
        <section className="review-content">
          <h3>
            {s.booking === "expired"
              ? "Tagihan diarsipkan"
              : bill.correction
                ? "Menunggu koreksi pasien"
                : "Menunggu konfirmasi pasien"}
          </h3>
          <p>{bill.correction ?? "Nominal tagihan " + rupiah(bill.total) + "."}</p>
          <p className="proof-note">Batas bayar {dateTime(s.deadline)}.</p>
          {bill.proof && (
            <details className="review-disclosure">
              <summary>Lihat bukti transfer pasien</summary>
              <PrivateMedia media={bill.proof} />
            </details>
          )}
        </section>
      )}
      <ReviewHistory s={s} />
      {admin && s.chat === "active" && (
        <Modal
          title="Selesaikan sesi?"
          description={"Chat " + s.id + " akan ditutup untuk kedua pihak."}
          trigger={<Button variant="outline">Selesaikan sesi</Button>}
        >
          <DialogClose asChild>
            <Button
              disabled={task.busy}
              onClick={() => task.run(() => mutate({ type: "close", id: s.id }))}
            >
              Konfirmasi penutupan
            </Button>
          </DialogClose>
        </Modal>
      )}
      <ErrorText>{task.error}</ErrorText>
    </div>
  );
}
