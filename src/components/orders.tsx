"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, ChevronRight, MapPin, Package, ReceiptText, Truck } from "lucide-react";
import type { Operation } from "@/lib/mock/contract";
import {
  dateTime,
  orderLabels,
  rupiah,
  type Order,
  type OrderStatus,
  type Tone,
} from "@/lib/practice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDemo, useTask } from "./demo-provider";
import { Back, Empty, ErrorText, Field, IconTile, PageHead, Status } from "./shared";
import { TransferDetails } from "./payment";

function tone(status: OrderStatus): Tone {
  if (status === "received" || status === "processing") return "green";
  if (status === "shipped") return "blue";
  if (status === "issue") return "red";
  return status === "cancelled" ? "gray" : "amber";
}
export function Orders() {
  const { data } = useDemo();
  const [filter, setFilter] = useState("");
  const orders = data.orders.filter((o) => !filter || o.status === filter);
  return (
    <div className="content">
      <PageHead
        title="Pesanan obat"
        description="Ikuti penebusan resep, pembayaran, dan pengiriman obat."
      >
        <select
          className="select-input fit"
          aria-label="Filter pesanan"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Semua status</option>
          {Object.entries(orderLabels).map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
      </PageHead>
      <div className="panel order-list">
        {orders.length ? (
          orders.map((o) => (
            <Link className="order-list-row" key={o.id} href={"/pesanan/" + o.id}>
              <IconTile icon={o.status === "shipped" ? Truck : Package} tone={tone(o.status)} />
              <div>
                <strong>Pesanan {o.id}</strong>
                <small>
                  {o.recipient} · {o.prescriptionId}
                </small>
              </div>
              <Status tone={tone(o.status)}>{orderLabels[o.status]}</Status>
              <ChevronRight size={17} />
            </Link>
          ))
        ) : (
          <Empty
            icon={Package}
            title="Belum ada pesanan di sini"
            body="Penebusan melalui praktik dapat diajukan dari resep yang sudah terbit."
          />
        )}
      </div>
    </div>
  );
}
function OrderActions({ order: o }: { order: Order }) {
  const { data, mutate, toast } = useDemo();
  const patient = data.user?.role === "patient";
  const [medicine, setMedicine] = useState(o.medicineCost ? String(o.medicineCost) : "");
  const [shipping, setShipping] = useState(String(o.deliveryCost));
  const [reference, setReference] = useState("");
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [reason, setReason] = useState("");
  const task = useTask();
  const change = (op: Operation) =>
    task.run(async () => {
      await mutate(op);
      toast("Pesanan diperbarui.");
    });
  return (
    <div className="stack">
      {!patient && (o.status === "requested" || o.status === "quoted") && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void change({
              type: "quote",
              id: o.id,
              medicineCost: Number(medicine),
              deliveryCost: Number(shipping),
            });
          }}
        >
          <h3>Penawaran apotek</h3>
          <Field label="Biaya obat (Rp)" error={task.fields.medicineCost}>
            <Input
              required
              min={1}
              step={1}
              type="number"
              value={medicine}
              onChange={(e) => setMedicine(e.target.value)}
            />
          </Field>
          <Field label="Ongkos kirim (Rp)" error={task.fields.deliveryCost}>
            <Input
              required
              min={0}
              step={1}
              type="number"
              value={shipping}
              onChange={(e) => setShipping(e.target.value)}
            />
          </Field>
          <Button disabled={task.busy}>Kirim penawaran</Button>
        </form>
      )}
      {patient && o.status === "quoted" && (
        <Button disabled={task.busy} onClick={() => change({ type: "approve", id: o.id })}>
          Setujui rincian dan biaya
        </Button>
      )}
      {o.status === "awaiting_payment" && o.invoice && (
        <>
          <h3>Tagihan obat dan ongkir</h3>
          <TransferDetails invoice={o.invoice} />
          {!patient && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void change({ type: "paidOrder", id: o.id, reference });
              }}
            >
              <Field label="Referensi mutasi obat" error={task.fields.reference}>
                <Input required value={reference} onChange={(e) => setReference(e.target.value)} />
              </Field>
              <Button disabled={task.busy}>Verifikasi pembayaran obat</Button>
            </form>
          )}
        </>
      )}
      {!patient && o.status === "processing" && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void change({ type: "ship", id: o.id, courier, tracking });
          }}
        >
          <h3>Pengiriman</h3>
          <Field label="Nama kurir">
            <Input required value={courier} onChange={(e) => setCourier(e.target.value)} />
          </Field>
          <Field label="Resi atau referensi kurir">
            <Input required value={tracking} onChange={(e) => setTracking(e.target.value)} />
          </Field>
          <Button disabled={task.busy}>
            <Truck /> Tandai dikirim
          </Button>
        </form>
      )}
      {o.status === "shipped" && (
        <Button disabled={task.busy} onClick={() => change({ type: "receive", id: o.id })}>
          <Check /> {patient ? "Konfirmasi sudah diterima" : "Catat penerimaan"}
        </Button>
      )}
      {!["received", "cancelled", "issue"].includes(o.status) &&
        (!patient || ["requested", "quoted"].includes(o.status)) && (
          <details>
            <summary>{patient ? "Batalkan pesanan" : "Catat kendala pesanan"}</summary>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void change({ type: "orderIssue", id: o.id, reason, cancel: patient });
              }}
            >
              <Field label="Alasan dan tindak lanjut">
                <Input required value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
              <Button variant="outline" disabled={task.busy}>
                {patient ? "Konfirmasi pembatalan" : "Simpan kendala"}
              </Button>
            </form>
          </details>
        )}
      <ErrorText>{task.error}</ErrorText>
    </div>
  );
}
export function OrderDetail({ id }: { id: string }) {
  const { data } = useDemo();
  const o = data.orders.find((o) => o.id === id);
  if (!o)
    return (
      <div className="content">
        <Back href="/pesanan">Pesanan obat</Back>
        <Empty icon={Package} title="Pesanan tidak tersedia untuk akun ini" />
      </div>
    );
  return (
    <div className="content">
      <Back href="/pesanan">Pesanan obat</Back>
      <PageHead title={"Pesanan " + o.id} description={o.prescriptionId + " · " + o.recipient}>
        <Status tone={tone(o.status)}>{orderLabels[o.status]}</Status>
      </PageHead>
      <div className="split-form">
        <div className="stack">
          <section className="panel form-panel stack">
            <div className="icon-title">
              <Package />
              <h2>Rincian pesanan</h2>
            </div>
            {o.items.map((item, i) => (
              <p key={i}>{item}</p>
            ))}
            {o.medicineCost > 0 && (
              <dl className="kv">
                <div>
                  <dt>Biaya obat</dt>
                  <dd>{rupiah(o.medicineCost)}</dd>
                </div>
                <div>
                  <dt>Ongkos kirim</dt>
                  <dd>{rupiah(o.deliveryCost)}</dd>
                </div>
                <div>
                  <dt>Total penawaran</dt>
                  <dd>{rupiah(o.medicineCost + o.deliveryCost)}</dd>
                </div>
              </dl>
            )}
            {o.status === "requested" && data.user?.role === "patient" && (
              <p className="callout">Praktik sedang memeriksa ketersediaan dan biaya di apotek.</p>
            )}
            {o.courier && (
              <div className="callout">
                <Truck />
                <div>
                  <strong>{o.courier}</strong>
                  <p>Referensi pengiriman {o.tracking}</p>
                </div>
              </div>
            )}
            <OrderActions order={o} key={o.status} />
          </section>
          <section className="panel form-panel stack">
            <div className="icon-title">
              <MapPin />
              <h2>Alamat pengiriman</h2>
            </div>
            <p>
              <strong>{o.recipient}</strong>
              <br />
              {o.address}
              <br />
              {o.contact}
            </p>
          </section>
        </div>
        <section className="panel form-panel stack">
          <div className="icon-title">
            <ReceiptText />
            <h2>Riwayat pesanan</h2>
          </div>
          <ol className="timeline">
            {o.history.toReversed().map((h, i) => (
              <li key={h.at + "-" + i}>
                <i />
                <div>
                  <strong>{orderLabels[h.status]}</strong>
                  <small>{dateTime(h.at)}</small>
                  {h.note && <p>{h.note}</p>}
                </div>
              </li>
            ))}
          </ol>
          <Link href={"/konsultasi/" + o.sessionId} className="text-link">
            Buka sesi {o.sessionId} <ChevronRight size={15} />
          </Link>
        </section>
      </div>
    </div>
  );
}
