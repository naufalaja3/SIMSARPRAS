
"use client";

import { deleteUser } from "@/app/dashboard/users/actions";
import { Trash2 } from "lucide-react";

type DeleteUserButtonProps = {
  userId: string;
  userName: string;
};

export default function DeleteUserButton({
  userId,
  userName,
}: DeleteUserButtonProps) {
  return (
    <form
      action={deleteUser}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          `Apakah kamu yakin ingin menghapus pengguna "${userName}"? Data pengguna tidak akan dihapus permanen.`
        );

        if (!confirmed) {
          event.preventDefault();
        }
      }}
    >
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
