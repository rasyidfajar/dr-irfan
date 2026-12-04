import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string, password: string) {
  await page.getByLabel("Alamat email", { exact: true }).fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

test("masuk melalui domain HTTPS yang diteruskan proxy ke port internal", async ({ request }) => {
  const host = "praktik.example.test";
  const headers = { host, "x-forwarded-proto": "https" };
  const guest = await request.get("/api/mock", { headers });
  expect(guest.status()).toBe(200);
  const cookie = guest.headers()["set-cookie"];
  expect(cookie).toMatch(/;\s*Secure\b/i);

  const session = await request.post("/api/mock", {
    headers: {
      ...headers,
      origin: `https://${host}`,
      cookie: cookie.split(";")[0],
      "x-demo-user": "guest",
    },
    data: { type: "switchDemo", account: "admin" },
  });
  expect(session.status()).toBe(200);
  expect(await session.json()).toMatchObject({ view: { user: { role: "admin" } } });
});

test("pendaftaran dari kunjungan pertama, persetujuan, ubah kontak, dan masuk kembali", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Daftar akun" }).click();
  await page.getByRole("button", { name: "Buat akun", exact: true }).click();
  const name = page.getByLabel("Nama lengkap", { exact: true });
  await expect(name).toBeFocused();
  await expect(name).toHaveAccessibleDescription("Masukkan nama lengkap.");
  await name.fill("Dina Contoh");
  const email = page.getByLabel("Alamat email", { exact: true });
  await email.fill("ALYA@example.test");
  await page.getByLabel("Nomor kontak").fill("0812 0000 1234");
  const password = "ContohRahasia123";
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(password);
  await page.getByLabel("Ulangi kata sandi", { exact: true }).fill(password);
  const privacy = page.getByRole("button", { name: "Baca kebijakan privasi" });
  await privacy.click();
  await expect(page.getByRole("dialog")).toContainText("versi 1.0");
  await page.keyboard.press("Escape");
  await expect(privacy).toBeFocused();
  await page.getByRole("checkbox", { name: /kebijakan privasi/ }).check();
  await page.getByRole("button", { name: "Buat akun", exact: true }).click();
  const terms = page.getByRole("checkbox", { name: /ketentuan telekonsultasi/ });
  await expect(terms).toBeFocused();
  await expect(terms).toHaveAccessibleDescription("Persetujuan telekonsultasi diperlukan.");
  await expect(name).toHaveValue("Dina Contoh");
  await terms.check();
  await page.getByRole("button", { name: "Buat akun", exact: true }).click();
  await expect(email).toHaveAccessibleDescription("Alamat email ini sudah digunakan.");
  await email.fill("dina@example.test");
  await page.getByRole("button", { name: "Buat akun", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Halo, Dina!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Belum ada konsultasi" })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Akun Dina Contoh" }).click();
  await expect(page.getByText("Privasi layanan · v1.0")).toBeVisible();
  await expect(page.getByText("Telekonsultasi · v1.0")).toBeVisible();
  await page.getByLabel("Alamat email").fill("pasien.dina@example.test");
  await page.getByRole("button", { name: "Simpan profil" }).click();
  await expect(page.getByRole("status")).toHaveText("Profil berhasil diperbarui.");
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await login(page, "dina@example.test", password);
  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Alamat email atau kata sandi salah.",
  );
  await login(page, "PASIEN.DINA@example.test", password);
  await expect(page.getByRole("heading", { name: "Halo, Dina!" })).toBeVisible();
  await page.goto("/konsultasi/K-1042");
  await expect(page.getByRole("heading", { name: "Sesi tidak tersedia" })).toBeVisible();
});

