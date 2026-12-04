"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  dateLabel,
  dateTime,
  matchesFilter,
  modeName,
  rupiah,
  serviceTime,
  timeLabel,
  type Session,
} from "@/lib/practice";
import {
  bookingMatches,
  bookingNames,
  chatNames,
  clinicalQueue,
  clinicalReason,
  paymentName,
  unreadPatientMessages,
} from "@/lib/staff-work";
import { useDemo } from "./demo-provider";

const sessionUrl = (s: Session) => "/konsultasi/" + s.id;

function WorkIndex({ sessions, doctor }: { sessions: Session[]; doctor: boolean }) {
  const counts = doctor
    ? [
        ["Sesi aktif", "active"],
        ["Pesan baru", "unread"],
        ["Sesi belum direspons", "unanswered"],
      ]
    : [
        ["Menunggu verifikasi", "submitted"],
        ["Booking terkonfirmasi", "confirmed"],
        ["Sesi aktif", "active"],
      ];
  return (
    <nav className="work-index" aria-label={doctor ? "Ringkasan sesi" : "Ringkasan booking"}>
      <h2>{doctor ? "Ringkasan sesi" : "Ringkasan booking"}</h2>
      {counts.map(([title, filter]) => (
        <Link key={filter} href={"/konsultasi?filter=" + filter}>
          <span>{title}</span>
          <strong>
            {filter === "unread"
              ? sessions.reduce((n, s) => n + unreadPatientMessages(s), 0)
              : sessions.filter((s) => matchesFilter(s, filter)).length}
          </strong>
        </Link>
      ))}
    </nav>
  );
}

