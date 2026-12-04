import "server-only";
import { randomUUID } from "node:crypto";
import { hour, type Invoice, type PracticeView, type Session } from "@/lib/practice";
import { invoice, seedWorkspace, upcomingSlots, type Workspace } from "./fixtures";
import { initialBankEntries, reviewIssue } from "./transfers";

export class DemoError extends Error {
  constructor(
    message: string,
    public status = 422,
    public field?: string,
  ) {
    super(message);
  }
}
const root = globalThis as typeof globalThis & { irfanDemoWorkspaces?: Map<string, Workspace> };
const spaces = (root.irfanDemoWorkspaces ??= new Map<string, Workspace>());
export function workspace(cookie?: string, create = false) {
  const now = Date.now();
  for (const [key, space] of spaces) {
    if (now - space.lastUsed > 24 * hour) spaces.delete(key);
  }
  const existing = cookie ? spaces.get(cookie) : undefined;
  if (existing && cookie) {
    existing.passwordHashes ??= new Map();
    existing.resetLinks ??= new Map();
    existing.bankEntries ??= initialBankEntries(existing.sessions);
    existing.lastUsed = now;
    return { id: cookie, space: existing };
  }
  if (!create) throw new DemoError("Sesi demo berakhir. Muat ulang halaman.", 401);
  const id = randomUUID();
  const space = seedWorkspace(now);
  spaces.set(id, space);
  return { id, space };
}
export function notify(
  space: Workspace,
  recipient: string,
  title: string,
  href: string,
  now: number,
) {
  space.notices.unshift({ id: randomUUID(), title, href, at: now, read: false, recipient });
}
export function syncTime(space: Workspace, now: number) {
  for (const s of space.sessions) {
    if (s.booking === "pending" && now >= s.deadline) s.booking = "expired";
    if (s.chat === "waiting_start" && s.scheduledAt && now >= s.scheduledAt) {
      s.chat = "active";
      s.activatedAt = s.scheduledAt;
    }
    if (s.chat === "active" && s.activatedAt && now >= s.activatedAt + 12 * hour) {
      s.chat = "completed";
      s.closedAt = s.activatedAt + 12 * hour;
      notify(space, s.patientId, "Sesi konsultasi telah selesai", "/konsultasi/" + s.id, now);
    }
  }
}
export function slots(space: Workspace, now: number) {
  const held = new Set(
    space.sessions.filter((s) => s.booking !== "expired").map((s) => s.scheduledAt),
  );
  const blocked = (space.blockedSlots ??= new Set<number>());
  return upcomingSlots(now).map((at) => ({
    at,
    available: !held.has(at) && !blocked.has(at),
    blocked: blocked.has(at),
  }));
}
export function allocateInvoice(space: Workspace, base: number) {
  const used = new Set([
    ...space.sessions.filter((s) => s.booking === "pending").map((s) => s.invoice.total),
    ...space.orders.filter((o) => o.status === "awaiting_payment").map((o) => o.invoice?.total),
  ]);
  for (let i = 0; i < 1000; i++) {
    const next = invoice(base, (7 + i) % 1000);
    if (!used.has(next.total)) return next;
  }
  throw new DemoError("Seluruh nominal sedang digunakan. Coba lagi nanti.", 409);
}
export function verifyInvoice(
  space: Workspace,
  bill: Invoice,
  reference: string,
  now: number,
  sessionId?: string,
) {
  const all = [...space.sessions.map((s) => s.invoice), ...space.orders.map((o) => o.invoice)];
  if (
    [...space.bankEntries].some(([id, entry]) => id !== sessionId && entry.reference === reference)
  )
    throw new DemoError("Referensi mutasi terkait dengan tagihan lain.", 422, "reference");
  if (all.some((i) => i?.reference === reference && i !== bill))
    throw new DemoError("Referensi mutasi sudah digunakan.", 422, "reference");
  bill.payment = "paid";
  bill.verifiedAt = now;
  bill.reference = reference;
  delete bill.correction;
}
function patientInvoice(bill: Invoice): Invoice {
  const { base, total, code, account, payment, claim, submittedAt, verifiedAt, correction, proof } =
    bill;
  return { base, total, code, account, payment, claim, submittedAt, verifiedAt, correction, proof };
}
export function view(space: Workspace, now = Date.now()): PracticeView {
  syncTime(space, now);
  const user = space.profiles.find((p) => p.id === space.userId) ?? null;
  const staff = user?.role === "admin" || user?.role === "doctor";
  const sessions = space.sessions.filter(
    (s) =>
      user && (user.role !== "patient" || (s.patientId === user.id && s.booking !== "expired")),
  );
  const visible = sessions.map((s): Session => ({
    ...s,
    invoice: staff
      ? {
          ...s.invoice,
          bankEntry: space.bankEntries.get(s.id),
          reviewIssue:
            s.invoice.claim === "submitted" && s.invoice.payment === "pending"
              ? reviewIssue(space, s, now)
              : undefined,
        }
      : patientInvoice(s.invoice),
    records: user?.role === "doctor" ? s.records : [],
    messages: user?.role === "admin" ? [] : s.messages,
    prescription: user?.role === "admin" ? undefined : s.prescription,
  }));
  return {
    user,
    available: space.available,
    fee: space.fee,
    now,
    sessions: visible,
    slots: user ? slots(space, now) : [],
    orders: space.orders
      .filter((o) => user && (user.role !== "patient" || o.patientId === user.id))
      .map((o) => ({
        ...o,
        invoice: o.invoice && (staff ? o.invoice : patientInvoice(o.invoice)),
      })),
    medicines: user?.role === "doctor" ? space.medicines : [],
    notices: space.notices
      .filter(
        (n) =>
          n.recipient === user?.id &&
          (user?.role !== "patient" ||
            !space.sessions.some(
              (s) => s.booking === "expired" && n.href === "/konsultasi/" + s.id,
            )),
      )
      .sort((a, b) => b.at - a.at),
  };
}
