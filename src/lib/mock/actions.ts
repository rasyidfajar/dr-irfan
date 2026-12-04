import "server-only";
import { randomUUID } from "node:crypto";
import {
  hour,
  dateTime,
  orderLabels,
  type Media,
  type OrderStatus,
  type Profile,
  type Session,
} from "@/lib/practice";
import type { Operation } from "./contract";
import type { Workspace } from "./fixtures";
import { patientAccount, requireAvailableEmail } from "./accounts";
import { bookingState, recordReview, reviewIssue, sampleEntry } from "./transfers";
import { allocateInvoice, DemoError, notify, slots, syncTime, verifyInvoice } from "./store";

function requireRole(ok: boolean) {
  if (!ok) throw new DemoError("Tindakan ini tidak tersedia untuk akun Anda.", 403);
}
function requireState(ok: boolean, message: string, field?: string) {
  if (!ok) throw new DemoError(message, 422, field);
}
function checkSlot(space: Workspace, at: number | undefined, now: number) {
  if (!slots(space, now).some((slot) => slot.at === at && slot.available)) {
    throw new DemoError("Jam ini sudah terisi atau berlalu. Silakan pilih jam lain.", 422, "slot");
  }
}
function staffNotice(space: Workspace, title: string, href: string, now: number) {
  for (const p of space.profiles.filter((p) => p.role !== "patient"))
    notify(space, p.id, title, href, now);
}
type OrderOperation = Extract<
  Operation,
  { type: "quote" | "approve" | "paidOrder" | "ship" | "receive" | "orderIssue" }
