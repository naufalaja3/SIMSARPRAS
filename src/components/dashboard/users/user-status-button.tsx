
"use client";

import { updateUserStatus } from "@/app/dashboard/users/actions";
import { Power } from "lucide-react";

type UserStatusButtonProps = {
  userId: string;
  isActive: boolean;
  isCurrentUser: boolean;
};

export default function UserStatusButton({
  userId,
  isActive,
  isCurrentUser,
}: UserStatusButtonProps) {
  const actionLabel = isActive ? "Nonaktifkan" : "Aktifkan";

  return (
    <form
      action={updateUserStatus}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          `Apakah kamu yakin ingin ${actionLabel.toLowerCase()} akun ini?`
        );

        if (!confirmed) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={userId} />
      <input
        type="hidden"
        name="isActive"
        value={String(!isActive)}
      />

      <button
        type="submit"
        disabled={isCurrentUser && isActive}
        title={
          isCurrentUser && isActive
            ? "Kamu tidak dapat menonaktifkan akun sendiri"
            : actionLabel
        }
        className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
          isActive
            ? "border border-red-200 text-red-600 hover:bg-red-50"
            : "border border-green-200 text-green-600 hover:bg-green-50"
        }`}
      >
        <Power size={14} />
        {isActive ? "Nonaktifkan" : "Aktifkan"}
      </button>
    </form>
  );
}
