"use client";

import { useRef } from "react";
import { updateUserStatus } from "@/app/dashboard/users/actions";
import { useConfirmDialog } from "@/src/components/ui/dialog-provider";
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
  const { confirmDialog } = useConfirmDialog();
  const skipConfirmation = useRef(false);

  const actionLabel = isActive ? "Nonaktifkan" : "Aktifkan";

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
      title: `${actionLabel} Pengguna?`,
      description: `Apakah kamu yakin ingin ${actionLabel.toLowerCase()} akun ini?`,
      confirmText: `Ya, ${actionLabel}`,
      variant: isActive ? "danger" : "success",
    });

    if (confirmed) {
      skipConfirmation.current = true;
      form.requestSubmit();
    }
  }

  return (
    <form action={updateUserStatus} onSubmit={handleSubmit}>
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