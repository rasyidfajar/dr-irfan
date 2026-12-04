import { NextRequest } from "next/server";
import { cookieName, fail, privateHeaders } from "@/lib/mock/http";
import { DemoError, view, workspace } from "@/lib/mock/store";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { space } = workspace(req.cookies.get(cookieName)?.value);
    const visible = view(space).sessions;
    if (
      !visible.some((s) => s.invoice.proof?.id === id || s.messages.some((m) => m.media?.id === id))
    )
      throw new DemoError("Lampiran tidak ditemukan.", 404);
    const file = space.files.get(id);
    if (!file) throw new DemoError("Lampiran tidak tersedia.", 404);
    return new Response(file, {
      headers: {
        ...privateHeaders,
        "Content-Type": file.type,
        "Content-Length": String(file.size),
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
