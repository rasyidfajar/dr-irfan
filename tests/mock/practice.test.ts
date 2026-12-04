import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../../src/lib/mock/actions";
import { invoice, seedWorkspace } from "../../src/lib/mock/fixtures";
import { allocateInvoice, syncTime, view } from "../../src/lib/mock/store";
import { emptyRecord, hour, matchesFilter } from "../../src/lib/practice";

const start = Date.parse("2026-12-02T01:00:00Z");

test("nominal persis dan retry booking mempertahankan satu tagihan", () => {
  assert.equal(invoice(100000, 123).total, 100123);
  assert.deepEqual([invoice(100650, 7).code, invoice(100650, 7).total], ["007", 101007]);
  const w = seedWorkspace(start);
  w.userId = "alya";
  const op = { type: "book", key: "ulang", mode: "direct", consent: true } as const;
  const count = w.sessions.length;
  const id = act(w, op, undefined, start);
  assert.equal(act(w, op, undefined, start + 1), id);
  assert.equal(w.sessions.length, count + 1);
  const s = w.sessions.find((s) => s.id === id)!;
  assert.notEqual(s.invoice.total, w.sessions.find((s) => s.id === "K-1044")!.invoice.total);
  assert.notEqual(allocateInvoice(w, s.invoice.base).total, s.invoice.total);
});

test("klaim tetap dapat diperiksa admin tepat di batas bayar 12 jam", () => {
  const w = seedWorkspace(start);
  w.userId = "alya";
  const id = act(w, { type: "book", key: "tgl", mode: "direct", consent: true }, undefined, start)!;
  const end = start + 12 * hour;
  act(w, { type: "claim", id }, undefined, end - 1);
  assert.ok(view(w, end - 1).sessions.some((s) => s.id === id));
  assert.ok(!view(w, end).sessions.some((s) => s.id === id));
  assert.throws(() =>
    act(w, { type: "message", id, key: "telat", text: "Contoh" }, undefined, end),
  );
  act(w, { type: "switchDemo", account: "admin" }, undefined, end);
  const archive = view(w, end).sessions.find((s) => s.id === id)!;
  assert.equal(archive.booking, "expired");
  assert.equal(archive.invoice.claim, "submitted");
  assert.equal(archive.chat, "locked");
});

test("verifikasi langsung dan retry pesan berlaku sekali, chat tutup tepat pada jam ke-12", () => {
  const w = seedWorkspace(start);
  w.userId = "admin";
  const id = "K-1044";
  const verify = { type: "verify", id, reference: w.bankEntries.get(id)!.reference } as const;
  act(w, verify, undefined, start);
  const count = w.notices.length;
  act(w, verify, undefined, start + 100);
  assert.equal(w.notices.length, count);
  const s = w.sessions.find((s) => s.id === id)!;
  assert.deepEqual(
    [s.invoice.payment, s.booking, s.chat, s.activatedAt],
    ["paid", "confirmed", "active", start],
  );
  w.userId = "bima";
  const end = start + 12 * hour;
  const message = { type: "message", id, key: "pesan-1", text: "Contoh" } as const;
  act(w, message, undefined, end - 1);
  act(w, message, undefined, end - 1);
  assert.equal(s.messages.length, 1);
  assert.throws(() => act(w, { ...message, key: "pesan-2" }, undefined, end));
  assert.equal(s.closedAt, end);
  assert.equal(s.chat, "completed");
  const after = w.notices.length;
  syncTime(w, end + 5000);
  assert.equal(w.notices.length, after);
});

