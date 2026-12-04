import assert from "node:assert/strict";
import test from "node:test";
import { act } from "../../src/lib/mock/actions";
import { seedWorkspace } from "../../src/lib/mock/fixtures";
import { view } from "../../src/lib/mock/store";
import { hour } from "../../src/lib/practice";
import { bookingMatches, clinicalQueue } from "../../src/lib/staff-work";

const start = Date.UTC(2026, 11, 2, 1);

test("verifikasi mensyaratkan mutasi yang cocok dan menyimpan satu jejak serta satu kabar per penerima", () => {
  const w = seedWorkspace(start);
  const id = "K-1044",
    s = w.sessions.find((s) => s.id === id)!;
  const entry = w.bankEntries.get(id)!;
  const op = { type: "verify", id, reference: entry.reference } as const;
  w.userId = "bima";
  assert.throws(() => act(w, op, undefined, start), /tidak tersedia/);
  w.userId = "admin";
  assert.throws(() => act(w, { ...op, reference: "SIM-K-1040" }, undefined, start), /Pilih mutasi/);
  for (const bad of [
    { amount: entry.amount + 1 },
    { account: "rekening lain" },
    { receivedAt: s.createdAt - 1 },
    { receivedAt: s.deadline },
  ]) {
    w.bankEntries.set(id, { ...entry, ...bad });
    assert.throws(() => act(w, op, undefined, s.deadline));
    assert.equal(s.invoice.payment, "pending");
    assert.equal(s.chat, "locked");
  }
  w.bankEntries.set(id, entry);
  const when = s.deadline + 1;
  act(w, op, undefined, when);
  act(w, op, undefined, when + 1);
  w.userId = "irfan";
  act(w, op, undefined, when + 2);
  assert.deepEqual(
    [s.booking, s.chat, s.activatedAt, s.invoice.verifiedAt, s.invoice.receivedAt],
    ["confirmed", "active", when, when, entry.receivedAt],
  );
  assert.deepEqual(s.invoice.verifiedBy, { id: "admin", name: "Rina Dewi" });
  const [review] = s.invoice.reviews!;
  assert.equal(s.invoice.reviews!.length, 1);
  assert.equal(review.kind, "restored");
  assert.equal(review.before.booking, "expired");
  assert.equal(review.after.payment, "paid");
  for (const recipient of ["bima", "irfan"])
    assert.equal(
      w.notices.filter(
        (n) => n.recipient === recipient && n.href === "/konsultasi/" + id && n.at === when,
      ).length,
      1,
    );
  assert.throws(() => act(w, { ...op, reference: "lain" }, undefined, when + 3), /referensi lain/);
  w.userId = "bima";
  const bill = view(w, when).sessions.find((s) => s.id === id)!.invoice;
  for (const key of ["reference", "reviews", "bankEntry", "verifiedBy", "receivedAt"] as const)
    assert.equal(bill[key], undefined);
});

test("rekonsiliasi mempertahankan slot yang sudah dipesan pasien lain dan memerlukan jadwal pengganti yang tersedia", () => {
  const w = seedWorkspace(start);
  w.userId = "alya";
  const slot = view(w, start).slots.find((s) => s.available && s.at > start + 26 * hour)!.at;
  const id = act(
    w,
    { type: "book", mode: "scheduled", slot, key: "jadwal-a", consent: true },
    undefined,
    start,
  )!;
  act(w, { type: "claim", id }, undefined, start + 60_000);
  const when = start + 12 * hour;
  w.userId = "bima";
  const other = act(
    w,
    { type: "book", mode: "scheduled", slot, key: "jadwal-b", consent: true },
    undefined,
    when,
  )!;
  w.userId = "admin";
  const op = { type: "verify", id, reference: w.bankEntries.get(id)!.reference } as const;
  assert.throws(() => act(w, op, undefined, when), /jadwal|Jadwal/);
  assert.throws(
    () => act(w, { ...op, replacement: { slot, consent: true } }, undefined, when),
    /terisi/,
  );
  const s = w.sessions.find((s) => s.id === id)!;
  assert.equal(s.invoice.payment, "pending");
  const replacement = view(w, when).slots.find((x) => x.available && x.at > slot)!.at;
  act(w, { ...op, replacement: { slot: replacement, consent: true } }, undefined, when);
  assert.equal(s.scheduledAt, replacement);
  assert.equal(s.chat, "waiting_start");
  assert.equal(w.sessions.find((s) => s.id === other)?.scheduledAt, slot);
  assert.match(s.invoice.reviews!.at(-1)!.reason!, /Pasien menyetujui/);
  assert.equal(view(w, replacement).sessions.find((s) => s.id === id)!.chat, "active");
});

test("dashboard menelusuri kode tiga digit, nominal, dan sesi yang perlu balasan", () => {
  const w = seedWorkspace(start);
  w.userId = "admin";
  const s = view(w, start).sessions.find((s) => s.id === "K-1044")!;
  for (const query of ["007", "Rp100.007", "bima langsung", "K-1044", "menunggu verifikasi"])
    assert.ok(bookingMatches(s, query));
  assert.ok(!bookingMatches(s, "Alya"));
  assert.ok(
    view(w, start).sessions.every(
      (s) => !s.messages.length && !s.records.length && !s.prescription,
    ),
  );
  w.userId = "irfan";
  assert.equal(clinicalQueue(view(w, start).sessions)[0].id, "K-1040");
});
