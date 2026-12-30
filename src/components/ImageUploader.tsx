"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { imagesApi } from "@/lib/api";
import { isRenderableImageUrl } from "@/lib/format";
import type { ImageResponse } from "@/lib/types";
import { useToast } from "./ToastContext";

interface ImageUploaderProps {
  imageId: string | null;
  imageUrl: string | null;
  label?: string;
  onUploaded: (img: ImageResponse) => void;
  onCleared: () => void;
}

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];
const MAX_BYTES = 5 * 1024 * 1024;

export function ImageUploader({
  imageId,
  imageUrl,
  label = "Image (optional)",
  onUploaded,
  onCleared,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { error: toastError, success } = useToast();
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toastError("Unsupported image type. Use JPEG, PNG, WebP, or GIF.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      toastError("Image exceeds the 5 MB limit.");
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const uploaded = await imagesApi.upload(file);
      onUploaded(uploaded);
      success("Image uploaded.");
    } catch (err) {
      toastError(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-[#0b0f14]">
        {label}
      </label>

      {imageId ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-[#e2e6eb] bg-[#f7f8fa] p-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {isRenderableImageUrl(imageUrl) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl!}
                alt="Uploaded preview"
                className="h-12 w-12 shrink-0 rounded-md border border-[#e2e6eb] object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-[#e2e6eb] bg-white text-[#5a6573]">
                <ImagePlus className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-mono text-[11px] text-[#0b0f14]">
                {imageId}
              </p>
              <p className="truncate text-[11px] text-[#5a6573]">
                {isRenderableImageUrl(imageUrl)
                  ? "Uploaded to storage"
                  : "Stored locally (dev placeholder URL)"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCleared}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#e2e6eb] bg-white px-2.5 py-1.5 text-xs font-medium text-[#b42318] transition-colors hover:bg-[#fef3f2]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_TYPES.join(",")}
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#c8d0da] bg-[#f7f8fa] px-4 py-3 text-xs font-medium text-[#5a6573] transition-colors hover:border-[#1b4a80] hover:bg-[#eef4fb] hover:text-[#1b4a80] disabled:opacity-60"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4" />
                Upload JPEG, PNG, WebP, or GIF (max 5 MB)
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
