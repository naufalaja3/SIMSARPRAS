
"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";

const MAX_SIZE = 2 * 1024 * 1024;

export default function AssetPhotoInput() {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function handleChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    setError("");

    if (!file) {
      setPreview(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      event.target.value = "";
      setPreview(null);
      setError("Format foto harus JPG, PNG, atau WEBP.");
      return;
    }

    if (file.size > MAX_SIZE) {
      event.target.value = "";
      setPreview(null);
      setError("Ukuran foto maksimal 2 MB.");
      return;
    }

    setPreview(URL.createObjectURL(file));
  }

  function removePhoto() {
    if (inputRef.current) {
      inputRef.current.value = "";
    }

    setPreview(null);
    setError("");
  }

  return (
    <div className="space-y-3">
      <label
        htmlFor="photo"
        className="block text-sm font-semibold text-gray-900"
      >
        Foto Barang
      </label>

      <input
        ref={inputRef}
        id="photo"
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
        className="block w-full rounded-lg border border-gray-300 bg-white text-sm text-gray-700 file:mr-4 file:border-0 file:bg-blue-50 file:px-4 file:py-2.5 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
      />

      <p className="text-xs text-gray-500">
        Format JPG, PNG, WEBP. Maksimal 2 MB.
      </p>

      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}

      {preview && (
        <div className="relative w-fit">
          <img
            src={preview}
            alt="Preview foto barang"
            className="h-48 w-64 rounded-lg border border-gray-200 bg-gray-50 object-contain"
          />

          <button
            type="button"
            onClick={removePhoto}
            className="absolute -right-2 -top-2 rounded-full bg-red-600 p-1.5 text-white hover:bg-red-700"
            aria-label="Hapus foto"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {!preview && !error && (
        <div className="flex h-32 w-64 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400">
          <div className="text-center">
            <ImagePlus className="mx-auto mb-2" size={28} />
            <span className="text-xs">Preview foto barang</span>
          </div>
        </div>
      )}
    </div>
  );
}
