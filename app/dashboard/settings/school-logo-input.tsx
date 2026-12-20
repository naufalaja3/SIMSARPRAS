
"use client";

import { useEffect, useState } from "react";
import { Building2, ImagePlus } from "lucide-react";

type SchoolLogoInputProps = {
  currentLogoUrl: string | null;
};

export default function SchoolLogoInput({
  currentLogoUrl,
}: SchoolLogoInputProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!previewUrl) return;

    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) {
      setPreviewUrl(null);
      return;
    }

    setPreviewUrl(URL.createObjectURL(file));
  }

  const displayedLogo = previewUrl ?? currentLogoUrl;

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3">
        {displayedLogo ? (
          <img
            src={displayedLogo}
            alt="Preview logo sekolah"
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <Building2 size={32} />
            <span className="text-[10px] font-medium">
              Belum ada logo
            </span>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <div className="relative">
          <input
            id="logo"
            type="file"
            name="logo"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="block w-full cursor-pointer rounded-xl border border-slate-300 bg-white text-sm text-slate-600 file:mr-4 file:cursor-pointer file:border-0 file:bg-slate-100 file:px-4 file:py-3 file:text-sm file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
          />
        </div>

        <p className="text-xs leading-relaxed text-slate-400">
          Format JPG, PNG, atau WEBP. Ukuran maksimal 2 MB.
          Preview akan berubah ketika kamu memilih gambar baru.
        </p>

        {previewUrl && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-blue-600">
            <ImagePlus size={14} />
            Logo baru siap diunggah. Simpan untuk menerapkan perubahan.
          </p>
        )}
      </div>
    </div>
  );
}
