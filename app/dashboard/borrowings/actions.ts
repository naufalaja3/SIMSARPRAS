
"use server";

import { redirect } from "next/navigation";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";

async function requireTeacherAccess() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    user.role !== "TEACHER" ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  return user;
}

export async function createBorrowing(formData: FormData) {
  const user = await requireTeacherAccess();

  const purpose = String(formData.get("purpose") ?? "").trim();
  const borrowDateValue = String(
    formData.get("borrowDate") ?? ""
  ).trim();
  const expectedReturnDateValue = String(
    formData.get("expectedReturnDate") ?? ""
  ).trim();
  const notes = String(formData.get("notes") ?? "").trim();

  const assetIds = [
    ...new Set(
      formData
        .getAll("assetIds")
        .map((value) => String(value).trim())
        .filter(Boolean)
    ),
  ];

  if (
    !purpose ||
    purpose.length > 5000 ||
    !borrowDateValue ||
    !expectedReturnDateValue ||
    assetIds.length === 0 ||
    assetIds.length > 50 ||
    notes.length > 5000
  ) {
    redirect("/dashboard/borrowings/create?error=invalid");
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    !datePattern.test(borrowDateValue) ||
    !datePattern.test(expectedReturnDateValue)
  ) {
    redirect("/dashboard/borrowings/create?error=date");
  }

  const borrowDate = new Date(
    `${borrowDateValue}T00:00:00.000Z`
  );

  const expectedReturnDate = new Date(
    `${expectedReturnDateValue}T00:00:00.000Z`
  );

  if (
    Number.isNaN(borrowDate.getTime()) ||
    Number.isNaN(expectedReturnDate.getTime()) ||
    borrowDate.toISOString().slice(0, 10) !== borrowDateValue ||
    expectedReturnDate.toISOString().slice(0, 10) !==
      expectedReturnDateValue ||
    expectedReturnDate <= borrowDate
  ) {
    redirect("/dashboard/borrowings/create?error=date");
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (borrowDate < today) {
    redirect("/dashboard/borrowings/create?error=date");
  }

  const borrowingCode = `PJM-${Date.now()}-${randomUUID()
    .slice(0, 6)
    .toUpperCase()}`;

  let borrowing;

  try {
    borrowing = await prisma.$transaction(
      async (tx) => {
        const assets = await tx.asset.findMany({
          where: {
            id: {
              in: assetIds,
            },
            status: "AVAILABLE",
          },
          select: {
            id: true,
            assetCode: true,
            name: true,
            condition: true,
          },
        });

        if (assets.length !== assetIds.length) {
          throw new Error("ASSET_NOT_AVAILABLE");
        }

        const existingBorrowingItems =
          await tx.borrowingItem.findMany({
            where: {
              assetId: {
                in: assetIds,
              },
              borrowing: {
                status: {
                  in: ["PENDING", "APPROVED", "BORROWED", "OVERDUE"],
                },
              },
            },
            select: {
              assetId: true,
            },
          });

        if (existingBorrowingItems.length > 0) {
          throw new Error("ASSET_ALREADY_REQUESTED");
        }

        const created = await tx.borrowing.create({
          data: {
            borrowerId: user.id,
            borrowingCode,
            purpose,
            borrowDate,
            expectedReturnDate,
            status: "PENDING",
            notes: notes || null,
            items: {
              create: assets.map((asset) => ({
                assetId: asset.id,
                conditionBefore: asset.condition,
              })),
            },
          },
          include: {
            items: {
              include: {
                asset: {
                  select: {
                    assetCode: true,
                    name: true,
                  },
                },
              },
            },
          },
        });

        return created;
      },
      {
        isolationLevel: "Serializable",
      }
    );
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "ASSET_NOT_AVAILABLE" ||
        error.message === "ASSET_ALREADY_REQUESTED"
      ) {
        redirect("/dashboard/borrowings/create?error=unavailable");
      }
    }

    console.error("Gagal membuat pengajuan peminjaman:", error);

    redirect("/dashboard/borrowings/create?error=failed");
  }

  // Audit log tidak boleh membuat pengajuan yang sudah tersimpan
  // dilaporkan gagal kepada pengguna.
  try {
    await createAuditLog({
      userId: user.id,
      action: "CREATE",
      entityType: "BORROWING",
      entityId: borrowing.id,
      newValues: {
        borrowingCode: borrowing.borrowingCode,
        purpose: borrowing.purpose,
        borrowDate: borrowing.borrowDate.toISOString(),
        expectedReturnDate:
          borrowing.expectedReturnDate.toISOString(),
        status: borrowing.status,
        notes: borrowing.notes,
        items: borrowing.items.map((item) => ({
          assetCode: item.asset.assetCode,
          assetName: item.asset.name,
          conditionBefore: item.conditionBefore,
        })),
      },
    });
  } catch (error) {
    console.error("Audit log pengajuan peminjaman gagal:", error);
  }

  redirect("/dashboard/borrowings/create?success=created");
}

