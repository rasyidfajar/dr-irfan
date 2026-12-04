export type Role = "patient" | "doctor" | "admin";
export type Mode = "direct" | "scheduled";
export type ChatStatus = "locked" | "waiting_start" | "active" | "completed";

export const consentVersions = { privacy: "1.0", teleconsultation: "1.0" } as const;
export type PatientConsents = Record<
  keyof typeof consentVersions,
  { version: string; acceptedAt: number }
>;
export function patientConsents(acceptedAt: number): PatientConsents {
  return {
    privacy: { version: consentVersions.privacy, acceptedAt },
    teleconsultation: { version: consentVersions.teleconsultation, acceptedAt },
  };
}

export interface Profile {
  id: string;
  name: string;
  role: Role;
  email: string;
  phone: string;
  consents?: PatientConsents;
}
export const demoAccounts = [
  { id: "alya", name: "Alya Putri", role: "patient" },
  { id: "bima", name: "Bima Pratama", role: "patient" },
  { id: "irfan", name: "dr. Irfan", role: "doctor" },
  { id: "admin", name: "Rina Dewi", role: "admin" },
] as const;
export const roleNames = { patient: "Pasien", doctor: "Dokter", admin: "Admin praktik" };
export const hour = 3_600_000;
export const maxFileSize = 5_000_000;
export const clinicAccount = "0000 0000 007";
export const clinic = {
  name: "Praktik dr. Irfan",
  address: "Jl. Melati No. 12, Bandung",
  hours: "Senin–Sabtu, 08.00–17.00 WIB",
};

export interface Media {
  id: string;
  name: string;
  type: string;
}
export interface Message {
  id: string;
  sender: "patient" | "doctor";
  text: string;
  sentAt: number;
  read: boolean;
  media?: Media;
}
export interface Invoice {
  base: number;
  total: number;
  code: string;
  account: string;
  payment: "pending" | "paid";
  claim: "pending" | "submitted";
  submittedAt?: number;
  verifiedAt?: number;
  reference?: string;
  correction?: string;
  proof?: Media;
  receivedAt?: number;
  verifiedBy?: Pick<Profile, "id" | "name">;
  bankEntry?: BankEntry;
  reviewIssue?: { kind: "transfer" | "slot"; message: string };
  reviews?: TransferReview[];
}
export interface BankEntry {
  reference: string;
  account: string;
  amount: number;
  receivedAt: number;
}
type BookingState = {
  payment: Invoice["payment"];
  claim: Invoice["claim"];
  booking: Session["booking"];
  chat: ChatStatus;
};
export interface TransferReview {
  kind: "claim" | "correction" | "verified" | "restored";
  at: number;
  actor: Pick<Profile, "id" | "name">;
  before: BookingState;
  after: BookingState;
  reason?: string;
}
export const recordFields = {
  complaint: "Keluhan utama",
  history: "Riwayat dan alergi",
  assessment: "Hasil penilaian",
  diagnosis: "Diagnosis",
  plan: "Tindakan dan rencana",
  followUp: "Tindak lanjut atau rujukan",
};
export type RecordFields = Record<keyof typeof recordFields, string>;
export interface MedicalRecord extends RecordFields {
  status: "draft" | "final";
  version: number;
  savedAt: number;
  author: string;
  reason?: string;
}
export interface Medicine {
  id: string;
  name: string;
  form: string;
  strength: string;
  unit: string;
  active: boolean;
}
export interface Prescription {
  id: string;
  issuedAt: number;
  items: { medicine: Medicine; quantity: number; directions: string }[];
  doctor: string;
  redemption?: "self" | "order";
}
export interface Session {
  id: string;
  patientId: string;
  patientName: string;
  mode: Mode;
  booking: "pending" | "confirmed" | "expired";
  chat: ChatStatus;
  createdAt: number;
  deadline: number;
  scheduledAt?: number;
  activatedAt?: number;
  closedAt?: number;
  rescheduleRequest?: boolean;
  invoice: Invoice;
  messages: Message[];
  records: MedicalRecord[];
  prescription?: Prescription;
}
export const orderLabels = {
  requested: "Diminta",
  quoted: "Menunggu persetujuan",
  awaiting_payment: "Menunggu pembayaran",
  processing: "Diproses",
  shipped: "Dikirim",
  received: "Diterima",
  cancelled: "Dibatalkan",
  issue: "Bermasalah",
};
export type OrderStatus = keyof typeof orderLabels;
export interface Order {
  id: string;
  sessionId: string;
  prescriptionId: string;
  patientId: string;
  recipient: string;
  address: string;
  contact: string;
  items: string[];
  status: OrderStatus;
  medicineCost: number;
  deliveryCost: number;
  invoice?: Invoice;
  courier?: string;
  tracking?: string;
  history: { status: OrderStatus; at: number; note?: string }[];
}
export interface Notice {
  id: string;
  title: string;
  href: string;
  at: number;
  read: boolean;
}
export interface PracticeView {
  user: Profile | null;
  available: boolean;
  fee: number;
  slots: { at: number; available: boolean; blocked: boolean }[];
  sessions: Session[];
  orders: Order[];
  medicines: Medicine[];
  notices: Notice[];
  now: number;
}
export interface MockResponse {
  view: PracticeView;
  id?: string;
}
export interface ValidationError {
  message: string;
  fields?: Record<string, string>;
}
export type Tone = "green" | "blue" | "amber" | "gray" | "red";
export function sessionStatus(s: Session): { label: string; tone: Tone } {
  if (s.booking === "expired") return { label: "Kedaluwarsa", tone: "gray" };
  if (s.chat === "active") return { label: "Chat aktif", tone: "green" };
  if (s.chat === "completed") return { label: "Selesai", tone: "gray" };
  if (s.chat === "waiting_start") return { label: "Terjadwal", tone: "blue" };
  if (s.invoice.claim === "submitted") return { label: "Menunggu verifikasi", tone: "amber" };
  return { label: "Menunggu pembayaran", tone: "amber" };
}
export const modeName = (mode: Mode) =>
  mode === "direct" ? "Konsultasi langsung" : "Konsultasi terjadwal";
