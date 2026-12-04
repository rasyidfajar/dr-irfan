export type AccountPath = "/login" | "/daftar" | "/lupa-password";

export function isAccountPath(path: string): path is AccountPath {
  return path === "/login" || path === "/daftar" || path === "/lupa-password";
}

export function portalDestination(next: string | null) {
  if (!next) return "/";
  const portalPath =
    /^\/(?:booking|akun|praktik|pendapatan|rekam-medis|(?:konsultasi|pesanan)(?:\/[\w-]+)?)?$/;
  return portalPath.test(next.split(/[?#]/, 1)[0]) ? next : "/";
}

export function accountHref(path: AccountPath, next: string, extra?: Record<string, string>) {
  const destination = portalDestination(next);
  const query = new URLSearchParams(extra);
  if (destination !== "/") query.set("next", destination);
  return query.size ? path + "?" + query.toString() : path;
}
