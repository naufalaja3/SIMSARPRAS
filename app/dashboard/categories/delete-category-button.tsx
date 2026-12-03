
"use client";

import { deleteCategory } from "./actions";
import { Trash2 } from "lucide-react";

type DeleteCategoryButtonProps = {
  categoryId: string;
  categoryName: string;
};

export default function DeleteCategoryButton({
  categoryId,
  categoryName,
}: DeleteCategoryButtonProps) {
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus kategori "${categoryName}"?`
    );

    if (!confirmed) {
      event.preventDefault();
    }
  }

  return (
    <form action={deleteCategory} onSubmit={handleSubmit}>
      <input type="hidden" name="id" value={categoryId} />

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
      >
        <Trash2 size={14} />
        Hapus
      </button>
    </form>
  );
}
