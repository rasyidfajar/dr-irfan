import { expect, test, type Page } from "@playwright/test";

async function enterDemo(page: Page, name: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Coba akun demo" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(name) })
    .click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
}
async function backToDesk(page: Page) {
  await page.getByRole("link", { name: "Kembali ke daftar konsultasi" }).click();
  await expect(page.getByLabel("Filter sesi")).toBeVisible();
  await page.getByRole("link", { name: "Praktik dr. Irfan, beranda" }).click();
  await expect(page.getByRole("heading", { name: /Dashboard/ })).toBeVisible();
}
async function switchFromSession(page: Page, name: string) {
  await page.getByRole("link", { name: "Kembali ke daftar konsultasi" }).click();
  await expect(page.getByLabel("Filter sesi")).toBeVisible();
  await page.getByRole("link", { name: /^Akun (Alya|Rina)/ }).click();
  await page.getByRole("button", { name: "Ganti akun demo" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(name) })
    .click();
  await expect(page).toHaveURL((url) => url.pathname === "/");
}

test("register admin, verifikasi satu mutasi, dan dokter membuka pasien yang sama pada lima lebar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterDemo(page, "Rina Dewi");
  const file = page.getByRole("region", { name: "Klaim berikutnya" });
  await expect(file).toContainText("Rp100.007");
  await expect(file).toContainText("Bima Pratama");
  const search = page.getByRole("searchbox", { name: "Cari booking" });
  await search.fill("007");
  const register = page.getByRole("region", { name: "Daftar booking" });
  await expect(register.getByRole("link")).toHaveCount(1);
  await page.getByLabel("Filter booking").selectOption("paid");
  await expect(page.getByText("Booking tidak ditemukan")).toBeVisible();
  await page.getByRole("button", { name: "Hapus filter" }).click();
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 810 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBeTruthy();
    const box = await file.getByRole("link", { name: "Periksa transfer" }).boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
    await expect(
      register.getByRole("link", { name: "Buka booking K-1044, Bima Pratama" }),
    ).toBeVisible();
  }
  await file.getByRole("link", { name: "Periksa transfer" }).click();
  await expect(page).toHaveURL(/\/konsultasi\/K-1044$/);
  await expect(page.getByText("SIM-K-1044", { exact: true })).toBeVisible();
  await expect(page.getByText("007", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Tandai lunas" }).click();
  await expect(page.locator(".booking-states")).toHaveText(/Lunas.*Terkonfirmasi.*Aktif/);
  await page.reload();
  await expect(page.locator(".receipt-facts")).toContainText("Rina Dewi");
  await expect(page.getByRole("log")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tambah RME" })).toHaveCount(0);
  await page.getByRole("button", { name: "Buka dashboard dokter" }).click();
  const handoff = page.getByRole("region", { name: "Sesi dari verifikasi" });
  await expect(handoff).toContainText("K-1044");
  await expect(handoff).toContainText("Bima Pratama");
  const summary = page.getByRole("navigation", { name: "Ringkasan sesi" });
  await expect(summary.getByRole("link", { name: /Sesi aktif/ })).toHaveText(/3$/);
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 810 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBeTruthy();
    expect(
      (await handoff.getByRole("link", { name: "Buka sesi" }).boundingBox())!.height,
    ).toBeGreaterThanOrEqual(44);
  }
  await handoff.getByRole("link", { name: "Buka sesi" }).click();
  await expect(page).toHaveURL(/\/konsultasi\/K-1044$/);
  await expect(page.getByRole("textbox", { name: "Pesan", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tambah RME" })).toBeVisible();
  const receipt = page.getByRole("button", { name: "Rincian booking" });
  await receipt.click();
  await expect(page.getByRole("dialog")).toContainText("SIM-K-1044");
  await page.keyboard.press("Escape");
  await expect(receipt).toBeFocused();
});

test("pesan baru turun saat dibaca dan sesi belum direspons turun sesudah balasan dokter", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterDemo(page, "dr. Irfan");
  const summary = page.getByRole("navigation", { name: "Ringkasan sesi" });
  const unread = summary.getByRole("link", { name: /Pesan baru/ });
  const unanswered = summary.getByRole("link", { name: /Sesi belum direspons/ });
  await expect(unread).toHaveText(/1$/);
  await expect(unanswered).toHaveText(/1$/);
  await unread.click();
  await expect(page.getByLabel("Filter sesi")).toHaveValue("unread");
  await page
    .locator(".session-list")
    .getByRole("link", { name: /Bima Pratama/ })
    .click();
  await expect(page.getByRole("log")).toContainText("saya sudah siap");
  await backToDesk(page);
  await expect(unread).toHaveText(/0$/);
  await expect(unanswered).toHaveText(/1$/);
  await unanswered.click();
  await expect(page.getByLabel("Filter sesi")).toHaveValue("unanswered");
  await page
    .locator(".session-list")
    .getByRole("link", { name: /Bima Pratama/ })
    .click();
  await page
    .getByRole("textbox", { name: "Pesan", exact: true })
    .fill("Balasan untuk sesi contoh Bima.");
  await page.getByRole("button", { name: "Kirim pesan" }).click();
  await expect(page.getByRole("log")).toContainText("Balasan untuk sesi contoh Bima.");
  await backToDesk(page);
  await expect(unanswered).toHaveText(/0$/);
  await unanswered.click();
  await expect(page.getByRole("heading", { name: "Tidak ada sesi" })).toBeVisible();
});

test("koreksi klaim terjadwal, konfirmasi ulang, dan jadwal dokter tetap terkunci sebelum jam mulai", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterDemo(page, "Alya Putri");
  await page.getByRole("link", { name: "Pilih jadwal", exact: true }).click();
  await page.locator(".day-grid button").nth(1).click();
  await page.locator(".time-slot:enabled").first().click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Lanjut ke pembayaran" }).click();
  await page.getByRole("button", { name: "Konfirmasi pembayaran", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menunggu verifikasi" })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await switchFromSession(page, "Rina Dewi");
  const booking = page.getByRole("link", { name: "Buka booking " + id + ", Alya Putri" });
  await booking.click();
  await page.getByText("Minta koreksi pembayaran", { exact: true }).click();
  await page.getByLabel("Alasan koreksi").fill("Periksa kembali referensi transfer contoh.");
  await page.getByRole("button", { name: "Kirim permintaan koreksi" }).click();
  await expect(page.getByRole("heading", { name: "Menunggu koreksi pasien" })).toBeVisible();
  await switchFromSession(page, "Alya Putri");
  await page.getByRole("link", { name: "Konsultasi", exact: true }).click();
  await page.locator(".session-list a[href='/konsultasi/" + id + "']").click();
  await expect(page.getByText("Periksa kembali referensi transfer contoh.")).toBeVisible();
  await page.getByRole("button", { name: "Konfirmasi pembayaran", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menunggu verifikasi" })).toBeVisible();
  await switchFromSession(page, "Rina Dewi");
  await booking.click();
  await page.getByRole("button", { name: "Tandai lunas" }).click();
  await expect(page.locator(".booking-states")).toHaveText(/Lunas.*Terkonfirmasi.*Terjadwal/);
  await page.getByText("Riwayat pemeriksaan", { exact: true }).click();
  await expect(page.locator(".review-history")).toContainText("Koreksi diminta");
  await page.getByRole("button", { name: "Buka dashboard dokter" }).click();
  await page
    .getByRole("region", { name: "Sesi dari verifikasi" })
    .getByRole("link", { name: "Lihat jadwal" })
    .click();
  await expect(page.getByRole("heading", { name: "Jadwal terkonfirmasi" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Pesan", exact: true })).toHaveCount(0);
});
