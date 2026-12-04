import "server-only";
import { NextResponse } from "next/server";
import { DemoError } from "./store";

export const cookieName = "irfan_demo";
export const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export function fail(error: unknown) {
  if (error instanceof DemoError) {
    return NextResponse.json(
      { message: error.message, fields: error.field ? { [error.field]: error.message } : {} },
      { status: error.status, headers: privateHeaders },
    );
  }
  return NextResponse.json(
    { message: "Permintaan tidak dapat diproses. Silakan coba lagi." },
    { status: 400, headers: privateHeaders },
  );
}
