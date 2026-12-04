"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  MessageCircleMore,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDemo, useTask } from "./demo-provider";
import { Back, Empty, ErrorText, PageHead } from "./shared";
import { Privacy } from "./shell";
import { dateLabel, dateTime, modeName, rupiah, timeLabel, type Mode } from "@/lib/practice";

export function SlotPicker({
  value,
  onChange,
  error,
}: {
  value?: number;
  onChange: (value?: number) => void;
  error?: string;
}) {
  const { data } = useDemo();
  const days = [...new Set(data.slots.map((s) => dateLabel(s.at)))];
  const [chosenDay, setDay] = useState(value ? dateLabel(value) : days[0]);
  const day = days.includes(chosenDay) ? chosenDay : days[0];
  const availableSlots = data.slots.filter((s) => dateLabel(s.at) === day);
  return (
    <div className="stack">
      <fieldset>
        <legend>Tanggal konsultasi</legend>
        <div className="day-grid">
          {days.map((d) => {
            const at = data.slots.find((s) => dateLabel(s.at) === d)!.at;
            return (
              <button
                type="button"
                key={d}
                className={d === day ? "day selected" : "day"}
                aria-label={dateLabel(at, { weekday: "long", day: "numeric", month: "long" })}
                aria-pressed={d === day}
                onClick={() => {
                  setDay(d);
                  onChange(undefined);
                }}
              >
                <small>{dateLabel(at, { weekday: "short" })}</small>
                <strong>{dateLabel(at, { day: "numeric" })}</strong>
                <small>{dateLabel(at, { month: "short" })}</small>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>
          Jam mulai <small>WIB</small>
        </legend>
        <div className="time-grid">
          {availableSlots.map((slot) => (
            <button
              type="button"
              disabled={!slot.available}
              aria-pressed={value === slot.at}
              className={value === slot.at ? "time-slot selected" : "time-slot"}
              key={slot.at}
              onClick={() => onChange(slot.at)}
            >
              {timeLabel(slot.at).replace(" WIB", "")}
            </button>
          ))}
        </div>
        {!availableSlots.some((s) => s.available) && (
          <p className="subtle">Semua jam sudah terisi. Pilih tanggal lain.</p>
        )}
        <ErrorText>{error}</ErrorText>
      </fieldset>
    </div>
  );
}
export function Booking({ initialMode }: { initialMode: Mode }) {
  const { data, mutate } = useDemo();
  const router = useRouter();
  const task = useTask();
  const [mode, setMode] = useState<Mode>(data.available ? initialMode : "scheduled");
  const [slot, setSlot] = useState<number>();
  const [consent, setConsent] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  if (data.user?.role !== "patient")
    return <Empty title="Booking baru tersedia di portal pasien" />;
  const validSlot = data.slots.some((s) => s.at === slot && s.available);
  return (
    <div className="content">
      <Back href="/">Beranda</Back>
      <PageHead
        title="Buat konsultasi"
        description="Tentukan cara dan waktu Anda berkonsultasi dengan dr. Irfan."
      />
      <form
        className="split-form"
        onSubmit={(e) => {
          e.preventDefault();
          void task.run(async () => {
            const id = await mutate({ type: "book", key, mode, slot, consent: true });
            router.push("/konsultasi/" + id);
          });
        }}
      >
        <div className="panel form-panel stack">
          <fieldset>
            <legend>Jenis konsultasi</legend>
            <div className="mode-options">
              {(["direct", "scheduled"] as const).map((m) => {
                const Icon = m === "direct" ? MessageCircleMore : CalendarDays;
                return (
                  <label key={m} className={`mode-option ${mode === m ? "selected" : ""}`}>
                    <input
                      type="radio"
                      name="mode"
                      checked={mode === m}
                      disabled={m === "direct" && !data.available}
                      onChange={() => setMode(m)}
                    />
                    <Icon size={22} />
                    <span>
                      <strong>{m === "direct" ? "Konsultasi langsung" : "Pilih jadwal"}</strong>
                      <small>
                        {m === "direct"
                          ? data.available
                            ? "Mulai setelah transfer terverifikasi"
                            : "Dokter tidak tersedia"
                          : "Pilih tanggal dan jam dalam WIB"}
                      </small>
                    </span>
                    <i>{mode === m && <Check size={12} />}</i>
                  </label>
                );
              })}
            </div>
          </fieldset>
          {mode === "scheduled" ? (
            <SlotPicker value={slot} onChange={setSlot} error={task.fields.slot} />
          ) : (
            <div className="callout">
              <Clock3 />
              <p>Setelah pembayaran diverifikasi, ruang chat terbuka selama 12 jam.</p>
            </div>
          )}
        </div>
        <div className="panel form-panel stack book-summary">
          <div className="icon-title">
            <ReceiptText />
            <h2>Ringkasan booking</h2>
          </div>
          <dl className="kv">
            <div>
              <dt>Dokter</dt>
              <dd>dr. Irfan</dd>
            </div>
            <div>
              <dt>Layanan</dt>
              <dd>{modeName(mode)}</dd>
            </div>
            {mode === "scheduled" && (
              <div>
                <dt>Jadwal</dt>
                <dd>{slot ? dateTime(slot) : "Pilih jam"}</dd>
              </div>
            )}
            <div>
              <dt>Tarif dasar</dt>
              <dd>{rupiah(data.fee)}</dd>
            </div>
          </dl>
          <p className="subtle">
            Tagihan akan mencantumkan nominal transfer dengan tiga digit pembeda.
          </p>
          <label className="check-label">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            Saya menyetujui layanan telekonsultasi dan penggunaan data contoh.
          </label>
          <Privacy
            trigger={
              <button className="text-link" type="button">
                <ShieldCheck size={16} /> Baca informasi privasi
              </button>
            }
          />
          <ErrorText>{task.fields.slot ? undefined : task.error}</ErrorText>
          <Button
            type="submit"
            disabled={task.busy || !consent || (mode === "scheduled" && !validSlot)}
          >
            {task.busy ? "Membuat tagihan…" : "Lanjut ke pembayaran"}
            <ArrowRight />
          </Button>
          <Link className="back-link justify-center" href="/konsultasi">
            Konsultasi saya
          </Link>
        </div>
      </form>
    </div>
  );
}
