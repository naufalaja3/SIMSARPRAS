"use client";

import { useRef } from "react";
import { deleteCategory } from "./actions";
import { useConfirmDialog } from "@/src/components/ui/dialog-provider";
import { Trash2 } from "lucide-react";

type DeleteCategoryButtonProps = {
  categoryId: string;
  categoryName: string;
};

export default function DeleteCategoryButton({
  categoryId,
  categoryName,
}: DeleteCategoryButtonProps) {
  const { confirmDialog } = useConfirmDialog();
  const skipConfirmation = useRef(false);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    if (skipConfirmation.current) {
      skipConfirmation.current = false;
      return;
    }

    event.preventDefault();

    const form = event.currentTarget;

    const confirmed = await confirmDialog({
      title: "Hapus Kategori?",
      description: `Apakah kamu yakin ingin menghapus kategori "${categoryName}"?`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });

    if (confirmed) {
      skipConfirmation.current = true;
      form.requestSubmit();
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