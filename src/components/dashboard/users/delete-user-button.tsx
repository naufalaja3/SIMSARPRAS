"use client";

import { useRef } from "react";
import { deleteUser } from "@/app/dashboard/users/actions";
import { useConfirmDialog } from "@/src/components/ui/dialog-provider";
import { Trash2 } from "lucide-react";

type DeleteUserButtonProps = {
  userId: string;
  userName: string;
};

export default function DeleteUserButton({
  userId,
  userName,
}: DeleteUserButtonProps) {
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
      title: "Hapus Pengguna?",
      description: `Apakah kamu yakin ingin menghapus pengguna "${userName}"?\n\nData pengguna tidak akan dihapus permanen.`,
      confirmText: "Ya, Hapus",
      variant: "danger",
    });

    if (confirmed) {
      skipConfirmation.current = true;
      form.requestSubmit();
    }
  }

  return (
    <form action={deleteUser} onSubmit={handleSubmit}>
      <input type="hidden" name="id" value={userId} />

      <button
        type="submit"
        title="Hapus pengguna"
        className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
      >
        <Trash2 size={14} />
        Hapus
      </button>
    </form>
  );
}