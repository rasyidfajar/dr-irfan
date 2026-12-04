import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
  devIndicators: false,
  async headers() {
    return [
      {
        source:
          "/:path((?:konsultasi|pesanan|akun|rekam-medis|booking|praktik|pendapatan|login|daftar|lupa-password)(?:/.*)?)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
};
export default nextConfig;
