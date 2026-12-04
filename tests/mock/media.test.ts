import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { maxFileSize } from "../../src/lib/practice";
import { validateFile } from "../../src/lib/mock/media";

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAADAAAAAkCAIAAABAJy5dAAAAQklEQVR4nO3OMQHAIADAMMC/iClBBYL27+nJjkRB5nP2+JN1O/AlVISKUBEqQkWoCBWhIlSEilARKkJFqAgVoSJUXrQ7AnoDGjolAAAAAElFTkSuQmCC",
  "base64",
);

test("gambar utuh tepat 5 MB diterima, berkas terlalu besar dan gambar rusak ditolak", async () => {
  const file = (size: number) =>
    new File([tinyPng, new Uint8Array(size - tinyPng.length)], "contoh.png", { type: "image/png" });
  await validateFile(file(maxFileSize), true);
  await assert.rejects(validateFile(file(maxFileSize + 1), false), /5 MB/);
  await assert.rejects(
    validateFile(new File([tinyPng.subarray(0, 30)], "rusak.png", { type: "image/png" }), false),
    /rusak/,
  );
  await assert.rejects(
    validateFile(new File([tinyPng], "palsu.jpg", { type: "image/jpeg" }), false),
    /rusak/,
  );
});

test("video MP4 hanya dapat menjadi media chat", async () => {
  const bytes = await readFile(new URL("../fixtures/klip.mp4", import.meta.url));
  const clip = new File([Uint8Array.from(bytes)], "klip.mp4", { type: "video/mp4" });
  await validateFile(clip, false);
  await assert.rejects(validateFile(clip, true), /gambar/);
  await assert.rejects(
    validateFile(new File([tinyPng], "palsu.mp4", { type: "video/mp4" }), false),
    /rusak/,
  );
});