export const serviceTime = (session: Session) =>
  session.scheduledAt ?? session.activatedAt ?? session.createdAt;
export const rupiah = (value: number) => "Rp" + value.toLocaleString("id-ID");
export function dateLabel(
  at: number,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
) {
  return new Intl.DateTimeFormat("id-ID", { ...options, timeZone: "Asia/Jakarta" }).format(at);
}
export const timeLabel = (at: number) =>
  dateLabel(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) + " WIB";
export const dateTime = (at: number) => dateLabel(at) + ", " + timeLabel(at);
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
export const emptyRecord: RecordFields = {
  complaint: "",
  history: "",
  assessment: "",
  diagnosis: "",
  plan: "",
  followUp: "",
};
export function remaining(until: number, now: number) {
  const minutes = Math.max(0, Math.ceil((until - now) / 60_000));
  return `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
}

export function matchesFilter(s: Session, filter: string) {
  switch (filter) {
    case "unread":
      return s.messages.some((m) => m.sender === "patient" && !m.read);
    case "unanswered":
      return (
        s.chat === "active" &&
        s.messages.some((m) => m.sender === "patient") &&
        !s.messages.some((m) => m.sender === "doctor")
      );
    case "submitted":
      return s.invoice.claim === "submitted" && s.invoice.payment === "pending";
    case "pending":
    case "paid":
      return s.invoice.payment === filter;
    case "confirmed":
    case "expired":
      return s.booking === filter;
    case "active":
    case "waiting_start":
    case "completed":
    case "locked":
      return s.chat === filter;
    default:
      return true;
  }
}
