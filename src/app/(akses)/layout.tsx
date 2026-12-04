import Link from "next/link";
import { MapPin, ShieldCheck } from "lucide-react";
import { Brand } from "@/components/shared";
import { PublicPractice } from "@/components/patient-auth";
import { Privacy } from "@/components/shell";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./access.css";

export const metadata: Metadata = { referrer: "no-referrer" };

export default function AccessLayout({ children }: { children: ReactNode }) {
  return (
    <div className="access-page">
      <a className="skip-link" href="#main">
        Langsung ke formulir
      </a>
      <header className="access-header">
        <div className="access-bar">
          <Brand />
          <Link href="#informasi-praktik" className="access-info-link">
            <MapPin size={16} /> Info praktik
          </Link>
        </div>
      </header>
      <main id="main" className="access-main">
        <section className="access-form-column" aria-labelledby="access-title">
          {children}
        </section>
        <PublicPractice />
      </main>
      <footer className="access-footer">
        <span>
          Praktik dr. Irfan <span className="sep">·</span> Data simulasi
        </span>
        <Privacy
          trigger={
            <button type="button">
              <ShieldCheck size={15} /> Privasi layanan
            </button>
          }
        />
      </footer>
    </div>
  );
}