function NextFile({ s, doctor, handoff }: { s?: Session; doctor: boolean; handoff: boolean }) {
  const title = doctor ? (handoff ? "Sesi dari verifikasi" : "Sesi prioritas") : "Klaim berikutnya";
  return (
    <section
      className={"case-file " + (doctor ? "clinical-file" : "transfer-file")}
      aria-label={title}
    >
      <h2 className="file-tab">{title}</h2>
      <div className="file-sheet">
        {s ? (
          <>
            <div className="file-meta">
              <span>{s.id}</span>
              <span>{modeName(s.mode)}</span>
            </div>
            <h3>{doctor ? s.patientName : rupiah(s.invoice.total)}</h3>
            <p className="file-context">{doctor ? clinicalReason(s) : s.patientName}</p>
            <div className="file-bottom">
              <div>
                <span>
                  {doctor
                    ? s.chat === "waiting_start"
                      ? "Jadwal mulai"
                      : "Chat dibuka"
                    : "Klaim diterima"}
                </span>
                <strong>
                  {dateTime(doctor ? serviceTime(s) : (s.invoice.submittedAt ?? s.createdAt))}
                </strong>
              </div>
              <Button asChild>
                <Link href={sessionUrl(s)}>
                  {doctor
                    ? s.chat === "waiting_start"
                      ? "Lihat jadwal"
                      : "Buka sesi"
                    : "Periksa transfer"}
                </Link>
              </Button>
            </div>
          </>
        ) : (
          <div className="file-done">
            <h3>{doctor ? "Belum ada sesi aktif" : "Semua klaim sudah diperiksa"}</h3>
            <p>
              {doctor
                ? "Jadwal terkonfirmasi tercantum di agenda praktik."
                : "Klaim transfer berikutnya akan muncul di sini."}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function AdminRegister({ sessions }: { sessions: Session[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const list = sessions
    .filter((s) => matchesFilter(s, filter) && bookingMatches(s, query))
    .sort((a, b) => {
      const reviewA = matchesFilter(a, "submitted"),
        reviewB = matchesFilter(b, "submitted");
      if (reviewA && reviewB)
        return (a.invoice.submittedAt ?? a.createdAt) - (b.invoice.submittedAt ?? b.createdAt);
      return Number(reviewB) - Number(reviewA) || b.createdAt - a.createdAt;
    });
  return (
    <section className="work-register" aria-labelledby="register-heading">
      <div className="register-head">
        <h2 id="register-heading">Daftar booking</h2>
        <div className="register-tools">
          <label className="register-search">
            <Search size={16} />
            <Input
              type="search"
              aria-label="Cari booking"
              placeholder="Nama, kode, nominal"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            className="select-input"
            value={filter}
            aria-label="Filter booking"
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Semua status</option>
            <option value="submitted">Menunggu verifikasi</option>
            <option value="pending">Belum lunas (pending)</option>
            <option value="paid">Lunas (paid)</option>
            <option value="confirmed">Terkonfirmasi (confirmed)</option>
            <option value="expired">Kedaluwarsa</option>
            <option value="active">Chat aktif</option>
            <option value="waiting_start">Terjadwal</option>
            <option value="completed">Selesai</option>
          </select>
        </div>
      </div>
      {list.length ? (
        <table className="booking-register">
          <thead>
            <tr>
              <th scope="col">Pasien dan booking</th>
              <th scope="col">Nominal transfer</th>
              <th scope="col">Waktu layanan</th>
              <th scope="col">Pembayaran</th>
              <th scope="col">Booking</th>
              <th scope="col">Chat</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td className="register-patient">
                  <Link
                    href={sessionUrl(s)}
                    aria-label={"Buka booking " + s.id + ", " + s.patientName}
                  >
                    <strong>{s.patientName}</strong>
                    <small>
                      {s.id} / {s.mode === "direct" ? "Langsung" : "Terjadwal"}
                    </small>
                  </Link>
                </td>
                <td className="register-amount">
                  <span className="cell-caption">Nominal</span>
                  {rupiah(s.invoice.total)}
                </td>
                <td className="register-time">
                  <time dateTime={new Date(serviceTime(s)).toISOString()}>
                    {dateLabel(serviceTime(s), { day: "numeric", month: "short" })},{" "}
                    {timeLabel(serviceTime(s))}
                  </time>
                </td>
                <td>
                  <span className="cell-caption">Pembayaran</span>
                  {paymentName(s)}
                  {matchesFilter(s, "submitted") && (
                    <small className="needs-review">Perlu verifikasi</small>
                  )}
                </td>
                <td>
                  <span className="cell-caption">Booking</span>
                  {bookingNames[s.booking]}
                </td>
                <td>
                  <span className="cell-caption">Chat</span>
                  {chatNames[s.chat]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="work-empty">
          <h3>Booking tidak ditemukan</h3>
          <p>Coba nama pasien, kode booking, atau status lain.</p>
          {(query || filter !== "all") && (
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Hapus filter
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function DoctorAgenda({ active, upcoming }: { active: Session[]; upcoming: Session[] }) {
  return (
    <div className="clinical-agenda">
      <section aria-labelledby="queue-heading">
        <h2 id="queue-heading">Antrean konsultasi</h2>
        {active.length ? (
          <ul className="clinic-queue">
            {active.map((s) => (
              <li key={s.id}>
                <Link href={sessionUrl(s)} aria-label={"Buka sesi " + s.id + ", " + s.patientName}>
                  <time dateTime={new Date(s.activatedAt!).toISOString()}>
                    {timeLabel(s.activatedAt!).replace(" WIB", "")}
                    <small>WIB</small>
                  </time>
                  <span>
                    <strong>{s.patientName}</strong>
                    <small>{clinicalReason(s)}</small>
                  </span>
                  <span className="queue-id">{s.id}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="work-empty">Sesi akan masuk antrean saat chat terbuka.</p>
        )}
      </section>
      <section aria-labelledby="agenda-heading">
        <h2 id="agenda-heading">Jadwal berikutnya</h2>
        {upcoming.length ? (
          <ul className="next-slots">
            {upcoming.map((s) => (
              <li key={s.id}>
                <Link
                  href={sessionUrl(s)}
                  aria-label={"Lihat jadwal " + s.id + ", " + s.patientName}
                >
                  <time dateTime={new Date(s.scheduledAt!).toISOString()} className="agenda-date">
                    <strong>{dateLabel(s.scheduledAt!, { day: "numeric" })}</strong>
                    <small>{dateLabel(s.scheduledAt!, { month: "short" })}</small>
                  </time>
                  <span>
                    <strong>{s.patientName}</strong>
                    <small>
                      {dateLabel(s.scheduledAt!, { weekday: "long" })}, {timeLabel(s.scheduledAt!)}
                    </small>
                    <small>{s.id}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="work-empty">Belum ada jadwal terkonfirmasi berikutnya.</p>
        )}
      </section>
    </div>
  );
}

export function StaffDashboard() {
  const { data } = useDemo();
  const params = useSearchParams();
  const doctor = data.user?.role === "doctor";
  const pending = data.sessions
    .filter((s) => matchesFilter(s, "submitted"))
    .sort(
      (a, b) => (a.invoice.submittedAt ?? a.createdAt) - (b.invoice.submittedAt ?? b.createdAt),
    );
  const active = doctor ? clinicalQueue(data.sessions) : [];
  const upcoming = data.sessions
    .filter((s) => s.chat === "waiting_start")
    .sort((a, b) => a.scheduledAt! - b.scheduledAt!);
  const handoff = doctor
    ? data.sessions.find(
        (s) => s.id === params.get("sesi") && (s.chat === "active" || s.chat === "waiting_start"),
      )
    : undefined;
  return (
    <div className="content work-desk">
      <header className="desk-heading">
        <h1>{doctor ? "Dashboard dokter" : "Dashboard admin"}</h1>
        <div className="desk-date">
          <CalendarDays size={17} />
          <time dateTime={new Date(data.now).toISOString()}>
            {dateLabel(data.now, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </time>
        </div>
      </header>
      <div className="desk-overview">
        <NextFile
          s={doctor ? (handoff ?? active[0]) : pending[0]}
          doctor={doctor}
          handoff={!!handoff}
        />
        <WorkIndex sessions={data.sessions} doctor={doctor} />
      </div>
      {doctor ? (
        <DoctorAgenda active={active} upcoming={upcoming} />
      ) : (
        <AdminRegister sessions={data.sessions} />
      )}
    </div>
  );
}