>;
function updateOrder(space: Workspace, user: Profile, op: OrderOperation, now: number) {
  const o = space.orders.find(
    (o) => o.id === op.id && (user.role !== "patient" || o.patientId === user.id),
  );
  if (!o) throw new DemoError("Pesanan tidak ditemukan.", 404);
  const patient = user.role === "patient";
  let status: OrderStatus;
  let note: string | undefined;
  switch (op.type) {
    case "quote":
      requireRole(!patient);
      requireState(o.status === "requested" || o.status === "quoted", "Pesanan sudah diproses.");
      requireState(op.medicineCost > 0, "Masukkan biaya obat.", "medicineCost");
      o.medicineCost = op.medicineCost;
      o.deliveryCost = op.deliveryCost;
      status = "quoted";
      break;
    case "approve":
      requireRole(patient);
      requireState(o.status === "quoted", "Penawaran belum tersedia.");
      o.invoice = allocateInvoice(space, o.medicineCost + o.deliveryCost);
      status = "awaiting_payment";
      break;
    case "paidOrder":
      requireRole(!patient);
      requireState(o.status === "awaiting_payment" && !!o.invoice, "Tagihan tidak terbuka.");
      verifyInvoice(space, o.invoice!, op.reference, now);
      status = "processing";
      break;
    case "ship":
      requireRole(!patient);
      requireState(o.status === "processing", "Pembayaran obat belum diverifikasi.");
      o.courier = op.courier;
      o.tracking = op.tracking;
      status = "shipped";
      break;
    case "receive":
      requireState(o.status === "shipped", "Pesanan belum dikirim.");
      status = "received";
      break;
    case "orderIssue":
      requireState(!["received", "cancelled"].includes(o.status), "Pesanan sudah ditutup.");
      requireRole(!patient || (op.cancel && ["requested", "quoted"].includes(o.status)));
      status = op.cancel ? "cancelled" : "issue";
      note = op.reason;
      break;
  }
  o.status = status;
  o.history.push({ status, at: now, note });
  const title = `Pesanan ${o.id} · ${orderLabels[status]}`;
  if (patient) staffNotice(space, title, "/pesanan/" + o.id, now);
  else notify(space, o.patientId, title, "/pesanan/" + o.id, now);
}
export function act(
  space: Workspace,
  op: Operation,
  media?: Media,
  now = Date.now(),
): string | undefined {
  syncTime(space, now);
  switch (op.type) {
    case "switchDemo":
      space.userId = op.account;
      return;
    case "login":
    case "register":
    case "requestReset":
    case "resetPassword":
      return patientAccount(space, op, now);
    case "logout":
      space.userId = null;
      return;
  }
  const user = space.profiles.find((p) => p.id === space.userId);
  if (!user) throw new DemoError("Masuk ke akun Anda untuk melanjutkan.", 401);
  const patient = user.role === "patient";
  switch (op.type) {
    case "profile":
      requireAvailableEmail(space, op.email, user.id);
      if (user.email !== op.email) space.resetLinks.delete(user.id);
      Object.assign(user, { name: op.name, email: op.email, phone: op.phone });
      return;
    case "slot": {
      requireRole(!patient);
      const slot = slots(space, now).find((s) => s.at === op.at);
      requireState(
        !!slot && (slot.available || slot.blocked),
        "Slot sudah dipesan atau berlalu.",
        "slot",
      );
      if (op.blocked) space.blockedSlots.add(op.at);
      else space.blockedSlots.delete(op.at);
      return;
    }
    case "settings":
      requireRole(!patient);
      space.available = op.available;
      space.fee = op.fee;
      return;
    case "medicine": {
      requireRole(user.role === "doctor");
      const med = {
        id: op.id ?? randomUUID(),
        name: op.name,
        form: op.form,
        strength: op.strength,
        unit: op.unit,
        active: op.active,
      };
      const old = space.medicines.find((m) => m.id === med.id);
      if (old) Object.assign(old, med);
      else space.medicines.push(med);
      return;
    }
    case "notices":
      space.notices
        .filter((n) => n.recipient === user.id)
        .forEach((n) => {
          n.read = true;
        });
      return;
    case "book": {
      requireRole(patient);
      const key = `${user.id}:booking:${op.key}`;
      const previous = space.requests.get(key);
      if (previous) return previous;
      if (op.mode === "scheduled") checkSlot(space, op.slot, now);
      else requireState(space.available, "Dokter sedang tidak tersedia. Pilih jadwal konsultasi.");
      const bill = allocateInvoice(space, space.fee);
      const id = "K-" + (1045 + space.sessions.length - 5);
      const s: Session = {
        id,
        patientId: user.id,
        patientName: user.name,
        mode: op.mode,
        booking: "pending",
        chat: "locked",
        createdAt: now,
        deadline: now + 12 * hour,
        scheduledAt: op.mode === "scheduled" ? op.slot : undefined,
        invoice: bill,
        messages: [],
        records: [],
      };
      space.sessions.unshift(s);
      space.requests.set(key, id);
      staffNotice(space, "Booking baru " + id, "/konsultasi/" + id, now);
      return id;
    }
    case "quote":
    case "approve":
    case "paidOrder":
    case "ship":
    case "receive":
    case "orderIssue":
      updateOrder(space, user, op, now);
      return;
  }
  const s = space.sessions.find(
    (s) => s.id === op.id && (!patient || (s.patientId === user.id && s.booking !== "expired")),
  );
  if (!s) throw new DemoError("Sesi tidak tersedia untuk akun ini.", 404);
  const href = "/konsultasi/" + s.id;
  switch (op.type) {
    case "claim": {
      requireRole(patient);
      requireState(s.booking === "pending", "Tagihan ini sudah ditutup.");
      if (s.invoice.claim === "submitted") return;
      const before = bookingState(s);
      Object.assign(s.invoice, {
        claim: "submitted",
        proof: media,
        submittedAt: now,
        correction: undefined,
      });
      if (!space.bankEntries.has(s.id)) space.bankEntries.set(s.id, sampleEntry(s, now));
      recordReview(s, before, "claim", user, now);
      staffNotice(space, "Transfer " + s.id + " menunggu verifikasi", href, now);
      return;
    }
    case "correct": {
      requireRole(!patient);
      requireState(
        s.booking === "pending" && s.invoice.claim === "submitted",
        "Klaim sudah diproses.",
      );
      const before = bookingState(s);
      Object.assign(s.invoice, { claim: "pending", correction: op.reason });
      recordReview(s, before, "correction", user, now, op.reason);
      notify(space, s.patientId, "Periksa kembali konfirmasi transfer Anda", href, now);
      return;
    }
    case "verify": {
      requireRole(!patient);
      if (s.invoice.payment === "paid") {
        requireState(
          s.invoice.reference === op.reference,
          "Tagihan sudah dilunasi dengan referensi lain.",
          "reference",
        );
        return;
      }
      requireState(
        s.invoice.claim === "submitted" &&
          s.invoice.submittedAt !== undefined &&
          s.invoice.submittedAt < s.deadline,
        "Tidak ada klaim aktif yang dapat diverifikasi.",
      );
      const entry = space.bankEntries.get(s.id);
      if (!entry || entry.reference !== op.reference)
        throw new DemoError("Pilih mutasi yang sesuai dengan tagihan ini.", 422, "reference");
      const issue = reviewIssue(space, s, now);
      if (issue?.kind === "transfer") throw new DemoError(issue.message, 422, "reference");
      if (issue?.kind === "slot" && !op.replacement)
        throw new DemoError(issue.message, 422, "slot");
      if (op.replacement) {
        requireState(issue?.kind === "slot", "Jadwal awal masih dapat digunakan.", "slot");
        checkSlot(space, op.replacement.slot, now);
      }
      const before = bookingState(s);
      const originalSlot = s.scheduledAt;
      verifyInvoice(space, s.invoice, entry.reference, now, s.id);
      s.invoice.receivedAt = entry.receivedAt;
      s.invoice.verifiedBy = { id: user.id, name: user.name };
      if (op.replacement) s.scheduledAt = op.replacement.slot;
      s.booking = "confirmed";
      s.chat = s.mode === "direct" ? "active" : "waiting_start";
      if (s.chat === "active") s.activatedAt = now;
      recordReview(
        s,
        before,
        before.booking === "expired" ? "restored" : "verified",
        user,
        now,
        op.replacement
          ? "Pasien menyetujui perubahan dari " +
              dateTime(originalSlot!) +
              " ke " +
              dateTime(op.replacement.slot)
          : undefined,
      );
      notify(
        space,
        s.patientId,
        s.chat === "active"
          ? "Pembayaran diterima. Mulai chat"
          : "Pembayaran diterima. Jadwal " + dateTime(s.scheduledAt!) + " terkonfirmasi",
        href,
        now,
      );
      if (user.role === "admin")
        notify(
          space,
          "irfan",
          s.chat === "active"
            ? "Sesi " + s.id + " siap dibuka"
            : "Jadwal " + s.id + " terkonfirmasi",
          href,
          now,
        );
      return;
    }
    case "reschedule":
      requireState(
        s.chat === "waiting_start",
        "Perubahan jadwal hanya tersedia sebelum sesi dimulai.",
      );
      if (patient) {
        if (s.rescheduleRequest) return;
        s.rescheduleRequest = true;
        staffNotice(space, "Permintaan perubahan jadwal " + s.id, href, now);
      } else {
        requireState(!!s.rescheduleRequest, "Pasien belum meminta perubahan jadwal.");
        checkSlot(space, op.slot, now);
        s.scheduledAt = op.slot;
        s.rescheduleRequest = false;
        notify(space, s.patientId, "Jadwal konsultasi telah diperbarui", href, now);
      }
      return;
    case "close":
      requireRole(!patient);
      requireState(s.chat === "active", "Sesi tidak aktif.");
      s.chat = "completed";
      s.closedAt = now;
      notify(space, s.patientId, "Sesi konsultasi telah selesai", href, now);
      return;
    case "read":
      requireRole(user.role !== "admin");
      s.messages
        .filter((m) => m.sender !== user.role)
        .forEach((m) => {
          m.read = true;
        });
      return;
    case "message": {
      requireRole(user.role !== "admin");
      const key = `${user.id}:${s.id}:${op.key}`;
      if (space.requests.has(key)) return;
      requireState(s.chat === "active", "Masa chat telah berakhir. Riwayat tetap tersedia.");
      requireState(!!op.text || !!media, "Tulis pesan atau pilih lampiran.", "text");
      const id = randomUUID();
      s.messages.push({
        id,
        sender: patient ? "patient" : "doctor",
        text: op.text,
        sentAt: now,
        read: false,
        media,
      });
      space.requests.set(key, id);
      notify(space, patient ? "irfan" : s.patientId, "Pesan baru pada sesi " + s.id, href, now);
      return;
    }
    case "record":
      requireRole(user.role === "doctor");
      requireState(["active", "completed"].includes(s.chat), "Sesi belum dimulai.");
      if (op.status === "final") {
        for (const field of ["complaint", "diagnosis", "plan"] as const)
          requireState(!!op[field], "Wajib diisi sebelum finalisasi.", field);
      }
      const final = s.records.findLast((r) => r.status === "final");
      if (final && op.status === "final")
        requireState(!!op.reason, "Tuliskan alasan koreksi.", "reason");
      s.records = s.records.filter((r) => r.status === "final");
      s.records.push({
        complaint: op.complaint,
        history: op.history,
        assessment: op.assessment,
        diagnosis: op.diagnosis,
        plan: op.plan,
        followUp: op.followUp,
        author: user.name,
        reason: op.reason,
        status: op.status,
        savedAt: now,
        version: (final?.version ?? 0) + 1,
      });
      return;
    case "prescribe": {
      requireRole(user.role === "doctor");
      requireState(
        s.records.at(-1)?.status === "final",
        "Finalkan RME kunjungan ini sebelum menerbitkan resep.",
      );
      if (s.prescription) return;
      const items = op.items.map((item) => {
        const med = space.medicines.find((m) => m.id === item.medicineId && m.active);
        if (!med) throw new DemoError("Pilih obat aktif dari master obat.", 422, "medicineId");
        return { medicine: { ...med }, quantity: item.quantity, directions: item.directions };
      });
      s.prescription = { id: s.id.replace("K-", "RX-"), issuedAt: now, doctor: user.name, items };
      notify(space, s.patientId, "Resep kunjungan Anda sudah terbit", href, now);
      return;
    }
    case "redeem":
    case "order": {
      requireRole(patient);
      const rx = s.prescription;
      if (!rx) throw new DemoError("Resep terbit tidak ditemukan.", 404);
      const existing = space.orders.find((o) => o.prescriptionId === rx.id);
      if (existing && op.type === "order") return existing.id;
      requireState(!rx.redemption, "Pilihan penebusan sudah tersimpan.");
      if (op.type === "redeem") {
        rx.redemption = "self";
        return;
      }
      const id = s.id.replace("K-", "OB-");
      space.orders.unshift({
        id,
        sessionId: s.id,
        prescriptionId: rx.id,
        patientId: user.id,
        contact: op.contact,
        address: op.address,
        recipient: op.recipient,
        items: rx.items.map((i) => `${i.medicine.name} × ${i.quantity} ${i.medicine.unit}`),
        medicineCost: 0,
        deliveryCost: 0,
        status: "requested",
        history: [{ status: "requested", at: now }],
      });
      rx.redemption = "order";
      staffNotice(space, "Permintaan penebusan " + id, "/pesanan/" + id, now);
      return id;
    }
  }
}
