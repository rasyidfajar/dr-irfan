import "server-only";
import { maxFileSize } from "@/lib/practice";
import { DemoError } from "./store";

const images = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
export async function validateFile(file: File, imageOnly: boolean) {
  if (!file.size || file.size > maxFileSize)
    throw new DemoError("Pilih berkas hingga 5 MB (5.000.000 byte).", 422, "file");
  const format = images.get(file.type);
  const video = !imageOnly && file.type === "video/mp4";
  if (!format && !video)
    throw new DemoError(
      "Pilih " + (imageOnly ? "gambar JPG, PNG, atau WebP." : "JPG, PNG, WebP, atau MP4."),
      422,
      "file",
    );
  const contents = await file.arrayBuffer();
  try {
    if (format) {
      const { default: sharp } = await import("sharp");
      const image = sharp(Buffer.from(contents), { failOn: "error" });
      if ((await image.metadata()).format === format) {
        await image.resize(1, 1).raw().toBuffer();
        return;
      }
    } else if (Buffer.from(contents).subarray(4, 8).toString("ascii") === "ftyp") {
      const { createFile, MP4BoxBuffer } = await import("mp4box");
      const mp4 = createFile(false);
      mp4.appendBuffer(MP4BoxBuffer.fromArrayBuffer(contents, 0), true);
      mp4.flush();
      if (mp4.ftyp && mp4.mdats.length && mp4.getInfo().videoTracks.some((t) => t.nb_samples > 0))
        return;
    }
  } catch {
    // Decoders reject truncated files and malformed containers.
  }
  throw new DemoError("Isi berkas tidak sesuai format atau rusak. Pilih berkas lain.", 422, "file");
}
