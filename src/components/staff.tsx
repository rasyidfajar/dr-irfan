"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, ClipboardList, Coins, Pill, Search, Settings2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dateLabel, dateTime, timeLabel, hour, rupiah, type Medicine } from "@/lib/practice";
import { dayKey } from "@/lib/staff-work";
import { useDemo, useTask } from "./demo-provider";
import { Empty, ErrorText, Field, IconTile, PageHead, SectionHead, Status } from "./shared";

function ScheduleSettings() {
  const { data, mutate, toast } = useDemo();
  const task = useTask();
  const [day, setDay] = useState(() => (data.slots[0] ? dateLabel(data.slots[0].at) : ""));
  const [at, setAt] = useState<number>();
  const slots = data.slots.filter((slot) => dateLabel(slot.at) === day);
  const selected = slots.find((slot) => slot.at === at);
  return (
    <form
      className="panel form-panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected)
          void task.run(async () => {
            await mutate({ type: "slot", at: selected.at, blocked: !selected.blocked });
            toast(selected.blocked ? "Slot dibuka kembali." : "Slot diblokir untuk booking baru.");
          });
      }}
    >
      <div className="icon-title">
        <CalendarDays />
        <h2>Slot terjadwal</h2>
      </div>
      <Field label="Tanggal praktik">
        <select
          className="select-input"
          value={day}
          onChange={(e) => {
            setDay(e.target.value);
            setAt(undefined);
          }}
        >
          {[...new Set(data.slots.map((s) => dateLabel(s.at)))].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </Field>
      <Field label="Slot praktik" error={task.fields.slot}>
        <select
          className="select-input"
          value={at ?? ""}
          onChange={(e) => setAt(Number(e.target.value))}
        >
          <option value="">Pilih jam</option>
          {slots.map((s) => (
            <option key={s.at} value={s.at} disabled={!s.available && !s.blocked}>
              {timeLabel(s.at)} ·{" "}
              {s.blocked ? "Diblokir" : s.available ? "Tersedia" : "Sudah dipesan"}
            </option>
          ))}
        </select>
      </Field>
      <Button
        variant="outline"
        disabled={task.busy || !selected || (!selected.available && !selected.blocked)}
      >
        {selected?.blocked ? "Buka kembali slot" : "Blokir slot"}
      </Button>
      <ErrorText>{task.error}</ErrorText>
    </form>
  );
}
export function Settings() {
  const { data, mutate, toast } = useDemo();
  const [fee, setFee] = useState(String(data.fee));
  const [available, setAvailable] = useState(data.available);
  const task = useTask();
  if (data.user?.role === "patient")
    return <Empty title="Pengaturan hanya tersedia untuk petugas" />;
  return (
    <div className="content">
      <PageHead
        title="Pengaturan praktik"
        description="Atur ketersediaan konsultasi langsung dan tarif untuk booking baru."
      />
      <div className="split-form">
        <form
          className="panel form-panel stack form-narrow"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              await mutate({ type: "settings", available, fee: Number(fee) });
              toast("Pengaturan praktik disimpan.");
            });
          }}
        >
          <div className="icon-title">
            <Settings2 />
            <h2>Layanan konsultasi</h2>
          </div>
          <label className="check-label">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
            />
            Terima konsultasi langsung
          </label>
          <Field label="Tarif konsultasi (Rp)" error={task.fields.fee}>
            <Input
              type="number"
              min={1}
              step={1}
              required
              value={fee}
              onChange={(e) => setFee(e.target.value)}
            />
          </Field>
          <ErrorText>{task.error}</ErrorText>
          <Button disabled={task.busy}>Simpan pengaturan</Button>
        </form>
        <ScheduleSettings />
      </div>
    </div>
  );
}
export function Revenue() {
  const { data } = useDemo();
  const [from, setFrom] = useState(dayKey(data.now - 6 * 24 * hour));
  const [until, setUntil] = useState(dayKey(data.now));
  if (data.user?.role === "patient") return <Empty title="Laporan hanya tersedia untuk petugas" />;
  const inRange = (at?: number) =>
    at && (!from || dayKey(at) >= from) && (!until || dayKey(at) <= until);
  const bills = data.sessions.filter(
    (s) => s.invoice.payment === "paid" && inRange(s.invoice.verifiedAt),
  );
  const paidOrders = data.orders.filter(
    (o) => o.invoice?.payment === "paid" && inRange(o.invoice.verifiedAt),
  );
  const adjustments = [...bills.map((s) => s.invoice), ...paidOrders.map((o) => o.invoice!)].reduce(
    (v, i) => v + i.total - i.base,
    0,
  );
  return (
    <div className="content">
      <PageHead
        title="Pendapatan konsultasi"
        description="Pembayaran yang terverifikasi dalam periode WIB."
      />
      <div className="panel form-panel stack">
        <div className="date-filters">
          <Field label="Mulai tanggal">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Sampai tanggal">
            <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
        </div>
        {from && until && from > until && (
          <ErrorText>Tanggal akhir harus sesudah tanggal mulai.</ErrorText>
        )}
        <div className="revenue-total">
          <Coins />
          <div>
            <small>Pendapatan jasa konsultasi</small>
            <strong>{rupiah(bills.reduce((v, s) => v + s.invoice.base, 0))}</strong>
          </div>
        </div>
        <dl className="kv">
          <div>
            <dt>Penyesuaian kode unik</dt>
            <dd>{rupiah(adjustments)}</dd>
          </div>
          <div>
            <dt>Pembayaran obat</dt>
            <dd>{rupiah(paidOrders.reduce((v, o) => v + o.medicineCost, 0))}</dd>
          </div>
          <div>
            <dt>Ongkos kirim</dt>
            <dd>{rupiah(paidOrders.reduce((v, o) => v + o.deliveryCost, 0))}</dd>
          </div>
        </dl>
      </div>
      <SectionHead title="Pembayaran konsultasi" />
      <div className="panel">
        {bills.map((s) => (
          <Link className="record-row" key={s.id} href={"/konsultasi/" + s.id}>
            <IconTile icon={Wallet} />
            <div>
              <strong>
                {s.patientName} · {s.id}
              </strong>
              <small>{dateTime(s.invoice.verifiedAt!)}</small>
            </div>
            <b>{rupiah(s.invoice.base)}</b>
          </Link>
        ))}
        {!bills.length && <Empty icon={Wallet} title="Belum ada pembayaran dalam periode ini" />}
      </div>
    </div>
  );
}
function MedicineForm({ medicine, finish }: { medicine?: Medicine; finish: () => void }) {
  const { mutate, toast } = useDemo();
  const task = useTask();
  const [form, set] = useState(
    medicine ?? { name: "", form: "", strength: "", unit: "", active: true },
  );
  const labels = {
    name: "Nama obat contoh",
    form: "Bentuk sediaan",
    strength: "Kekuatan",
    unit: "Satuan",
  };
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void task.run(async () => {
          await mutate({ type: "medicine", ...form, id: medicine?.id });
          toast("Master obat diperbarui.");
          finish();
        });
      }}
    >
      {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
        <Field key={k} label={labels[k]}>
          <Input required value={form[k]} onChange={(e) => set({ ...form, [k]: e.target.value })} />
        </Field>
      ))}
      <label className="check-label">
        <input
          type="checkbox"
          checked={form.active}
          onChange={(e) => set({ ...form, active: e.target.checked })}
        />
        Aktif untuk resep baru
      </label>
      <ErrorText>{task.error}</ErrorText>
      <div className="action-row">
        <Button disabled={task.busy}>Simpan obat</Button>
        <Button type="button" variant="outline" onClick={finish}>
          Batal
        </Button>
      </div>
    </form>
  );
}
export function Records() {
  const { data } = useDemo();
  const [master, setMaster] = useState(false);
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  if (data.user?.role !== "doctor")
    return <Empty title="Rekam medis hanya tersedia untuk dokter" />;
  const records = data.sessions.filter(
    (s) =>
      ["active", "completed"].includes(s.chat) &&
      (!date || dayKey(s.activatedAt!) === date) &&
      [s.patientName, s.id].join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  const meds = data.medicines.filter((m) => m.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="content">
      <PageHead
        title={master ? "Master obat" : "Rekam medis"}
        description={
          master
            ? "Kelola obat contoh yang tersedia untuk resep."
            : "Telusuri catatan kunjungan dan tindakan dari sesi pasien."
        }
      >
        <Button
          variant="outline"
          onClick={() => {
            setMaster(!master);
            setSearch("");
            setEdit(null);
          }}
        >
          {master ? <ClipboardList /> : <Pill />}
          {master ? "Kembali ke RME" : "Kelola obat"}
        </Button>
      </PageHead>
      <div className="panel form-panel stack">
        <div className="action-row">
          <label className="search grow">
            <Search size={17} />
            <Input
              aria-label={master ? "Cari obat" : "Cari riwayat pasien"}
              placeholder={master ? "Cari obat" : "Cari pasien atau kode sesi"}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {master ? (
            <Button onClick={() => setEdit("new")}>Tambah obat</Button>
          ) : (
            <Input
              className="fit"
              aria-label="Tanggal layanan"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          )}
        </div>
        {master ? (
          <>
            {edit && (
              <MedicineForm
                key={edit}
                medicine={data.medicines.find((m) => m.id === edit)}
                finish={() => setEdit(null)}
              />
            )}
            {meds.map((m) => (
              <div className="record-row" key={m.id}>
                <IconTile icon={Pill} />
                <div>
                  <strong>{m.name}</strong>
                  <small>
                    {m.form} · {m.strength} · {m.active ? "Aktif" : "Nonaktif"}
                  </small>
                </div>
                <Button size="sm" variant="outline" onClick={() => setEdit(m.id)}>
                  Ubah
                </Button>
              </div>
            ))}
            {!meds.length && <Empty title="Obat tidak ditemukan" />}
          </>
        ) : (
          <>
            {records.map((s) => (
              <Link className="record-row" key={s.id} href={"/konsultasi/" + s.id}>
                <IconTile icon={ClipboardList} />
                <div>
                  <strong>{s.patientName}</strong>
                  <small>
                    {s.id} · {dateLabel(s.activatedAt!)}
                  </small>
                </div>
                <Status tone={s.records.at(-1)?.status === "final" ? "green" : "amber"}>
                  {s.records.at(-1)?.status === "final" ? "Final" : "Belum lengkap"}
                </Status>
              </Link>
            ))}
            {!records.length && <Empty title="Kunjungan tidak ditemukan" />}
          </>
        )}
      </div>
    </div>
  );
}