test("tautan sesi bertahan selama pemulihan, kata sandi lama dan tautan bekas ditolak", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const path = "/konsultasi/K-1042";
  await page.goto(path);
  await expect(page).toHaveURL(
    (url) => url.pathname === "/login" && url.searchParams.get("next") === path,
  );
  await expect(page.getByRole("log")).toHaveCount(0);
  const response = await page.request.get("/api/mock");
  expect(response.headers()["cache-control"]).toContain("private, no-store");
  expect((await response.json()).view).toMatchObject({
    user: null,
    sessions: [],
    orders: [],
    notices: [],
  });
  await page.getByRole("link", { name: "Daftar akun" }).click();
  await expect(page).toHaveURL(
    (url) => url.pathname === "/daftar" && url.searchParams.get("next") === path,
  );
  await page.getByRole("link", { name: "Masuk", exact: true }).click();
  await page.getByRole("link", { name: "Lupa kata sandi?" }).click();
  await expect(page.getByRole("heading", { name: "Lupa kata sandi?" })).toBeVisible();
  await page.getByLabel("Alamat email").fill("alya@example.test");
  await page.getByRole("button", { name: "Kirim tautan pemulihan" }).click();
  await expect(page.getByRole("heading", { name: "Periksa email simulasi" })).toBeVisible();
  await page.getByRole("link", { name: "Buka tautan pemulihan" }).click();
  await expect(page.getByRole("heading", { name: "Buat kata sandi baru" })).toBeVisible();
  const link = page.url();
  await page.reload();
  const newPassword = "AlyaBaruDemo123";
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(newPassword);
  await page.getByLabel("Ulangi kata sandi", { exact: true }).fill("berbeda");
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page.getByLabel("Ulangi kata sandi", { exact: true })).toHaveAccessibleDescription(
    "Kedua kata sandi harus sama.",
  );
  await page.getByLabel("Ulangi kata sandi", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page.getByRole("status")).toContainText("Kata sandi berhasil diperbarui");
  await login(page, "alya@example.test", "PraktikDemo123");
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "Alamat email atau kata sandi salah.",
  );
  await login(page, "alya@example.test", newPassword);
  await expect(page).toHaveURL((url) => url.pathname === path);
  await expect(page.getByRole("textbox", { name: "Pesan", exact: true })).toBeVisible();
  await page.goto("/akun");
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(link);
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(newPassword);
  await page.getByLabel("Ulangi kata sandi", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Simpan kata sandi" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText(
    "sudah digunakan atau kedaluwarsa",
  );
  await page.getByRole("link", { name: "Minta tautan baru" }).click();
  await expect(page.getByRole("button", { name: "Kirim tautan pemulihan" })).toBeVisible();
});

test("tiga halaman akun, informasi praktik, dan kontrol sentuh pada lima lebar", async ({
  page,
}) => {
  for (const [path, submit] of [
    ["/login", "Masuk"],
    ["/daftar", "Buat akun"],
    ["/lupa-password", "Kirim tautan pemulihan"],
  ]) {
    await page.goto(path);
    const action = page.getByRole("button", { name: submit, exact: true });
    await expect(action).toBeVisible();
    await expect(page.getByText("Jl. Melati No. 12, Bandung")).toBeVisible();
    await expect(page.getByText("Senin–Sabtu, 08.00–17.00 WIB")).toBeVisible();
    await expect(page.getByText("Rp100.000")).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true);
      const button = await action.boundingBox();
      expect(button!.height).toBeGreaterThanOrEqual(44);
      expect(button!.width).toBeGreaterThanOrEqual(44);
      const form = (await page.locator(".access-form-column").boundingBox())!;
      const info = (await page.locator("#informasi-praktik").boundingBox())!;
      if (width < 1024) expect(info.y).toBeGreaterThanOrEqual(form.y + form.height);
      else expect(info.x).toBeGreaterThanOrEqual(form.x + form.width);
    }
  }
  await page.goto("/login");
  await page.getByRole("button", { name: "Coba akun demo" }).click();
  await page.getByRole("button", { name: /Alya Putri Pasien/ }).click();
  await expect(page.getByRole("heading", { name: "Halo, Alya!" })).toBeVisible();
});
