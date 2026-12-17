
"use client";

import { deleteBuilding } from "./actions";
import { Trash2 } from "lucide-react";

type DeleteBuildingFormProps = {
  buildingId: string;
  buildingName: string;
};

export default function DeleteBuildingForm({
  buildingId,
  buildingName,
}: DeleteBuildingFormProps) {
  function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    const confirmed = window.confirm(
      `Apakah kamu yakin ingin menghapus gedung "${buildingName}"?\n\nTindakan ini tidak dapat dibatalkan.`
    );

    if (!confirmed) {
      event.preventDefault();
    }
  }

  return (
    <form
      action={deleteBuilding}
      onSubmit={handleSubmit}
    >
      <input
        type="hidden"
        name="id"
        value={buildingId}
      />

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
