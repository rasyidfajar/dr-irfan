"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  MessageCircleMore,
  Package,
  Sun,
  Truck,
} from "lucide-react";
import { useDemo } from "./demo-provider";
import { CalendarChip, Empty, PracticeInfo, SectionHead, SessionRow } from "./shared";
import { orderLabels } from "@/lib/practice";
import dynamic from "next/dynamic";
const StaffDashboard = dynamic(() => import("./staff-dashboard").then((m) => m.StaffDashboard));

export function Home() {
  const { data } = useDemo();
  const user = data.user!;
  if (user.role !== "patient") return <StaffDashboard />;
  const order = data.orders[0];
  return (
    <div className="content home-page">
      <div className="welcome-row">
        <div>
          <h1>
            Halo, {user.name.split(" ")[0]}!{" "}
            <Sun className="greeting-sun" aria-hidden="true" size={29} strokeWidth={1.7} />
          </h1>
          <p>Pantau konsultasi dan layanan kesehatan Anda di sini.</p>
        </div>
        <CalendarChip now={data.now} />
      </div>
      <section className="hero" aria-label="Konsultasi dengan dr. Irfan">
        <div className="hero-photo">
          <Image
            src="/dr-irfan.webp"
            alt="Ilustrasi dr. Irfan di ruang praktik"
            fill
            priority
            sizes="(min-width: 1024px) 660px, (min-width: 600px) 58vw, 100vw"
          />
        </div>
        <div className="hero-surface" />
        <div className="hero-content">
          <span className="availability">
            <i className={data.available ? "" : "unavailable"} />
            {data.available ? "Dokter tersedia" : "Dokter di luar sesi langsung"}
          </span>
          <h2>
            Konsultasi dengan
            <br />
            dr. Irfan
          </h2>
          <p>
            Mulai konsultasi langsung atau pilih jadwal
            <br className="hero-break" /> yang sesuai untuk Anda.
          </p>
          <div className="hero-actions">
            {data.available && (
              <Link className="hero-primary" href="/booking?mode=langsung">
                <MessageCircleMore size={18} />
                Konsultasi langsung
              </Link>
            )}
            <Link className="hero-secondary" href="/booking?mode=jadwal">
              <CalendarDays size={17} />
              Pilih jadwal
            </Link>
          </div>
        </div>
      </section>
      <div className="home-columns">
        <section>
          <SectionHead title="Konsultasi saya" href="/konsultasi" />
          <div className="panel home-sessions">
            {data.sessions.length ? (
              data.sessions.slice(0, 3).map((s) => <SessionRow key={s.id} session={s} />)
            ) : (
              <Empty
                title="Belum ada konsultasi"
                body="Pilih layanan di atas untuk membuat booking pertama."
              />
            )}
          </div>
          {order && (
            <Link className="order-band" href={"/pesanan/" + order.id}>
              <span className="parcel-icon">
                {order.status === "shipped" ? <Truck /> : <Package />}
              </span>
              <span>
                <strong>Pesanan obat Anda</strong>
                <small>
                  {order.id} <span className="sep">·</span> {orderLabels[order.status]}
                </small>
              </span>
              <span className="track-label">
                Lihat pesanan <ArrowRight size={15} />
              </span>
              <ChevronRight className="track-mobile" size={18} />
            </Link>
          )}
        </section>
        <section>
          <SectionHead title="Informasi praktik" />
          <PracticeInfo fee={data.fee} />
        </section>
      </div>
    </div>
  );
}
