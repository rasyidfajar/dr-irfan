import {
  dateLabel,
  hour,
  matchesFilter,
  modeName,
  rupiah,
  serviceTime,
  type Session,
} from "./practice";

export const bookingNames = {
  pending: "Menunggu",
  confirmed: "Terkonfirmasi",
  expired: "Kedaluwarsa",
} as const;
export const chatNames = {
  locked: "Terkunci",
  waiting_start: "Terjadwal",
  active: "Aktif",
  completed: "Selesai",
} as const;
export const paymentName = (s: Session) => (s.invoice.payment === "paid" ? "Lunas" : "Belum lunas");
export const unreadPatientMessages = (s: Session) =>
  s.messages.filter((m) => m.sender === "patient" && !m.read).length;
export const dayKey = (at: number) => new Date(at + 7 * hour).toISOString().slice(0, 10);

export function bookingMatches(s: Session, query: string) {
  const when = serviceTime(s);
  const text = [
    s.patientName,
    s.id,
    s.invoice.total,
    rupiah(s.invoice.total),
    s.invoice.code,
    s.invoice.reference,
    s.invoice.bankEntry?.reference,
    dateLabel(when),
    dayKey(when),
    dayKey(s.createdAt),
    modeName(s.mode),
    s.invoice.payment,
    s.booking,
    s.chat,
    paymentName(s),
    bookingNames[s.booking],
    chatNames[s.chat],
    matchesFilter(s, "submitted") ? "menunggu verifikasi" : "",
  ]
    .join(" ")
    .toLocaleLowerCase("id");
  return query
    .trim()
    .toLocaleLowerCase("id")
    .split(/\s+/)
    .every((word) => text.includes(word));
}

function clinicalPriority(s: Session) {
  if (matchesFilter(s, "unanswered")) return 0;
  if (matchesFilter(s, "unread")) return 1;
  return s.messages.length ? 3 : 2;
}
export function clinicalQueue(sessions: Session[]) {
  return sessions
    .filter((s) => s.chat === "active")
    .sort(
      (a, b) =>
        clinicalPriority(a) - clinicalPriority(b) ||
        (a.activatedAt ?? a.createdAt) - (b.activatedAt ?? b.createdAt),
    );
}
export function clinicalReason(s: Session) {
  if (matchesFilter(s, "unanswered")) return "Menunggu balasan pertama";
  const unread = unreadPatientMessages(s);
  if (unread) return unread + " pesan baru";
  if (s.chat === "waiting_start") return "Menunggu jam konsultasi";
  return s.messages.length ? "Percakapan berlangsung" : "Siap memulai chat";
}