async function requireBorrowingStaffAccess() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      id: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    !["ADMIN", "SARPRAS"].includes(user.role) ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  return user;
}

export async function approveBorrowing(formData: FormData) {
  const user = await requireBorrowingStaffAccess();

  const borrowingId = String(
    formData.get("borrowingId") ?? ""
  ).trim();

  if (!borrowingId) {
    redirect("/dashboard/borrowings?error=invalid");
  }

  const borrowing = await prisma.borrowing.findUnique({
    where: { id: borrowingId },
    select: {
      id: true,
      borrowingCode: true,
      status: true,
      borrowerId: true,
    },
  });

  if (!borrowing) {
    redirect("/dashboard/borrowings?error=notfound");
  }

  if (borrowing.status !== "PENDING") {
    redirect(`/dashboard/borrowings/${borrowingId}?error=already_processed`);
  }

  const approvedAt = new Date();

  const result = await prisma.borrowing.updateMany({
    where: {
      id: borrowingId,
      status: "PENDING",
    },
    data: {
      status: "APPROVED",
      approvedBy: user.id,
      approvedAt,
      rejectionReason: null,
    },
  });

  if (result.count !== 1) {
    redirect(`/dashboard/borrowings/${borrowingId}?error=already_processed`);
  }

  try {
    await createAuditLog({
      userId: user.id,
      action: "APPROVE",
      entityType: "BORROWING",
      entityId: borrowingId,
      oldValues: {
        status: "PENDING",
      },
      newValues: {
        status: "APPROVED",
        borrowingCode: borrowing.borrowingCode,
        approvedBy: user.id,
        approvedAt: approvedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Audit persetujuan peminjaman gagal:", error);
  }

  revalidatePath("/dashboard/borrowings");
  revalidatePath(`/dashboard/borrowings/${borrowingId}`);

  redirect(`/dashboard/borrowings/${borrowingId}?success=approved`);
}

export async function rejectBorrowing(formData: FormData) {
  const user = await requireBorrowingStaffAccess();

  const borrowingId = String(
    formData.get("borrowingId") ?? ""
  ).trim();

  const rejectionReason = String(
    formData.get("rejectionReason") ?? ""
  ).trim();

  if (!borrowingId) {
    redirect("/dashboard/borrowings?error=invalid");
  }

  if (!rejectionReason || rejectionReason.length > 2000) {
    redirect(`/dashboard/borrowings/${borrowingId}?error=reason`);
  }

  const borrowing = await prisma.borrowing.findUnique({
    where: { id: borrowingId },
    select: {
      id: true,
      borrowingCode: true,
      status: true,
    },
  });

  if (!borrowing) {
    redirect("/dashboard/borrowings?error=notfound");
  }

  if (borrowing.status !== "PENDING") {
    redirect(`/dashboard/borrowings/${borrowingId}?error=already_processed`);
  }

  const result = await prisma.borrowing.updateMany({
    where: {
      id: borrowingId,
      status: "PENDING",
    },
    data: {
      status: "REJECTED",
      approvedBy: user.id,
      approvedAt: null,
      rejectionReason,
    },
  });

  if (result.count !== 1) {
    redirect(`/dashboard/borrowings/${borrowingId}?error=already_processed`);
  }

  try {
    await createAuditLog({
      userId: user.id,
      action: "REJECT",
      entityType: "BORROWING",
      entityId: borrowingId,
      oldValues: {
        status: "PENDING",
      },
      newValues: {
        status: "REJECTED",
        borrowingCode: borrowing.borrowingCode,
        rejectionReason,
        processedBy: user.id,
      },
    });
  } catch (error) {
    console.error("Audit penolakan peminjaman gagal:", error);
  }

  revalidatePath("/dashboard/borrowings");
  revalidatePath(`/dashboard/borrowings/${borrowingId}`);

  redirect(`/dashboard/borrowings/${borrowingId}?success=rejected`);
}

