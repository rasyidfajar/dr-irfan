import { z } from "zod";

const id = z.string().trim().min(1).max(100);
const text = z.string().trim().max(2500);
const required = z.string().trim().min(1, "Wajib diisi.").max(500);
const amount = z.number().int().min(0).max(100_000_000);
const target = { id };
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Alamat email terlalu panjang.")
  .pipe(z.email("Masukkan alamat email yang valid."));
const contact = {
  name: z.string().trim().min(1, "Masukkan nama lengkap.").max(120, "Nama maksimal 120 karakter."),
  email,
  phone: z
    .string()
    .trim()
    .max(32, "Nomor kontak terlalu panjang.")
    .regex(/^\+?[\d ()-]+$/, "Masukkan nomor kontak yang valid.")
    .refine(
      (value) => /^\d{8,15}$/.test(value.replace(/\D/g, "")),
      "Gunakan 8 sampai 15 digit untuk nomor kontak.",
    ),
};
const passwordFields = {
  password: z
    .string()
    .min(8, "Gunakan minimal 8 karakter.")
    .max(128, "Kata sandi maksimal 128 karakter."),
  passwordConfirmation: z.string().min(1, "Ulangi kata sandi Anda."),
};
const passwordsMatch = (value: { password: string; passwordConfirmation: string }) =>
  value.password === value.passwordConfirmation;
const mismatch = { path: ["passwordConfirmation"], message: "Kedua kata sandi harus sama." };

export const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("switchDemo"), account: z.enum(["alya", "bima", "irfan", "admin"]) }),
  z.object({
    type: z.literal("login"),
    email,
    password: z
      .string()
      .min(1, "Masukkan kata sandi.")
      .max(128, "Kata sandi maksimal 128 karakter."),
  }),
  z
    .object({
      type: z.literal("register"),
      ...contact,
      ...passwordFields,
      privacy: z.boolean().refine(Boolean, "Persetujuan privasi diperlukan."),
      teleconsultation: z.boolean().refine(Boolean, "Persetujuan telekonsultasi diperlukan."),
    })
    .refine(passwordsMatch, mismatch),
  z.object({ type: z.literal("requestReset"), email }),
  z
    .object({ type: z.literal("resetPassword"), token: id, ...passwordFields })
    .refine(passwordsMatch, mismatch),
  z.object({ type: z.literal("logout") }),
  z.object({ type: z.literal("profile"), ...contact }),
  z.object({
    type: z.literal("book"),
    mode: z.enum(["direct", "scheduled"]),
    slot: z.number().optional(),
    key: id,
    consent: z.literal(true),
  }),
  z.object({ type: z.literal("claim"), ...target }),
  z.object({
    type: z.literal("verify"),
    ...target,
    reference: required,
    replacement: z.object({ slot: z.number().int(), consent: z.literal(true) }).optional(),
  }),
  z.object({ type: z.literal("correct"), ...target, reason: required }),
  z.object({ type: z.literal("reschedule"), ...target, slot: z.number().optional() }),
  z.object({ type: z.literal("message"), ...target, text, key: id }),
  z.object({ type: z.literal("read"), ...target }),
  z.object({ type: z.literal("close"), ...target }),
  z.object({
    type: z.literal("record"),
    ...target,
    status: z.enum(["draft", "final"]),
    complaint: text,
    history: text,
    assessment: text,
    diagnosis: text,
    plan: text,
    followUp: text,
    reason: text.optional(),
  }),
  z.object({
    type: z.literal("prescribe"),
    ...target,
    items: z
      .array(
        z.object({
          medicineId: id,
          quantity: z.number().int().min(1).max(1000),
          directions: required,
        }),
      )
      .min(1)
      .max(20),
  }),
  z.object({ type: z.literal("redeem"), ...target }),
  z.object({
    type: z.literal("order"),
    ...target,
    recipient: required,
    address: required,
    contact: required,
    consent: z.literal(true),
  }),
  z.object({ type: z.literal("quote"), ...target, medicineCost: amount, deliveryCost: amount }),
  z.object({ type: z.literal("approve"), ...target }),
  z.object({ type: z.literal("paidOrder"), ...target, reference: required }),
  z.object({ type: z.literal("ship"), ...target, courier: required, tracking: required }),
  z.object({ type: z.literal("receive"), ...target }),
  z.object({ type: z.literal("orderIssue"), ...target, reason: required, cancel: z.boolean() }),
  z.object({ type: z.literal("notices") }),
  z.object({ type: z.literal("slot"), at: z.number(), blocked: z.boolean() }),
  z.object({ type: z.literal("settings"), available: z.boolean(), fee: amount.min(1) }),
  z.object({
    type: z.literal("medicine"),
    id: id.optional(),
    name: required,
    form: required,
    strength: required,
    unit: required,
    active: z.boolean(),
  }),
]);
export type Operation = z.infer<typeof schema>;
