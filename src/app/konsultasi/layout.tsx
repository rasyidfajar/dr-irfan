import { SessionLayout } from "@/components/sessions";
export const metadata = { title: "Konsultasi" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionLayout>{children}</SessionLayout>;
}
