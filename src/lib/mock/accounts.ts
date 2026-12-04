import "server-only";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { demoAccounts, patientConsents, type Profile } from "@/lib/practice";
import type { Operation } from "./contract";
import type { Workspace } from "./fixtures";
import { DemoError } from "./store";

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 32).toString("hex");
}
function matchesPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(scryptSync(password, salt, 32), Buffer.from(hash, "hex"));
}
const demoPasswordHash = hashPassword("PraktikDemo123");
const samplePatients = new Set<string>(
  demoAccounts.filter((a) => a.role === "patient").map((a) => a.id),
);

export function requireAvailableEmail(space: Workspace, email: string, currentId?: string) {
  if (space.profiles.some((p) => p.email.toLowerCase() === email && p.id !== currentId))
    throw new DemoError("Alamat email ini sudah digunakan.", 422, "email");
}

type AccountOperation = Extract<
  Operation,
  { type: "login" | "register" | "requestReset" | "resetPassword" }
>;
export function patientAccount(space: Workspace, op: AccountOperation, now: number) {
  if (space.userId) throw new DemoError("Keluar dari akun aktif untuk melanjutkan.", 409);
  if (op.type === "resetPassword") {
    const entry = [...space.resetLinks].find(([, link]) => link.token === op.token);
    if (!entry || entry[1].expiresAt <= now)
      throw new DemoError(
        "Tautan pemulihan sudah digunakan atau kedaluwarsa. Minta tautan baru.",
        422,
        "token",
      );
    space.passwordHashes.set(entry[0], hashPassword(op.password));
    space.resetLinks.delete(entry[0]);
    return;
  }
  if (op.type === "register") {
    requireAvailableEmail(space, op.email);
    const profile: Profile = {
      id: randomUUID(),
      role: "patient",
      name: op.name,
      phone: op.phone,
      email: op.email,
      consents: patientConsents(now),
    };
    space.passwordHashes.set(profile.id, hashPassword(op.password));
    space.profiles.push(profile);
    space.userId = profile.id;
    return;
  }
  const patient = space.profiles.find(
    (p) => p.role === "patient" && p.email.toLowerCase() === op.email,
  );
  if (op.type === "requestReset") {
    // The mock inbox receives an opaque link even for unknown addresses.
    const token = randomUUID();
    if (patient) space.resetLinks.set(patient.id, { token, expiresAt: now + 15 * 60_000 });
    return token;
  }
  const stored =
    patient &&
    (space.passwordHashes.get(patient.id) ??
      (samplePatients.has(patient.id) ? demoPasswordHash : undefined));
  const matches = matchesPassword(op.password, stored ?? demoPasswordHash);
  if (!patient || !stored || !matches)
    throw new DemoError("Alamat email atau kata sandi salah.", 401);
  space.userId = patient.id;
}
