"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  CalendarPlus,
  CheckCheck,
  Clock3,
  DoorClosed,
  ListFilter,
  LockKeyhole,
  MessageSquareText,
  Paperclip,
  Search,
  Send,
  Stethoscope,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDemo, useDrafts, useTask } from "./demo-provider";
import { Empty, ErrorText, Modal, PageHead, SessionRow, Status } from "./shared";
import { fileError, Preview, PrivateMedia } from "./media";
import { PaymentPanel, WaitingPanel } from "./payment";
import { bookingMatches } from "@/lib/staff-work";
import { StaffPayment } from "./staff-payment";
import { ClinicalTools, PrescriptionCard } from "./clinical";
import {
  dateLabel,
  dateTime,
  hour,
  matchesFilter,
  modeName,
  sessionStatus,
  timeLabel,
  type Session,
} from "@/lib/practice";

export function SessionLayout({ children }: { children: ReactNode }) {
  const { data } = useDemo();
  const path = usePathname();
  const params = useSearchParams();
  const [filter, setFilter] = useState(params.get("filter") ?? "all");
  const [search, setSearch] = useState("");
  const id = path.split("/")[2];
  const user = data.user!;
  const staff = user.role !== "patient";
  const sessions = data.sessions.filter(
    (s) =>
      matchesFilter(s, filter) &&
      (staff
        ? bookingMatches(s, search)
        : [
            s.id,
            "dr. Irfan",
            s.invoice.total,
            s.invoice.code,
            modeName(s.mode),
            dateLabel(s.scheduledAt ?? s.createdAt),
          ]
            .join(" ")
            .toLocaleLowerCase("id")
            .includes(search.trim().toLocaleLowerCase("id"))),
  );
  return (
    <div className={`content sessions-page ${id ? "has-detail" : "only-list"}`}>
      <div className="sessions-heading">
        <PageHead
          title={staff ? "Sesi dan booking" : "Konsultasi saya"}
          description={
            staff
              ? "Telusuri booking dan buka sesi pasien."
              : "Lihat jadwal, pembayaran, dan percakapan dengan dokter."
          }
        >
          {!staff && (
            <Button asChild>
              <Link href="/booking">
                <CalendarPlus /> Buat konsultasi
              </Link>
            </Button>
          )}
        </PageHead>
      </div>
      <div className="session-workspace">
        <aside className="session-list panel">
          <div className="list-controls">
            <h2>Daftar sesi</h2>
            <label className="search">
              <Search size={17} />
              <Input
                aria-label="Cari sesi"
                placeholder={staff ? "Cari pasien, kode, atau nominal" : "Cari konsultasi"}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="filter">
              <ListFilter size={16} />
              <select
                aria-label="Filter sesi"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="all">Semua status</option>
                <option value="active">Chat aktif</option>
                <option value="waiting_start">Terjadwal</option>
                <option value="pending">Menunggu pembayaran</option>
                <option value="submitted">Menunggu verifikasi</option>
                <option value="completed">Selesai</option>
                {staff && (
                  <>
                    <option value="paid">Lunas (paid)</option>
                    <option value="confirmed">Booking confirmed</option>
                    <option value="expired">Kedaluwarsa</option>
                  </>
                )}
                {user.role === "doctor" && (
                  <>
                    <option value="unread">Pesan baru</option>
                    <option value="unanswered">Belum direspons</option>
                  </>
                )}
              </select>
            </label>
          </div>
          <div className="list-scroll">
            {sessions.length ? (
              sessions.map((s) => (
                <SessionRow key={s.id} session={s} staff={staff} selected={s.id === id} compact />
              ))
            ) : (
              <Empty title="Tidak ada sesi" body="Coba ubah pencarian atau filter." />
            )}
          </div>
        </aside>
        <section className="session-detail panel" aria-label="Detail sesi">
          {children}
        </section>
      </div>
    </div>
  );
}
function Composer({ session: s }: { session: Session }) {
  const { mutate } = useDemo();
  const { drafts, setDraft } = useDrafts();
  const draft = drafts[s.id] ?? { text: "" };
  const task = useTask();
  const [validation, setValidation] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const send = () =>
    task.run(async () => {
      if (!draft.text.trim() && !draft.file) return;
      const key = draft.key ?? crypto.randomUUID();
      setDraft(s.id, { ...draft, key });
      await mutate({ type: "message", id: s.id, text: draft.text, key }, draft.file);
      setDraft(s.id);
      setValidation("");
      input.current?.focus();
    });
  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      {draft.file && (
        <Preview
          file={draft.file}
          remove={() => {
            setDraft(s.id, { text: draft.text });
            setValidation("");
          }}
        />
      )}
      <ErrorText>{validation || task.error}</ErrorText>
      <div className="compose-row">
        <label className="attach icon-button">
          <Paperclip size={20} />
          <input
            disabled={task.busy}
            type="file"
            aria-label="Pilih lampiran chat"
            accept="image/jpeg,image/png,image/webp,video/mp4"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                const err = fileError(f);
                setValidation(err);
                setDraft(s.id, { text: draft.text, file: err ? undefined : f });
              }
              e.target.value = "";
            }}
          />
        </label>
        <Textarea
          ref={input}
          aria-label="Pesan"
          rows={1}
          maxLength={2500}
          placeholder="Tulis pesan…"
          value={draft.text}
          disabled={task.busy}
          onChange={(e) => setDraft(s.id, { ...draft, text: e.target.value, key: undefined })}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              void send();
            }
          }}
        />
        <Button
          type="submit"
          size="icon"
          aria-label={task.error ? "Kirim ulang pesan" : "Kirim pesan"}
          disabled={task.busy || (!draft.text.trim() && !draft.file)}
        >
          <Send size={18} />
        </Button>
      </div>
      <small aria-live="polite">
        {task.busy
          ? draft.file
            ? "Mengunggah lampiran…"
            : "Mengirim pesan…"
          : task.error
            ? "Draf disimpan. Tekan kirim untuk mencoba lagi."
            : "JPG, PNG, WebP, atau MP4 hingga 5 MB per berkas."}
      </small>
    </form>
  );
}
function Conversation({ session: s }: { session: Session }) {
  const { data, mutate } = useDemo();
  const role = data.user!.role;
  const task = useTask();
  const log = useRef<HTMLDivElement>(null);
  const unread = s.messages.filter((m) => m.sender !== role && !m.read).length;
  useEffect(() => {
    if (unread && role !== "admin") void mutate({ type: "read", id: s.id }).catch(() => {});
  }, [unread, s.id, role, mutate]);
  const last = s.messages.at(-1);
  useEffect(() => {
    if (log.current && !s.prescription) log.current.scrollTop = log.current.scrollHeight;
  }, [last?.id, s.prescription]);
  return (
    <>
      <div className="room-scroll" ref={log}>
        {role === "doctor" && <ClinicalTools session={s} />}
        <div className="chat-deadline">
          <Clock3 size={15} />
          {s.chat === "active"
            ? "Chat berakhir " + dateTime(s.activatedAt! + 12 * hour)
            : "Sesi selesai " + dateTime(s.closedAt!)}
        </div>
        {!s.messages.length && (
          <Empty
            title={
              s.chat === "active" ? "Percakapan siap dimulai" : "Tidak ada pesan pada sesi ini"
            }
            body={s.chat === "active" ? "Tulis pesan pertama atau tambahkan lampiran." : undefined}
          />
        )}
        <div className="messages" role="log" aria-label="Percakapan" aria-live="polite">
          {s.messages.map((m) => (
            <div key={m.id} className={m.sender === role ? "bubble own" : "bubble"}>
              <strong>
                {m.sender === role ? "Anda" : m.sender === "doctor" ? "dr. Irfan" : s.patientName}
              </strong>
              {m.media && <PrivateMedia media={m.media} />}
              {m.text && <p>{m.text}</p>}
              <small>
                {timeLabel(m.sentAt)}
                {m.sender === role && m.read && <CheckCheck size={13} aria-label="Dibaca" />}
              </small>
            </div>
          ))}
        </div>
        {s.prescription && <PrescriptionCard session={s} />}
        {role === "doctor" && s.chat === "active" && (
          <Modal
            title="Selesaikan sesi?"
            description="Riwayat dan pencatatan kunjungan tetap bisa dibuka."
            trigger={
              <Button className="close-session" variant="outline">
                <DoorClosed /> Selesaikan sesi
              </Button>
            }
          >
            <DialogClose asChild>
              <Button
                disabled={task.busy}
                onClick={() => task.run(() => mutate({ type: "close", id: s.id }))}
              >
                Ya, selesaikan sesi
              </Button>
            </DialogClose>
          </Modal>
        )}
        <ErrorText>{task.error}</ErrorText>
      </div>
      {s.chat === "active" ? (
        <Composer session={s} />
      ) : (
        <div className="read-only">
          <LockKeyhole size={16} /> Riwayat percakapan hanya-baca
        </div>
      )}
    </>
  );
}
export function SessionDetail({ id }: { id: string }) {
  const { data } = useDemo();
  const s = data.sessions.find((item) => item.id === id);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const resize = () =>
      document.documentElement.style.setProperty("--visible-height", viewport.height + "px");
    resize();
    viewport.addEventListener("resize", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      document.documentElement.style.removeProperty("--visible-height");
    };
  }, []);
  const back = (
    <Link
      className="icon-button mobile-back"
      href="/konsultasi"
      replace
      scroll={false}
      aria-label="Kembali ke daftar konsultasi"
    >
      <ArrowLeft size={20} />
    </Link>
  );
  if (!s)
    return (
      <>
        {back}
        <Empty
          title="Sesi tidak tersedia"
          body="Buka daftar konsultasi untuk melihat sesi yang dapat Anda akses."
        />
        <Link className="text-link justify-center" href="/konsultasi">
          Kembali ke daftar
        </Link>
      </>
    );
  const status = sessionStatus(s);
  const admin = data.user?.role === "admin";
  return (
    <div className="room" key={s.id}>
      <header className="room-head">
        {back}
        <span className="room-avatar">
          <Stethoscope size={21} />
        </span>
        <div className="room-title">
          <h2>{data.user?.role === "patient" ? "dr. Irfan" : s.patientName}</h2>
          <small>
            {s.id} · {modeName(s.mode)}
          </small>
        </div>
        <Status tone={status.tone}>{status.label}</Status>
      </header>
      {admin ||
      (data.user?.role === "doctor" && (s.chat === "locked" || s.chat === "waiting_start")) ? (
        <div className="room-scroll">
          <StaffPayment session={s} />
          {s.chat === "waiting_start" && <WaitingPanel session={s} />}
        </div>
      ) : s.chat === "locked" || s.chat === "waiting_start" ? (
        <div className="room-scroll">
          {s.chat === "locked" ? <PaymentPanel session={s} /> : <WaitingPanel session={s} />}
        </div>
      ) : (
        <Conversation session={s} />
      )}
    </div>
  );
}
export function SelectSession() {
  return (
    <Empty
      icon={MessageSquareText}
      title="Pilih satu konsultasi"
      body="Buka sesi dari daftar untuk melihat tagihan atau percakapan."
    />
  );
}
