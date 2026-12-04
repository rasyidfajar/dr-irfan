"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactElement, type ReactNode } from "react";
import { ClipboardPlus, FileCheck2, FileText, Package, Pill, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDemo, useTask } from "./demo-provider";
import { ErrorText, Field, Modal, Status } from "./shared";
import { StaffPayment } from "./staff-payment";
import {
  dateTime,
  emptyRecord,
  recordFields,
  type RecordFields,
  type Session,
} from "@/lib/practice";

function ClinicalDialog({
  title,
  description,
  trigger,
  render,
}: {
  title: string;
  description: string;
  trigger: ReactElement;
  render: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="practice-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {open && render(() => setOpen(false))}
      </DialogContent>
    </Dialog>
  );
}
function RecordEditor({ session: s, close }: { session: Session; close: () => void }) {
  const { mutate, toast } = useDemo();
  const last = s.records.at(-1);
  const final = s.records.findLast((r) => r.status === "final");
  const [form, setForm] = useState<RecordFields>(() => ({ ...emptyRecord, ...last }));
  const [reason, setReason] = useState("");
  const task = useTask();
  const save = (status: "draft" | "final") =>
    task.run(async () => {
      await mutate({ ...form, type: "record", id: s.id, status, reason });
      toast(status === "draft" ? "Draf RME tersimpan." : "RME kunjungan difinalkan.");
      close();
    });
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void save("final");
      }}
    >
      {(Object.keys(recordFields) as (keyof RecordFields)[]).map((key) => (
        <Field key={key} label={recordFields[key]} error={task.fields[key]}>
          <Textarea
            rows={2}
            value={form[key]}
            onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          />
        </Field>
      ))}
      {final && (
        <Field label="Alasan koreksi" error={task.fields.reason}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}
      {s.records.length > 0 && (
        <details>
          <summary>Riwayat pencatatan</summary>
          {s.records.map((r) => (
            <div className="record-version" key={r.version + r.status}>
              <strong>
                Versi {r.version} · {r.status === "draft" ? "Draf" : "Final"}
              </strong>
              <small>
                {r.author} · {dateTime(r.savedAt)}
              </small>
              <p>{r.diagnosis}</p>
              {r.reason && <p>{r.reason}</p>}
            </div>
          ))}
        </details>
      )}
      <ErrorText>{task.error}</ErrorText>
      <div className="action-row">
        <Button
          type="button"
          variant="outline"
          disabled={task.busy}
          onClick={() => void save("draft")}
        >
          Simpan draf
        </Button>
        <Button disabled={task.busy}>{task.busy ? "Menyimpan…" : "Finalkan RME"}</Button>
      </div>
    </form>
  );
}
function RxEditor({ session: s, close }: { session: Session; close: () => void }) {
  const { data, mutate, toast } = useDemo();
  const meds = data.medicines.filter((m) => m.active);
  const blank = () => ({
    rowId: crypto.randomUUID(),
    medicineId: meds[0]?.id ?? "",
    quantity: 1,
    directions: "",
  });
  const [items, setItems] = useState(() => [blank()]);
  const [review, setReview] = useState(false);
  const task = useTask();
  const change = (i: number, edit: Partial<(typeof items)[0]>) =>
    setItems((old) => old.map((it, index) => (index === i ? { ...it, ...edit } : it)));
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!review) {
          setReview(true);
          return;
        }
        void task.run(async () => {
          await mutate({
            type: "prescribe",
            id: s.id,
            items: items.map(({ medicineId, quantity, directions }) => ({
              medicineId,
              quantity,
              directions,
            })),
          });
          toast("Resep simulasi diterbitkan untuk pasien.");
          close();
        });
      }}
    >
      <div className="callout">
        <FileCheck2 />
        <div>
          <strong>
            {s.patientName} · {s.id}
          </strong>
          <p>
            dr. Irfan · SIP-DEMO-01
            <br />
            {dateTime(data.now)}
          </p>
        </div>
      </div>
      {items.map((it, i) => {
        const med = meds.find((m) => m.id === it.medicineId);
        return review ? (
          <div className="rx-item" key={it.rowId}>
            <strong>
              {med?.name} · {med?.strength}
            </strong>
            <p>
              {it.quantity} {med?.unit} · {it.directions}
            </p>
          </div>
        ) : (
          <div className="rx-item stack" key={it.rowId}>
            <Field label="Obat">
              <select
                required
                className="select-input"
                value={it.medicineId}
                onChange={(e) => change(i, { medicineId: e.target.value })}
              >
                {meds.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {m.form} {m.strength}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={"Jumlah (" + (med?.unit ?? "satuan") + ")"}>
              <Input
                type="number"
                min={1}
                max={1000}
                required
                value={it.quantity || ""}
                onChange={(e) => change(i, { quantity: Number(e.target.value) })}
              />
            </Field>
            <Field label="Dosis dan aturan pakai">
              <Input
                required
                value={it.directions}
                onChange={(e) => change(i, { directions: e.target.value })}
              />
            </Field>
            {items.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setItems((old) => old.filter((item) => item.rowId !== it.rowId))}
              >
                <Trash2 /> Hapus obat
              </Button>
            )}
          </div>
        );
      })}
      {!review && (
        <Button
          type="button"
          variant="outline"
          disabled={!meds.length}
          onClick={() => setItems((old) => [...old, blank()])}
        >
          <Plus /> Tambah obat
        </Button>
      )}
      {review && (
        <>
          <p className="subtle">
            Pratinjau resep simulasi. Penerbitan mencatat dokter dan waktu pada kunjungan ini.
          </p>
          <Button type="button" variant="outline" onClick={() => setReview(false)}>
            Ubah isian
          </Button>
        </>
      )}
      <ErrorText>{task.error}</ErrorText>
      <Button disabled={task.busy || !meds.length}>
        {task.busy ? "Menerbitkan…" : review ? "Tandatangani dan terbitkan" : "Tinjau resep"}
      </Button>
    </form>
  );
}
export function ClinicalTools({ session: s }: { session: Session }) {
  const last = s.records.at(-1);
  return (
    <div className="clinical-tools">
      <div className="icon-title">
        <ClipboardPlus size={17} />
        <strong>Catatan kunjungan</strong>
        <Modal
          title={"Booking " + s.id}
          description={s.patientName}
          trigger={
            <button type="button" className="clinical-booking-link">
              Rincian booking
            </button>
          }
        >
          <StaffPayment session={s} />
        </Modal>
      </div>
      <div className="action-row">
        <ClinicalDialog
          title={last ? "RME dan tindakan" : "Tambah RME dan tindakan"}
          description={s.patientName + " · " + s.id + " · dr. Irfan"}
          trigger={
            <Button size="sm" variant="outline">
              <FileText />
              {last ? "Buka RME" : "Tambah RME"}
            </Button>
          }
          render={(close) => <RecordEditor session={s} close={close} />}
        />
        {!s.prescription && (
          <ClinicalDialog
            title="Buat resep elektronik"
            description={s.patientName + " · " + s.id}
            trigger={
              <Button size="sm" variant="outline" disabled={last?.status !== "final"}>
                <Pill />
                Buat resep
              </Button>
            }
            render={(close) => <RxEditor session={s} close={close} />}
          />
        )}
        {last && (
          <Status tone={last.status === "final" ? "green" : "amber"} dot={false}>
            RME {last.status === "final" ? "final" : "draf"}
          </Status>
        )}
      </div>
      {!s.prescription && last?.status !== "final" && (
        <small>Finalkan RME untuk menerbitkan resep.</small>
      )}
    </div>
  );
}
function DeliveryForm({ session: s, close }: { session: Session; close: () => void }) {
  const { data, mutate } = useDemo();
  const router = useRouter();
  const [recipient, setRecipient] = useState(data.user!.name);
  const [contact, setContact] = useState(data.user!.phone);
  const [address, setAddress] = useState("");
  const [consent, setConsent] = useState(false);
  const task = useTask();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void task.run(async () => {
          const id = await mutate({
            type: "order",
            id: s.id,
            recipient,
            contact,
            address,
            consent: true,
          });
          close();
          router.push("/pesanan/" + id);
        });
      }}
    >
      <Field label="Penerima">
        <Input required value={recipient} onChange={(e) => setRecipient(e.target.value)} />
      </Field>
      <Field label="Kontak penerima">
        <Input required type="tel" value={contact} onChange={(e) => setContact(e.target.value)} />
      </Field>
      <Field label="Alamat pengiriman">
        <Textarea required value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      <label className="check-label">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        Saya menyetujui pembagian data penebusan dan pengiriman kepada apotek serta kurir.
      </label>
      <ErrorText>{task.error}</ErrorText>
      <Button disabled={task.busy || !consent}>Ajukan pesanan</Button>
    </form>
  );
}
export function PrescriptionCard({ session: s }: { session: Session }) {
  const { data, mutate, toast } = useDemo();
  const task = useTask();
  const rx = s.prescription;
  if (!rx) return null;
  const order = data.orders.find((o) => o.prescriptionId === rx.id);
  return (
    <section className="rx-card stack">
      <div className="icon-title">
        <Pill />
        <h3>Resep elektronik</h3>
        <Status tone="green" dot={false}>
          Terbit
        </Status>
      </div>
      <small>
        {rx.id} · {s.patientName} · {dateTime(rx.issuedAt)}
        <br />
        {rx.doctor} · SIP-DEMO-01 · Simulasi
      </small>
      {rx.items.map((it, i) => (
        <div className="rx-item" key={i}>
          <strong>
            {it.medicine.name} · {it.medicine.strength}
          </strong>
          <p>
            {it.medicine.form} · {it.quantity} {it.medicine.unit}
          </p>
          <p>{it.directions}</p>
        </div>
      ))}
      {rx.redemption === "self" && <Status tone="gray">Ditebus sendiri</Status>}
      {order && (
        <Link className="text-link" href={"/pesanan/" + order.id}>
          <Package size={17} /> Lihat pesanan {order.id}
        </Link>
      )}
      {!rx.redemption && data.user?.role === "patient" && (
        <div className="action-row">
          <Button
            variant="outline"
            disabled={task.busy}
            onClick={() =>
              task.run(async () => {
                await mutate({ type: "redeem", id: s.id });
                toast("Pilihan tebus sendiri disimpan.");
              })
            }
          >
            Tebus sendiri
          </Button>
          <ClinicalDialog
            title="Pesan melalui praktik"
            description={"Penebusan " + rx.id + " untuk " + s.patientName}
            trigger={<Button>Pesan melalui praktik</Button>}
            render={(close) => <DeliveryForm session={s} close={close} />}
          />
        </div>
      )}
      <ErrorText>{task.error}</ErrorText>
    </section>
  );
}
