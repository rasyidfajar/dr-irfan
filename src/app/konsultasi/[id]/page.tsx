import { SessionDetail } from "@/components/sessions";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <SessionDetail id={(await params).id} />;
}
