import "server-only";
import type { BankEntry, Invoice, Profile, Session, TransferReview } from "@/lib/practice";
import type { Workspace } from "./fixtures";

export function sampleEntry(s: Session, receivedAt: number): BankEntry {
  return {
    reference: "SIM-" + s.id,
    account: s.invoice.account,
    amount: s.invoice.total,
    receivedAt,
  };
}

export function initialBankEntries(sessions: Session[]) {
  const entries = new Map<string, BankEntry>();
  for (const s of sessions) {
    const at = s.invoice.receivedAt ?? s.invoice.submittedAt;
    if (at !== undefined) entries.set(s.id, sampleEntry(s, at));
  }
  return entries;
}

export function reviewIssue(space: Workspace, s: Session, now: number): Invoice["reviewIssue"] {
  const entry = space.bankEntries.get(s.id);
  if (!entry || entry.amount !== s.invoice.total || entry.account !== s.invoice.account)
    return {
      kind: "transfer",
      message: "Rekening dan nominal tagihan harus cocok dengan mutasi masuk.",
    };
  if (entry.receivedAt < s.createdAt || entry.receivedAt >= s.deadline || entry.receivedAt > now)
    return {
      kind: "transfer",
      message: "Waktu dana masuk berada di luar masa tagihan. Transfer memerlukan rekonsiliasi.",
    };
  if (
    s.scheduledAt &&
    (s.scheduledAt <= now ||
      space.blockedSlots.has(s.scheduledAt) ||
      space.sessions.some(
        (other) =>
          other.id !== s.id && other.booking !== "expired" && other.scheduledAt === s.scheduledAt,
      ))
  )
    return {
      kind: "slot",
      message: "Jadwal awal sudah terlewat atau terisi. Pilih jam pengganti yang disetujui pasien.",
    };
}

export function bookingState(s: Session): TransferReview["before"] {
  return { payment: s.invoice.payment, claim: s.invoice.claim, booking: s.booking, chat: s.chat };
}
export function recordReview(
  s: Session,
  before: TransferReview["before"],
  kind: TransferReview["kind"],
  user: Profile,
  at: number,
  reason?: string,
) {
  (s.invoice.reviews ??= []).push({
    kind,
    at,
    actor: { id: user.id, name: user.name },
    before,
    after: bookingState(s),
    reason,
  });
}
