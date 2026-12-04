import { Booking } from "@/components/booking";
export const metadata = { title: "Buat konsultasi" };
export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  return <Booking initialMode={(await searchParams).mode === "jadwal" ? "scheduled" : "direct"} />;
}
