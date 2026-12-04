import "server-only";
import {
  clinicAccount,
  demoAccounts,
  emptyRecord,
  hour,
  patientConsents,
  type BankEntry,
  type Invoice,
  type Medicine,
  type Notice,
  type Order,
  type Profile,
  type Session,
} from "@/lib/practice";
import { initialBankEntries } from "./transfers";

export interface Workspace {
  userId: string | null;
  profiles: Profile[];
  passwordHashes: Map<string, string>;
  resetLinks: Map<string, { token: string; expiresAt: number }>;
  sessions: Session[];
  bankEntries: Map<string, BankEntry>;
  orders: Order[];
  medicines: Medicine[];
  notices: (Notice & { recipient: string })[];
  files: Map<string, File>;
  requests: Map<string, string>;
  available: boolean;
  fee: number;
  blockedSlots: Set<number>;
  lastUsed: number;
}

export function upcomingSlots(now: number) {
  const day = 24 * hour;
  const midnight = Math.floor((now + 7 * hour) / day) * day - 7 * hour;
  const slots: number[] = [];
  for (let i = 0; i < 8; i++) {
    const start = midnight + i * day;
    if (new Date(start + 7 * hour).getUTCDay() === 0) continue;
    for (let half = 16; half < 34; half++) {
      const at = start + (half * hour) / 2;
      if (at > now) slots.push(at);
    }
  }
  return slots;
}
export function invoice(base: number, n: number): Invoice {
  return {
    base,
    total: base + ((n - (base % 1000) + 1000) % 1000),
    code: String(n).padStart(3, "0"),
    account: clinicAccount,
    payment: "pending",
    claim: "pending",
  };
}
export function seedWorkspace(now: number): Workspace {
  const profiles = demoAccounts.map((a) => ({
    ...a,
    email: a.id + "@example.test",
    phone: "0800 0000 0000",
    consents: a.role === "patient" ? patientConsents(now - 90 * hour) : undefined,
  }));
  const tomorrow = upcomingSlots(now).find(
    (at) => at > now + 12 * hour && new Date(at + 7 * hour).getUTCHours() === 10,
  )!;
  const medicines: Medicine[] = [
    {
      id: "obat-a",
      name: "Obat contoh A",
      form: "Tablet",
      strength: "10 mg",
      unit: "tablet",
      active: true,
    },
    {
      id: "obat-b",
      name: "Obat contoh B",
      form: "Kapsul",
      strength: "5 mg",
      unit: "kapsul",
      active: true,
    },
  ];
  const sessions: Session[] = [
    {
      id: "K-1042",
      patientId: "alya",
      patientName: "Alya Putri",
      mode: "direct",
      booking: "confirmed",
      chat: "active",
      createdAt: now - hour,
      deadline: now + 11 * hour,
      activatedAt: now - hour / 2,
      invoice: { ...invoice(100000, 123), payment: "paid", verifiedAt: now - hour / 2 },
      records: [],
      messages: [
        {
          id: "m1",
          sender: "patient",
          text: "Selamat sore, Dok. Saya ingin melanjutkan konsultasi.",
          sentAt: now - 24 * 60_000,
          read: true,
        },
        {
          id: "m2",
          sender: "doctor",
          text: "Halo, Alya. Silakan ceritakan keluhan yang ingin Anda diskusikan hari ini.",
          sentAt: now - 18 * 60_000,
          read: false,
        },
      ],
    },
    {
      id: "K-1043",
      patientId: "alya",
      patientName: "Alya Putri",
      mode: "scheduled",
      booking: "confirmed",
      chat: "waiting_start",
      createdAt: now - 2 * hour,
      deadline: now + 10 * hour,
      scheduledAt: tomorrow,
      invoice: { ...invoice(100000, 64), payment: "paid", verifiedAt: now - hour },
      messages: [],
      records: [],
    },
    {
      id: "K-1031",
      patientId: "alya",
      patientName: "Alya Putri",
      mode: "direct",
      booking: "confirmed",
      chat: "completed",
      createdAt: now - 72 * hour,
      deadline: now - 60 * hour,
      activatedAt: now - 71 * hour,
      closedAt: now - 59 * hour,
      invoice: { ...invoice(100000, 42), payment: "paid", verifiedAt: now - 71 * hour },
      messages: [],
      records: [
        {
          ...emptyRecord,
          complaint: "Kunjungan contoh",
          diagnosis: "Evaluasi kunjungan simulasi",
          plan: "Tindak lanjut melalui praktik.",
          status: "final",
          version: 1,
          savedAt: now - 70 * hour,
          author: "dr. Irfan",
        },
      ],
      prescription: {
        id: "RX-1031",
        doctor: "dr. Irfan",
        issuedAt: now - 70 * hour,
        items: [
          {
            medicine: { ...medicines[0] },
            quantity: 6,
            directions: "Aturan pakai contoh untuk simulasi.",
          },
        ],
        redemption: "order",
      },
    },
    {
      id: "K-1044",
      patientId: "bima",
      patientName: "Bima Pratama",
      mode: "direct",
      booking: "pending",
      chat: "locked",
      createdAt: now - hour,
      deadline: now + 11 * hour,
      invoice: { ...invoice(100000, 7), claim: "submitted", submittedAt: now - hour / 2 },
      messages: [],
      records: [],
    },
    {
      id: "K-1040",
      patientId: "bima",
      patientName: "Bima Pratama",
      mode: "direct",
      booking: "confirmed",
      chat: "active",
      createdAt: now - 3 * hour,
      deadline: now + 9 * hour,
      activatedAt: now - 2 * hour,
      invoice: { ...invoice(100000, 41), payment: "paid", verifiedAt: now - 2 * hour },
      messages: [
        {
          id: "m3",
          sender: "patient",
          text: "Halo Dok, saya sudah siap untuk konsultasi.",
          sentAt: now - hour,
          read: false,
        },
      ],
      records: [],
    },
  ];
  for (const s of sessions) {
    if (s.invoice.verifiedAt !== undefined) {
      s.invoice.receivedAt = s.invoice.verifiedAt - 60_000;
      s.invoice.verifiedBy = { id: "admin", name: profiles.find((p) => p.id === "admin")!.name };
      s.invoice.reference = "SIM-" + s.id;
    }
  }
  const orders: Order[] = [
    {
      id: "OB-1031",
      sessionId: "K-1031",
      prescriptionId: "RX-1031",
      patientId: "alya",
      recipient: "Alya Putri",
      address: "Jl. Contoh No. 8, Bandung",
      contact: profiles[0].phone,
      items: ["Obat contoh A × 6 tablet"],
      status: "shipped",
      medicineCost: 30000,
      deliveryCost: 10000,
      invoice: { ...invoice(40000, 82), payment: "paid", verifiedAt: now - 24 * hour },
      courier: "Kurir praktik",
      tracking: "DEMO-1031",
      history: [
        { status: "requested", at: now - 68 * hour },
        { status: "quoted", at: now - 48 * hour },
        { status: "awaiting_payment", at: now - 36 * hour },
        { status: "processing", at: now - 24 * hour },
        { status: "shipped", at: now - hour },
      ],
    },
  ];
  return {
    userId: null,
    profiles,
    passwordHashes: new Map(),
    resetLinks: new Map(),
    sessions,
    bankEntries: initialBankEntries(sessions),
    orders,
    medicines,
    files: new Map(),
    requests: new Map(),
    blockedSlots: new Set(),
    available: true,
    fee: 100000,
    lastUsed: now,
    notices: [
      {
        id: "n1",
        recipient: "alya",
        title: "Pesanan OB-1031 sedang dikirim",
        href: "/pesanan/OB-1031",
        at: now - hour,
        read: false,
      },
      {
        id: "n2",
        recipient: "alya",
        title: "Pesan baru dari dr. Irfan",
        href: "/konsultasi/K-1042",
        at: now - 18 * 60000,
        read: false,
      },
      {
        id: "n3",
        recipient: "admin",
        title: "Transfer K-1044 menunggu verifikasi",
        href: "/konsultasi/K-1044",
        at: now - hour / 2,
        read: false,
      },
    ],
  };
}