test("satu slot hanya untuk satu pasien dan awal chat memakai waktu slot", () => {
  const w = seedWorkspace(start);
  w.userId = "alya";
  const slot = view(w, start).slots.find((s) => s.available)!.at;
  const op = { type: "book", mode: "scheduled", key: "jadwal", slot, consent: true } as const;
  const id = act(w, op, undefined, start)!;
  const count = w.sessions.length;
  w.userId = "bima";
  assert.throws(() => act(w, op, undefined, start));
  assert.equal(w.sessions.length, count);
  w.userId = "alya";
  act(w, { type: "claim", id }, undefined, start + 1);
  w.userId = "admin";
  act(w, { type: "verify", id, reference: w.bankEntries.get(id)!.reference }, undefined, start + 2);
  w.userId = "alya";
  assert.equal(view(w, slot - 1).sessions.find((s) => s.id === id)?.chat, "waiting_start");
  assert.throws(() =>
    act(w, { type: "message", id, text: "Sebelum jam", key: "awal" }, undefined, slot - 1),
  );
  assert.equal(view(w, slot).sessions.find((s) => s.id === id)?.chat, "active");
  assert.equal(view(w, slot + 2 * hour).sessions.find((s) => s.id === id)?.activatedAt, slot);
  assert.equal(view(w, slot + 12 * hour).sessions.find((s) => s.id === id)?.chat, "completed");
});

test("membaca pesan berbeda dari memberikan balasan pertama", () => {
  const w = seedWorkspace(start);
  w.userId = "irfan";
  const s = w.sessions.find((s) => s.id === "K-1040")!;
  const pending = () => matchesFilter(s, "unanswered");
  assert.equal(pending(), true);
  act(w, { type: "read", id: s.id }, undefined, start);
  assert.equal(s.messages.filter((m) => !m.read).length, 0);
  assert.equal(pending(), true);
  act(w, { type: "message", id: s.id, key: "balas", text: "Balasan simulasi" }, undefined, start);
  assert.equal(pending(), false);
  act(w, { type: "close", id: s.id }, undefined, start + 1);
  syncTime(w, start + hour);
  assert.equal(s.chat, "completed");
});

test("RME dan resep tetap terkait kunjungan, tebus sendiri tidak membuat pesanan", () => {
  const w = seedWorkspace(start);
  const id = "K-1042";
  const record = {
    ...emptyRecord,
    complaint: "Keluhan uji",
    diagnosis: "Diagnosis uji",
    plan: "Tindakan uji",
    id,
    type: "record",
    status: "final",
  } as const;
  w.userId = "irfan";
  act(w, record, undefined, start);
  const items = [{ medicineId: "obat-a", quantity: 1, directions: "Penggunaan simulasi" }];
  act(w, { type: "prescribe", id, items }, undefined, start);
  act(
    w,
    { ...w.medicines[0], type: "medicine", name: "Obat diganti", active: false },
    undefined,
    start + 1,
  );
  const rx = w.sessions.find((s) => s.id === id)!.prescription!;
  assert.equal(rx.items[0].medicine.name, "Obat contoh A");
  w.userId = "admin";
  assert.ok(
    view(w, start).sessions.every(
      (s) => !s.records.length && !s.messages.length && !s.prescription,
    ),
  );
  assert.throws(() => act(w, record, undefined, start));
  w.userId = "bima";
  assert.ok(!view(w, start).sessions.some((s) => s.id === id));
  w.userId = "alya";
  const count = w.orders.length;
  act(w, { type: "redeem", id }, undefined, start);
  assert.equal(rx.redemption, "self");
  assert.equal(w.orders.length, count);
  assert.equal(view(w, start).sessions.find((s) => s.id === id)!.records.length, 0);
});

test("blokir slot dan perubahan tarif hanya memengaruhi booking berikutnya", () => {
  const w = seedWorkspace(start);
  w.userId = "alya";
  const original = w.sessions[0].invoice.total;
  const slot = view(w, start).slots.find((s) => s.available)!.at;
  w.userId = "admin";
  act(w, { type: "settings", available: false, fee: 110500 }, undefined, start);
  act(w, { type: "slot", at: slot, blocked: true }, undefined, start);
  w.userId = "alya";
  assert.throws(() =>
    act(w, { type: "book", mode: "direct", key: "direct", consent: true }, undefined, start),
  );
  const op = { type: "book", mode: "scheduled", slot, key: "slot", consent: true } as const;
  assert.throws(() => act(w, op, undefined, start));
  w.userId = "admin";
  act(w, { type: "slot", at: slot, blocked: false }, undefined, start);
  w.userId = "alya";
  const id = act(w, op, undefined, start);
  assert.equal(w.sessions.find((s) => s.id === id)?.invoice.base, 110500);
  assert.equal(w.sessions.find((s) => s.id === "K-1042")?.invoice.total, original);
});
