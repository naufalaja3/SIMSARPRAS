"use client";

import { useRef } from "react";
import { deleteBuilding } from "./actions";
import { useConfirmDialog } from "@/src/components/ui/dialog-provider";
import { Trash2 } from "lucide-react";

type DeleteBuildingFormProps = {
  buildingId: string;
  buildingName: string;
};

export default function DeleteBuildingForm({
  buildingId,
  buildingName,
}: DeleteBuildingFormProps) {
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
      title: "Hapus Gedung?",
      description: `Apakah kamu yakin ingin menghapus gedung "${buildingName}"?\n\nTindakan ini tidak dapat dibatalkan.`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });

    if (confirmed) {
      skipConfirmation.current = true;
      form.requestSubmit();
    }
  }

  return (
    <form action={deleteBuilding} onSubmit={handleSubmit}>
      <input type="hidden" name="id" value={buildingId} />

      <button
        type="submit"
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
      >
        <Trash2 size={14} />
        Hapus
      </button>
    </form>
  );
}