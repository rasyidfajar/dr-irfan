import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarClock,
  Check,
  ChevronRight,
  Clock3,
  HeartPulse,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Stethoscope,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  clinic,
  dateLabel,
  modeName,
  rupiah,
  serviceTime,
  sessionStatus,
  timeLabel,
  type Session,
  type Tone,
} from "@/lib/practice";
import type { ReactElement, ReactNode } from "react";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Praktik dr. Irfan, beranda">
      <span className="brand-mark">
        <HeartPulse aria-hidden="true" />
      </span>
      <span>
        <strong>
          dr. Irfan<span className="brand-period">.</span>
        </strong>
        <small>Praktik Dokter Umum</small>
      </span>
    </Link>
  );
}
export function Status({
  children,
  tone = "gray",
  dot = true,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
}) {
  return (
    <Badge className={`status tone-${tone}`}>
      {dot && <i aria-hidden="true" />}
      {children}
    </Badge>
  );
}
export function IconTile({ icon: Icon, tone = "green" }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span aria-hidden="true" className={`icon-tile tile-${tone}`}>
      <Icon size={22} strokeWidth={1.8} />
    </span>
  );
}
export function Back({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="back-link" scroll={false}>
      <ArrowLeft size={17} /> {children}
    </Link>
  );
}
export function SectionHead({
  title,
  href,
  link = "Lihat semua",
}: {
  title: string;
  href?: string;
  link?: string;
}) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {href && (
        <Link className="text-link" href={href}>
          {link}
          <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}
export function PageHead({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function Empty({
  title,
  body,
  icon: Icon = MessageCircle,
}: {
  title: string;
  body?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="empty">
      <span>
        <Icon size={27} strokeWidth={1.6} />
      </span>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
    </div>
  );
}
export function ErrorText({ children }: { children?: string }) {
  return children ? (
    <p className="field-error" role="alert">
      {children}
    </p>
  ) : null;
}
export function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: ReactNode;
  error?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <span className="field-error">{error}</span>}
    </label>
  );
}
export function Modal({
  title,
  description,
  trigger,
  children,
}: {
  title: string;
  description: string;
  trigger: ReactElement;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="practice-dialog">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function SessionRow({
  session: s,
  staff = false,
  selected = false,
  compact = false,
}: {
  session: Session;
  staff?: boolean;
  selected?: boolean;
  compact?: boolean;
}) {
  const status = sessionStatus(s);
  const unread = s.messages.some((m) => !m.read && m.sender === (staff ? "patient" : "doctor"));
  const date = serviceTime(s);
  const Icon =
    s.chat === "completed" ? Check : s.mode === "scheduled" ? CalendarClock : MessageSquareText;
  return (
    <Link
      href={"/konsultasi/" + s.id}
      scroll={false}
      aria-current={selected ? "page" : undefined}
      className={`session-row ${selected ? "selected" : ""} ${compact ? "compact" : ""}`}
    >
      <IconTile
        icon={Icon}
        tone={s.chat === "completed" ? "gray" : s.mode === "scheduled" ? "blue" : "green"}
      />
      <div className="row-copy">
        <strong>
          {staff ? s.patientName : modeName(s.mode)}
          {unread && (
            <span
              className="unread-indicator"
              role="img"
              aria-label="Pesan baru"
              title="Pesan baru"
            />
          )}
        </strong>
        <small>
          {staff ? s.id + " · " : ""}
          {dateLabel(date, { day: "numeric", month: "short" })}
          <span className="sep">·</span>
          {timeLabel(date)}
        </small>
      </div>
      <Status tone={status.tone}>{status.label}</Status>
      <ChevronRight className="row-chevron" size={17} />
    </Link>
  );
}
export function PracticeInfo({ fee, portrait = false }: { fee: number; portrait?: boolean }) {
  return (
    <div className={portrait ? "practice-profile" : "panel practice-info"}>
      {portrait ? (
        <div className="profile-photo">
          <Image
            src="/dr-irfan.webp"
            alt="Ilustrasi dr. Irfan di ruang praktik"
            fill
            sizes="(min-width: 1024px) 450px, (min-width: 600px) 550px, 100vw"
          />
          <div className="profile-caption">
            <h2>dr. Irfan</h2>
            <p>Dokter umum</p>
          </div>
        </div>
      ) : (
        <div className="practice-id">
          <span className="practice-symbol">
            <Stethoscope size={26} strokeWidth={1.6} />
          </span>
          <div>
            <h3>{clinic.name}</h3>
            <p>Dokter umum</p>
          </div>
        </div>
      )}
      <dl className="info-list">
        <div>
          <Clock3 />
          <dt>Jam layanan</dt>
          <dd>{clinic.hours}</dd>
        </div>
        <div>
          <MapPin />
          <dt>Alamat praktik</dt>
          <dd>{clinic.address}</dd>
        </div>
        <div>
          <Wallet />
          <dt>Tarif konsultasi</dt>
          <dd>
            {rupiah(fee)} <span>/ sesi</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
export function CalendarChip({ now }: { now: number }) {
  return (
    <span className="date-chip">
      <CalendarDays size={16} />
      {dateLabel(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
    </span>
  );
}
