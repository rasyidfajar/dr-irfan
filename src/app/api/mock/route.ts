import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { schema } from "@/lib/mock/contract";
import { act } from "@/lib/mock/actions";
import { DemoError, view, workspace } from "@/lib/mock/store";
import { cookieName, fail, privateHeaders } from "@/lib/mock/http";
import { validateFile } from "@/lib/mock/media";
import { maxFileSize } from "@/lib/practice";

export function GET(req: NextRequest) {
  const incoming = req.cookies.get(cookieName)?.value;
  const { id, space } = workspace(incoming, true);
  const response = NextResponse.json({ view: view(space) }, { headers: privateHeaders });
  if (incoming !== id)
    response.cookies.set(cookieName, id, {
      httpOnly: true,
      sameSite: "strict",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
    });
  return response;
}
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get("origin");
    const host = req.headers.get("host") ?? req.nextUrl.host;
    const requestOrigin = new URL(`${req.nextUrl.protocol}//${host}`).origin;
    if (origin && origin !== requestOrigin)
      throw new DemoError("Asal permintaan tidak sesuai.", 403);
    if (Number(req.headers.get("content-length")) > maxFileSize + 64000)
      throw new DemoError("Lampiran melebihi 5 MB.", 422, "file");
    const { space } = workspace(req.cookies.get(cookieName)?.value);
    const multipart = req.headers.get("content-type")?.startsWith("multipart/form-data");
    const form = multipart ? await req.formData() : null;
    const body: unknown = form ? JSON.parse(String(form.get("operation"))) : await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path.length) fields[String(issue.path[0])] ??= issue.message;
      }
      return NextResponse.json(
        { message: parsed.error.issues[0].message, fields },
        { status: 422, headers: privateHeaders },
      );
    }
    const op = parsed.data;
    const file = form?.get("file");
    let attachment;
    if (file instanceof File) {
      if (op.type !== "message" && op.type !== "claim")
        throw new DemoError("Tindakan ini tidak menerima berkas.", 422, "file");
      await validateFile(file, op.type === "claim");
      attachment = { id: randomUUID(), name: file.name.slice(0, 140), type: file.type };
    }
    if (req.headers.get("x-demo-user") !== (space.userId ?? "guest"))
      throw new DemoError("Akun telah berganti. Muat ulang halaman ini.", 409);
    const id = act(space, op, attachment);
    if (attachment && file instanceof File) {
      // A retried claim or message can resolve to an existing item.
      const used = space.sessions.some(
        (s) =>
          s.invoice.proof?.id === attachment.id ||
          s.messages.some((m) => m.media?.id === attachment.id),
      );
      if (used) space.files.set(attachment.id, file);
    }
    return NextResponse.json({ view: view(space), id }, { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
