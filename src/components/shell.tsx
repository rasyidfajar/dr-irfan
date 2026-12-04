"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Bell,
  BookOpen,
  BriefcaseMedical,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  ClipboardList,
  House,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  Package,
  Settings2,
  ShieldCheck,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { useDemo, useTask } from "./demo-provider";
import { Brand, Empty, ErrorText, Modal } from "./shared";
import {
  consentVersions,
  dateTime,
  demoAccounts,
  initials,
  roleNames,
  type Role,
} from "@/lib/practice";
import { accountHref, isAccountPath, portalDestination } from "@/lib/account-routes";
import { useEffect, type ReactNode } from "react";

const patientNav = [
  { href: "/", label: "Beranda", icon: House },
  { href: "/konsultasi", label: "Konsultasi", icon: MessageSquareText },
  { href: "/pesanan", label: "Pesanan", icon: Package },
  { href: "/akun", label: "Akun", icon: CircleUserRound },
];
function staffNav(role: Role) {
  return [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    {
      href: "/konsultasi",
      label: role === "doctor" ? "Sesi dan booking" : "Manajemen booking",
      icon: CalendarDays,
    },
    ...(role === "doctor"
      ? [{ href: "/rekam-medis", label: "Rekam medis", icon: ClipboardList }]
      : []),
    { href: "/pesanan", label: "Pesanan obat", icon: Package },
    { href: "/pendapatan", label: "Pendapatan", icon: Wallet },
    { href: "/praktik", label: "Pengaturan praktik", icon: Settings2 },
    { href: "/akun", label: "Akun", icon: CircleUserRound },
  ];
}
function NavLinks({ role, modal = false }: { role: Role; modal?: boolean }) {
  const path = usePathname();
  return (role === "patient" ? patientNav : staffNav(role)).map(({ href, label, icon: Icon }) => {
    const active = href === "/" ? path === "/" : path.startsWith(href);
    const link = (
      <Link
        href={href}
        className={active ? "nav-link active" : "nav-link"}
        aria-current={active ? "page" : undefined}
      >
        <Icon size={18} strokeWidth={1.8} />
        {label}
      </Link>
    );
    return modal ? (
      <DialogClose key={href} asChild>
        {link}
      </DialogClose>
    ) : (
      <span key={href} className="nav-item">
        {link}
      </span>
    );
  });
}
function Inbox() {
  const { data, mutate } = useDemo();
  const task = useTask();
  const unread = data.notices.filter((n) => !n.read).length;
  return (
    <Modal
      title="Pemberitahuan"
      description="Pembaruan terbaru dari praktik."
      trigger={
        <button className="icon-button bell" aria-label={`Pemberitahuan, ${unread} belum dibaca`}>
          <Bell size={20} />
          {unread > 0 && <i />}
        </button>
      }
    >
      {data.notices.length ? (
        <>
          <div className="notice-list">
            {data.notices.map((n) => (
              <DialogClose key={n.id} asChild>
                <Link className="notice" href={n.href}>
                  <span className={n.read ? "read-dot read" : "read-dot"} />
                  <div>
                    <strong>{n.title}</strong>
                    <small>{dateTime(n.at)}</small>
                  </div>
                  <ArrowRight size={15} />
                </Link>
              </DialogClose>
            ))}
          </div>
          {!!unread && (
            <Button
              variant="outline"
              disabled={task.busy}
              onClick={() => task.run(() => mutate({ type: "notices" }))}
            >
              Tandai semua dibaca
            </Button>
          )}
          <ErrorText>{task.error}</ErrorText>
        </>
      ) : (
        <Empty icon={Bell} title="Belum ada pemberitahuan" />
      )}
    </Modal>
  );
}
export function AccountChoices() {
  const { data, switchDemo } = useDemo();
  const params = useSearchParams();
  const task = useTask();
  return (
    <div className="stack">
      {demoAccounts.map((a) => (
        <button
          key={a.id}
          className="account-choice"
          disabled={task.busy || data.user?.id === a.id}
          onClick={() =>
            task.run(() =>
              switchDemo(a.id, data.user ? "/" : portalDestination(params.get("next"))),
            )
          }
        >
          <span className={`person-icon ${a.role}`}>
            {a.role === "patient" ? (
              <CircleUserRound />
            ) : a.role === "doctor" ? (
              <Stethoscope />
            ) : (
              <BriefcaseMedical />
            )}
          </span>
          <span>
            <strong>{a.name}</strong>
            <small>
              {roleNames[a.role]}
              {data.user?.id === a.id && " · Akun aktif"}
            </small>
          </span>
          <ArrowRight size={17} />
        </button>
      ))}
      <ErrorText>{task.error}</ErrorText>
    </div>
  );
}
function AccountRedirect({ path, guest }: { path: string; guest: boolean }) {
  const router = useRouter();
  const query = useSearchParams();
  useEffect(() => {
    const suffix = query.size ? "?" + query.toString() : "";
    router.replace(
      guest
        ? accountHref("/login", path + suffix + window.location.hash)
        : portalDestination(query.get("next")),
    );
  }, [guest, path, query, router]);
  return (
    <main className="startup" role="status">
      {guest ? "Membuka halaman masuk…" : "Membuka portal…"}
    </main>
  );
}
export function Privacy({ trigger }: { trigger: React.ReactElement }) {
  return (
    <Modal
      title="Privasi konsultasi"
      description={"Kebijakan privasi versi " + consentVersions.privacy}
      trigger={trigger}
    >
      <div className="prose-small">
        <p>
          Gunakan identitas, percakapan, dan lampiran contoh. Dokter dapat membaca catatan klinis.
          Admin melihat data booking, bukti transfer, dan informasi pengiriman.
        </p>
        <p>
          Data simulasi tersimpan sementara di memori server. Cookie digunakan untuk membuka kembali
          ruang demo Anda.
        </p>
        <p>
          Layanan chat ditujukan untuk konsultasi non-darurat. Dalam keadaan darurat, kunjungi IGD
          terdekat.
        </p>
      </div>
    </Modal>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const { data } = useDemo();
  const path = usePathname();
  const user = data.user;
  const publicAccount = isAccountPath(path);
  if (!user && publicAccount) return children;
  if (!user || publicAccount) return <AccountRedirect path={path} guest={!user} />;
  const patient = user.role === "patient";
  const sessionDetail = /^\/konsultasi\/[^/]+$/.test(path);
  return (
    <div
      className={`app-shell ${patient ? "patient" : "staff"} ${sessionDetail ? "in-session" : ""}`}
    >
      <a className="skip-link" href="#main">
        Langsung ke isi
      </a>
      <header className="topbar">
        <div className="header-inner">
          <Brand />
          {patient && (
            <nav className="desktop-patient-nav" aria-label="Navigasi utama">
              <NavLinks role="patient" />
            </nav>
          )}
          {!patient && (
            <span className="staff-indicator">
              <BookOpen size={15} /> Ruang kerja praktik
            </span>
          )}
          <div className="header-actions">
            <Inbox />
            <span className="header-rule" />
            <Link href="/akun" className="account-button" aria-label={"Akun " + user.name}>
              <span className="avatar">{initials(user.name)}</span>
              <span className="account-name">
                <strong>{user.name}</strong>
                <small>{roleNames[user.role]}</small>
              </span>
              <ChevronDown size={15} className="account-chevron" />
            </Link>
            {!patient && (
              <div className="mobile-menu">
                <Modal
                  title="Menu praktik"
                  description={roleNames[user.role]}
                  trigger={
                    <button aria-label="Buka menu praktik" className="icon-button">
                      <Menu />
                    </button>
                  }
                >
                  <nav className="menu-links">
                    <NavLinks role={user.role} modal />
                  </nav>
                </Modal>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className={patient ? "patient-frame" : "staff-frame"}>
        {!patient && (
          <aside className="side-menu">
            <nav aria-label="Menu praktik">
              <NavLinks role={user.role} />
            </nav>
          </aside>
        )}
        <main id="main" className="main-content">
          {children}
        </main>
      </div>
      {patient && (
        <nav className="bottom-nav" aria-label="Navigasi pasien">
          <NavLinks role="patient" />
        </nav>
      )}
      <footer className="site-footer">
        <span>
          Praktik dr. Irfan <span className="sep">·</span> Data simulasi
        </span>
        <Privacy
          trigger={
            <button>
              <ShieldCheck size={15} /> Privasi layanan
            </button>
          }
        />
      </footer>
    </div>
  );
}
