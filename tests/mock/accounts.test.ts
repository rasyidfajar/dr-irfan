import assert from "node:assert/strict";
import test from "node:test";
import { accountHref, portalDestination } from "../../src/lib/account-routes";
import { act } from "../../src/lib/mock/actions";
import { schema } from "../../src/lib/mock/contract";
import { seedWorkspace } from "../../src/lib/mock/fixtures";
import { DemoError, view } from "../../src/lib/mock/store";
import { consentVersions } from "../../src/lib/practice";

const now = Date.UTC(2026, 11, 2, 1);
const register = {
  type: "register",
  name: "Dina Contoh",
  email: "DINA@example.test",
  phone: "0812 0000 4321",
  password: "KataSandiContoh",
  passwordConfirmation: "KataSandiContoh",
  privacy: true,
  teleconsultation: true,
} as const;

test("tamu hanya membaca informasi praktik, pasien baru menerima ruang kosong dan dua rekaman persetujuan", () => {
  const space = seedWorkspace(now);
  const guest = view(space, now);
  assert.equal(guest.user, null);
  assert.ok(guest.fee > 0);
  for (const list of [guest.slots, guest.sessions, guest.orders, guest.notices, guest.medicines])
    assert.deepEqual(list, []);
  const invalid = schema.safeParse({
    ...register,
    passwordConfirmation: "berbeda",
    privacy: false,
    teleconsultation: false,
  });
  assert.ok(!invalid.success);
  assert.deepEqual(
    new Set(invalid.error.issues.map((issue) => issue.path[0])),
    new Set(["privacy", "teleconsultation", "passwordConfirmation"]),
  );
  const operation = schema.parse(register);
  act(space, operation, undefined, now);
  const result = view(space, now);
  assert.equal(result.user?.role, "patient");
  assert.equal(result.user.email, "dina@example.test");
  assert.deepEqual(result.user.consents, {
    privacy: { version: consentVersions.privacy, acceptedAt: now },
    teleconsultation: { version: consentVersions.teleconsultation, acceptedAt: now },
  });
  assert.deepEqual(result.sessions, []);
  assert.deepEqual(result.orders, []);
  const passwordHash = space.passwordHashes.get(result.user.id)!;
  assert.ok(passwordHash && !passwordHash.includes(register.password));
  assert.ok(!JSON.stringify(result).includes(passwordHash));
  act(space, { type: "logout" }, undefined, now);
  assert.throws(
    () => act(space, operation, undefined, now),
    (e) => e instanceof DemoError && e.field === "email",
  );
  assert.equal(space.userId, null);
  act(
    space,
    schema.parse({ type: "login", email: " Dina@Example.test ", password: register.password }),
    undefined,
    now,
  );
  assert.equal(space.userId, result.user.id);
});

test("tautan pemulihan mock terikat akun dan ruang, diganti oleh permintaan terbaru, dan habis tepat 15 menit", () => {
  const space = seedWorkspace(now);
  const request = { type: "requestReset", email: "alya@example.test" } as const;
  const reset = (token: string) =>
    ({
      type: "resetPassword",
      token,
      password: "ContohBaru123",
      passwordConfirmation: "ContohBaru123",
    }) as const;
  const unknown = act(space, { ...request, email: "belum-ada@example.test" }, undefined, now)!;
  const first = act(space, request, undefined, now)!;
  const second = act(space, request, undefined, now + 1)!;
  assert.equal(unknown.length, first.length);
  for (const token of [unknown, first])
    assert.throws(() => act(space, reset(token), undefined, now + 2), /Tautan pemulihan/);
  assert.throws(
    () => act(seedWorkspace(now), reset(second), undefined, now + 2),
    /Tautan pemulihan/,
  );
  assert.ok(!JSON.stringify(view(space, now)).includes(second));
  assert.throws(() => act(space, reset(second), undefined, now + 1 + 15 * 60_000), /kedaluwarsa/);
  const fresh = act(space, request, undefined, now + 16 * 60_000)!;
  act(space, reset(fresh), undefined, now + 31 * 60_000 - 1);
  assert.equal(space.userId, null);
  assert.throws(() => act(space, reset(fresh), undefined, now + 31 * 60_000), /Tautan pemulihan/);
  const login = { type: "login", email: request.email, password: "PraktikDemo123" } as const;
  assert.throws(() => act(space, login), /Alamat email atau kata sandi salah/);
  act(space, { ...login, email: "bima@example.test" });
  assert.equal(space.userId, "bima");
  act(space, { type: "logout" });
  act(space, { ...login, password: reset(fresh).password });
  assert.equal(space.userId, "alya");
});

test("perubahan email mempertahankan akun, menolak duplikat, dan mencabut tautan ke alamat lama", () => {
  const space = seedWorkspace(now);
  const token = act(space, { type: "requestReset", email: "alya@example.test" }, undefined, now)!;
  const login = { type: "login", email: "alya@example.test", password: "PraktikDemo123" } as const;
  act(space, login, undefined, now);
  const profile = {
    type: "profile",
    email: "baru@example.test",
    name: "Alya Contoh",
    phone: "081200000001",
  } as const;
  assert.throws(
    () => act(space, schema.parse({ ...profile, email: "BIMA@example.test" }), undefined, now),
    /sudah digunakan/,
  );
  act(space, profile, undefined, now);
  act(space, { type: "logout" }, undefined, now);
  assert.throws(
    () =>
      act(
        space,
        {
          type: "resetPassword",
          token,
          password: "Contoh1baru",
          passwordConfirmation: "Contoh1baru",
        },
        undefined,
        now,
      ),
    /Tautan pemulihan/,
  );
  assert.throws(() => act(space, login, undefined, now), /Alamat email atau kata sandi salah/);
  act(space, { ...login, email: profile.email }, undefined, now);
  assert.ok(view(space, now).sessions.some((s) => s.id === "K-1042"));
});

test("tujuan masuk mempertahankan rute portal beserta kueri dan kembali ke beranda untuk tujuan lain", () => {
  const path = "/booking?mode=jadwal";
  const href = new URL(accountHref("/login", path), "https://portal.invalid");
  assert.equal(href.searchParams.get("next"), path);
  assert.equal(portalDestination("/konsultasi/K-1042"), "/konsultasi/K-1042");
  for (const other of [
    "https://example.test",
    "//example.test",
    "/login",
    "/api/mock",
    "/%2Fexample.test",
    "/\\example.test",
  ])
    assert.equal(portalDestination(other), "/");
});
