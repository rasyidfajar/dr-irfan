"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { HeartPulse, LoaderCircle, RotateCw } from "lucide-react";
import type { Operation } from "@/lib/mock/contract";
import { portalDestination } from "@/lib/account-routes";
import { hour, type MockResponse, type PracticeView, type ValidationError } from "@/lib/practice";

export class RequestError extends Error {
  constructor(
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}
async function unpack(response: Response): Promise<MockResponse> {
  if (response.ok) return response.json() as Promise<MockResponse>;
  const error = (await response.json().catch(() => ({}))) as Partial<ValidationError>;
  throw new RequestError(error.message || "Permintaan gagal. Silakan coba lagi.", error.fields);
}
interface Context {
  data: PracticeView;
  mutate: (op: Operation, file?: File) => Promise<string | undefined>;
  switchDemo: (
    account: Extract<Operation, { type: "switchDemo" }>["account"],
    destination: string,
  ) => Promise<unknown>;
  refresh: () => Promise<void>;
  toast: (message: string) => void;
}
const DemoContext = createContext<Context | null>(null);
export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw new Error("DemoProvider diperlukan.");
  return value;
}
export function DemoProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PracticeView | null>(null);
  const [transitionMessage, setTransitionMessage] = useState("");
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const version = useRef(0);
  const writes = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toast = useCallback((message: string) => {
    clearTimeout(toastTimer.current);
    setNotice(message);
    toastTimer.current = setTimeout(() => setNotice(""), 4200);
  }, []);
  const refresh = useCallback(async () => {
    if (writes.current) return;
    const ticket = ++version.current;
    try {
      const { view } = await unpack(await fetch("/api/mock", { cache: "no-store" }));
      if (ticket === version.current) {
        setData(view);
        setFailure("");
      }
    } catch {
      if (ticket === version.current)
        setFailure("Koneksi terputus. Periksa sambungan untuk melihat status terbaru.");
    }
  }, []);
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) void refresh();
    };
    const first = requestAnimationFrame(visible);
    const interval = setInterval(visible, 10_000);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      cancelAnimationFrame(first);
      clearInterval(interval);
      clearTimeout(toastTimer.current);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [refresh]);
  useEffect(() => {
    if (!data?.user) return;
    const times = data.sessions
      .map((s) => {
        if (s.booking === "pending") return s.deadline;
        if (s.chat === "waiting_start") return s.scheduledAt;
        if (s.chat === "active" && s.activatedAt) return s.activatedAt + 12 * hour;
      })
      .filter((at): at is number => at !== undefined && at > data.now);
    if (!times.length) return;
    const timer = setTimeout(() => void refresh(), Math.min(...times) - data.now + 5);
    return () => clearTimeout(timer);
  }, [data, refresh]);
  const mutate = useCallback(
    async (op: Operation, file?: File, destination?: string) => {
      const headers: Record<string, string> = { "x-demo-user": data?.user?.id ?? "guest" };
      let body: BodyInit;
      if (file) {
        const form = new FormData();
        form.set("operation", JSON.stringify(op));
        form.set("file", file);
        body = form;
      } else {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(op);
      }
      const ticket = ++version.current;
      writes.current++;
      try {
        const response = await fetch("/api/mock", {
          method: "POST",
          headers,
          body,
          cache: "no-store",
        });
        const result = await unpack(response);
        if (op.type === "logout" || (op.type === "switchDemo" && destination)) {
          setTransitionMessage(op.type === "logout" ? "Keluar dari akun…" : "Membuka akun demo…");
          window.location.replace(
            op.type === "logout" ? "/login" : portalDestination(destination ?? "/"),
          );
          return;
        }
        if (ticket === version.current) {
          setData(result.view);
          setFailure("");
        }
        if (op.type === "login" || op.type === "register" || op.type === "switchDemo")
          setNotice("");
        return result.id;
      } finally {
        writes.current--;
        if (!writes.current) void refresh();
      }
    },
    [data?.user?.id, refresh],
  );
  if (transitionMessage)
    return (
      <main className="startup" role="status">
        {transitionMessage}
      </main>
    );
  if (!data)
    return (
      <main className="startup">
        <span className="brand-mark">
          <HeartPulse />
        </span>
        <h1>Praktik dr. Irfan</h1>
        {failure ? (
          <>
            <p role="alert">{failure}</p>
            <Button onClick={refresh}>
              <RotateCw /> Coba lagi
            </Button>
          </>
        ) : (
          <p role="status">
            <LoaderCircle className="spin" /> Memuat portal praktik…
          </p>
        )}
      </main>
    );
  return (
    <DemoContext.Provider
      value={{
        data,
        mutate,
        refresh,
        toast,
        switchDemo: (account, destination) =>
          mutate({ type: "switchDemo", account }, undefined, destination),
      }}
    >
      {failure && (
        <div className="connection" role="alert">
          {failure} <button onClick={refresh}>Coba lagi</button>
        </div>
      )}
      <DraftProvider key={data.user?.id ?? "guest"}>{children}</DraftProvider>
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </DemoContext.Provider>
  );
}
export interface Draft {
  text: string;
  file?: File;
  key?: string;
}
const DraftContext = createContext<{
  drafts: Record<string, Draft>;
  setDraft: (id: string, draft?: Draft) => void;
} | null>(null);
function DraftProvider({ children }: { children: ReactNode }) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const setDraft = (id: string, draft?: Draft) =>
    setDrafts((old) => {
      const updated = { ...old };
      if (draft) updated[id] = draft;
      else delete updated[id];
      return updated;
    });
  return <DraftContext.Provider value={{ drafts, setDraft }}>{children}</DraftContext.Provider>;
}
export const useDrafts = () => useContext(DraftContext)!;

export function useTask() {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  async function run(task: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await task();
    } catch (err) {
      setError(
        err instanceof RequestError
          ? err.message
          : "Gagal tersambung. Coba lagi dengan isian yang sama.",
      );
      if (err instanceof RequestError) setFields(err.fields);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, fields, run };
}
