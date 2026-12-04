import { expect, test, type Page } from "@playwright/test";

async function enterPortal(page: Page, path = "/") {
  await page.goto(path);
  await page.getByLabel("Alamat email", { exact: true }).fill("alya@example.test");
  await page.getByLabel("Kata sandi", { exact: true }).fill("PraktikDemo123");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === path);
}

async function switchAccount(page: Page, name: string) {
  const back = page.getByRole("link", { name: "Kembali ke daftar konsultasi" });
  if (await back.isVisible()) await back.click();
  await page.getByRole("link", { name: /^Akun (Alya|Bima|dr\. Irfan|Rina)/ }).click();
  await page.getByRole("button", { name: "Ganti akun demo" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(name) })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy();
}
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAADAAAAAkCAIAAABAJy5dAAAAQklEQVR4nO3OMQHAIADAMMC/iClBBYL27+nJjkRB5nP2+JN1O/AlVISKUBEqQkWoCBWhIlSEilARKkJFqAgVoSJUXrQ7AnoDGjolAAAAAElFTkSuQmCC",
  "base64",
);

for (const width of [320, 390]) {
  test(
    "booking terjadwal dan klaim transfer di lebar " + width,
    async ({ page, context, browserName }) => {
      await page.setViewportSize({ width, height: 844 });
      await enterPortal(page);
      await page.getByRole("link", { name: "Pilih jadwal", exact: true }).click();
      await page.locator(".time-slot:enabled").first().click();
      await page.getByRole("checkbox").check();
      await noOverflow(page);
      await page.getByRole("button", { name: "Lanjut ke pembayaran" }).click();
      await expect(page).toHaveURL(/\/konsultasi\/K-\d+/);
      const total = await page.locator(".total-row strong").innerText();
      const deadline = await page.getByText(/^Batas bayar /).innerText();
      if (browserName === "chromium")
        await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: "Salin nominal" }).click();
      if (browserName === "chromium")
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
          total.replace(/\D/g, ""),
        );
      await page.reload();
      await expect(page.locator(".total-row strong")).toHaveText(total);
      await expect(page.getByText(/^Batas bayar /)).toHaveText(deadline);
      if (width === 320) {
        await page
          .getByLabel("Unggah bukti transfer", { exact: true })
          .setInputFiles({ name: "bukti.png", mimeType: "image/png", buffer: png });
        await expect(page.getByAltText("Pratinjau lampiran")).toBeVisible();
        await expect(page.getByRole("heading", { name: "Tagihan konsultasi" })).toBeVisible();
      }
      const submit = page.getByRole("button", { name: "Konfirmasi pembayaran", exact: true });
      const rect = await submit.boundingBox();
      expect(rect!.height).toBeGreaterThanOrEqual(44);
      await submit.click();
      await expect(page.getByRole("heading", { name: "Menunggu verifikasi" })).toBeVisible();
      await noOverflow(page);
      await expect(page.getByRole("textbox", { name: "Pesan", exact: true })).toHaveCount(0);
    },
  );
}

test("daftar, fokus, draf, dan lampiran mengikuti sesi di lima lebar", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await enterPortal(page);
  await page
    .getByRole("navigation", { name: "Navigasi pasien" })
    .getByRole("link", { name: "Konsultasi" })
    .click();
  await page.getByLabel("Filter sesi").selectOption("active");
  await page.locator(".session-list a[href='/konsultasi/K-1042']").click();
  const textbox = page.getByRole("textbox", { name: "Pesan", exact: true });
  await textbox.fill("Draf untuk sesi K-1042.");
  await page.getByLabel("Pilih lampiran chat").setInputFiles({
    name: "besar.png",
    mimeType: "image/png",
    buffer: Buffer.concat([png, Buffer.alloc(5_000_001 - png.length)]),
  });
  await expect(page.locator(".composer").getByRole("alert")).toContainText("5.000.000 byte");
  await page.getByLabel("Pilih lampiran chat").setInputFiles({
    name: "contoh.png",
    mimeType: "image/png",
    buffer: Buffer.concat([png, Buffer.alloc(5_000_000 - png.length)]),
  });
  for (const width of [390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 760 });
    await expect(textbox).toHaveValue("Draf untuk sesi K-1042.");
    await expect(page.getByAltText("Pratinjau lampiran")).toBeVisible();
    if (width < 1024) await expect(page.locator(".session-list")).toBeHidden();
    else await expect(page.getByLabel("Filter sesi")).toHaveValue("active");
    await noOverflow(page);
  }
  await page.getByLabel("Filter sesi").selectOption("all");
  const other = page.locator(".session-list a[href='/konsultasi/K-1043']");
  await other.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Jadwal terkonfirmasi" })).toBeVisible();
  await expect(textbox).toHaveCount(0);
  await page.locator(".session-list a[href='/konsultasi/K-1042']").click();
  await expect(textbox).toHaveValue("Draf untuk sesi K-1042.");
  await page.setViewportSize({ width: 390, height: 438 });
  await textbox.focus();
  const send = page.getByRole("button", { name: "Kirim pesan" });
  await expect(send).toBeInViewport();
  await send.click();
  await expect(
    page.getByRole("log").getByText("Draf untuk sesi K-1042.", { exact: true }),
  ).toHaveCount(1);
  await expect(page.getByRole("log").getByAltText("contoh.png")).toBeVisible();
  const attachment = page.getByRole("log").getByAltText("contoh.png");
  await expect
    .poll(() => attachment.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBe(48);
  const mediaUrl = await attachment.getAttribute("src");
  const media = await page.request.get(mediaUrl!);
  expect(media.headers()["cache-control"]).toContain("private, no-store");
  await expect(textbox).toHaveValue("");
  await page.getByRole("link", { name: "Kembali ke daftar konsultasi" }).click();
  await expect(page.getByLabel("Filter sesi")).toBeVisible();
  await expect(page.getByLabel("Filter sesi")).toHaveValue("all");
  await switchAccount(page, "Rina Dewi");
  expect((await page.request.get(mediaUrl!)).status()).toBe(404);
});

