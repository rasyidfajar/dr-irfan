"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { ImagePlus, X } from "lucide-react";
import { maxFileSize, type Media } from "@/lib/practice";

export function fileError(file: File, imageOnly = false) {
  const types = ["image/jpeg", "image/png", "image/webp", ...(imageOnly ? [] : ["video/mp4"])];
  if (!types.includes(file.type))
    return (
      "Format tidak didukung. Pilih " +
      (imageOnly ? "JPG, PNG, atau WebP." : "JPG, PNG, WebP, atau MP4.")
    );
  if (!file.size || file.size > maxFileSize)
    return "Berkas harus berisi data dan berukuran maksimal 5.000.000 byte. Pilih berkas lain.";
  return "";
}
export function Preview({ file, remove }: { file: File; remove: () => void }) {
  const [unreadable, setUnreadable] = useState<File | null>(null);
  const attach = useCallback(
    (element: HTMLImageElement | HTMLVideoElement | null) => {
      if (!element) return;
      const url = URL.createObjectURL(file);
      element.src = url;
      return () => {
        element.removeAttribute("src");
        URL.revokeObjectURL(url);
      };
    },
    [file],
  );
  const preview = file.type.startsWith("image/") ? (
    // The preview is a local object URL that exists only while the file is selected.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attach}
      onError={() => setUnreadable(file)}
      alt="Pratinjau lampiran"
      width={90}
      height={65}
    />
  ) : (
    <video ref={attach} onError={() => setUnreadable(file)} controls preload="metadata" />
  );
  return (
    <div className="file-preview">
      {preview}
      <span>
        {file.name}
        {unreadable === file && (
          <small role="alert">
            Pratinjau gagal. Periksa format atau codec, lalu pilih berkas lain.
          </small>
        )}
      </span>
      <button type="button" className="icon-button" aria-label="Hapus lampiran" onClick={remove}>
        <X size={17} />
      </button>
    </div>
  );
}
export function PrivateMedia({ media }: { media: Media }) {
  const url = "/api/mock/media/" + media.id;
  return media.type.startsWith("image/") ? (
    <a href={url} target="_blank" rel="noreferrer" className="media-link">
      <Image unoptimized src={url} width={240} height={160} alt={media.name} />
    </a>
  ) : (
    <video controls preload="metadata" className="chat-video" src={url} aria-label={media.name} />
  );
}
export function ProofPicker({ choose }: { choose: (f: File) => void }) {
  return (
    <label className="upload-zone">
      <ImagePlus size={23} />
      <span>
        <strong>Unggah bukti transfer</strong>
        <small>Opsional · JPG, PNG, atau WebP hingga 5 MB</small>
      </span>
      <input
        type="file"
        aria-label="Unggah bukti transfer"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          if (e.target.files?.[0]) choose(e.target.files[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}