test("alur ponsel dari verifikasi, RME, dan resep sampai obat diterima", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enterPortal(page);
  await page.getByRole("link", { name: "Konsultasi langsung", exact: true }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Lanjut ke pembayaran" }).click();
  await page.getByRole("button", { name: "Konfirmasi pembayaran", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Menunggu verifikasi" })).toBeVisible();
  const sessionPath = new URL(page.url()).pathname;
  await switchAccount(page, "Rina Dewi");
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(page.getByRole("heading", { name: "Dashboard admin" })).toBeVisible();
  await noOverflow(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("link", { name: /Menunggu verifikasi/ })
    .first()
    .click();
  await page.locator(".session-list a[href='" + sessionPath + "']").click();
  await expect(
    page.getByText("SIM-" + sessionPath.split("/").at(-1), { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tandai lunas" }).click();
  await expect(page.getByRole("heading", { name: "Ringkasan booking" })).toBeVisible();
  await expect(
    page.locator(".booking-states").getByText("Terkonfirmasi", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Tambah RME" })).toHaveCount(0);
  await page.getByRole("button", { name: "Buka dashboard dokter" }).click();
  await page
    .getByRole("region", { name: "Sesi dari verifikasi" })
    .getByRole("link", { name: "Buka sesi" })
    .click();
  await expect(page).toHaveURL((url) => url.pathname === sessionPath);
  await page.getByRole("button", { name: "Tambah RME" }).click();
  await page.getByLabel("Keluhan utama").fill("Keluhan simulasi");
  await page.getByLabel("Diagnosis", { exact: true }).fill("Diagnosis simulasi");
  await page.getByLabel("Tindakan dan rencana").fill("Tindak lanjut simulasi");
  await page.getByRole("button", { name: "Finalkan RME" }).click();
  await page.getByRole("button", { name: "Buat resep" }).click();
  await page.getByLabel("Dosis dan aturan pakai").fill("Aturan simulasi");
  await page.getByRole("button", { name: "Tinjau resep" }).click();
  await expect(page.getByRole("dialog")).toContainText("Alya Putri");
  await expect(page.getByRole("dialog")).toContainText(sessionPath.split("/").at(-1)!);
  await page.getByRole("button", { name: "Tandatangani dan terbitkan" }).click();
  await expect(page.getByRole("heading", { name: "Resep elektronik" })).toBeVisible();
  await page.getByRole("button", { name: "Selesaikan sesi", exact: true }).click();
  await page.getByRole("button", { name: "Ya, selesaikan sesi" }).click();
  await expect(page.getByText("Riwayat percakapan hanya-baca")).toBeVisible();
  await switchAccount(page, "Alya Putri");
  await page.goto(sessionPath);
  await page.getByRole("button", { name: "Pesan melalui praktik" }).click();
  await page.getByLabel("Alamat pengiriman").fill("Jalan Contoh 17, Bandung");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Ajukan pesanan" }).click();
  await expect(page).toHaveURL(/\/pesanan\/OB-/);
  const orderPath = new URL(page.url()).pathname;
  await switchAccount(page, "Rina Dewi");
  await page.goto(orderPath);
  await page.getByLabel("Biaya obat (Rp)").fill("35000");
  await page.getByLabel("Ongkos kirim (Rp)").fill("10000");
  await page.getByRole("button", { name: "Kirim penawaran" }).click();
  await expect(page.locator(".page-head .status")).toHaveText("Menunggu persetujuan");
  await switchAccount(page, "Alya Putri");
  await page.goto(orderPath);
  await page.getByRole("button", { name: "Setujui rincian dan biaya" }).click();
  await expect(page.getByRole("heading", { name: "Tagihan obat dan ongkir" })).toBeVisible();
  await switchAccount(page, "Rina Dewi");
  await page.goto(orderPath);
  await page.getByLabel("Referensi mutasi obat").fill("DEMO-OBAT-01");
  await page.getByRole("button", { name: "Verifikasi pembayaran obat" }).click();
  await page.getByLabel("Nama kurir").fill("Kurir simulasi");
  await page.getByLabel("Resi atau referensi kurir").fill("DEMO-RESI");
  await page.getByRole("button", { name: "Tandai dikirim" }).click();
  await expect(page.locator(".page-head .status")).toHaveText("Dikirim");
  await switchAccount(page, "Alya Putri");
  await page
    .getByRole("navigation", { name: "Navigasi pasien" })
    .getByRole("link", { name: "Pesanan" })
    .click();
  await page.locator(".order-list a[href='" + orderPath + "']").click();
  await expect(page.getByText("Referensi pengiriman DEMO-RESI")).toBeVisible();
  await page.getByRole("button", { name: "Konfirmasi sudah diterima" }).click();
  await expect(page.locator(".page-head .status")).toHaveText("Diterima");
  await switchAccount(page, "Bima Pratama");
  await page.goto(orderPath);
  await expect(
    page.getByRole("heading", { name: "Pesanan tidak tersedia untuk akun ini" }),
  ).toBeVisible();
  await page.goto(sessionPath);
  await expect(page.getByRole("heading", { name: "Sesi tidak tersedia" })).toBeVisible();
});

test("tombol kembali mempertahankan posisi daftar dan dialog mengembalikan fokus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 680 });
  await enterPortal(page);
  await expect(page.getByRole("heading", { name: "Halo, Alya!" })).toBeVisible();
  const trigger = page.getByRole("button", { name: "Privasi layanan" });
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  // Give this isolated patient enough sessions to scroll the real list.
  for (let i = 0; i < 8; i++) {
    const result = await page.request.post("/api/mock", {
      headers: { "x-demo-user": "alya" },
      data: { type: "book", mode: "direct", key: "scroll-" + i, consent: true },
    });
    expect(result.ok()).toBe(true);
  }
  await page.goto("/konsultasi");
  const list = page.locator(".list-scroll");
  const last = list.locator("a").last();
  await last.scrollIntoViewIfNeeded();
  const position = await list.evaluate((el) => el.scrollTop);
  expect(position).toBeGreaterThan(0);
  await last.click();
  await expect(page.getByRole("link", { name: "Kembali ke daftar konsultasi" })).toBeVisible();
  await page.goBack();
  await expect(list).toBeVisible();
  expect(await list.evaluate((el) => el.scrollTop)).toBe(position);
});

test("retry video setelah respons pengiriman putus tidak menggandakan pesan", async ({ page }) => {
  await enterPortal(page, "/konsultasi/K-1042");
  const composer = page.locator(".composer");
  await composer.getByRole("textbox", { name: "Pesan" }).fill("Video simulasi");
  await composer.getByLabel("Pilih lampiran chat").setInputFiles("tests/fixtures/klip.mp4");
  let dropFirstResponse = true;
  await page.route("**/api/mock", async (route) => {
    if (
      dropFirstResponse &&
      route.request().headers()["content-type"]?.startsWith("multipart/form-data")
    ) {
      dropFirstResponse = false;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  await composer.getByRole("button", { name: "Kirim pesan" }).click();
  await expect(composer.getByRole("alert")).toBeVisible();
  await composer.getByRole("button", { name: "Kirim ulang pesan" }).click();
  await expect(composer.getByRole("textbox", { name: "Pesan" })).toHaveValue("");
  await expect(page.getByRole("log").getByText("Video simulasi", { exact: true })).toHaveCount(1);
  const video = page.getByRole("log").locator("video");
  await expect(video).toHaveCount(1);
  const media = await page.request.get((await video.getAttribute("src"))!);
  expect(media.headers()["content-type"]).toBe("video/mp4");
  expect(media.ok()).toBeTruthy();
});
