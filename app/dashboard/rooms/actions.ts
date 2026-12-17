
"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

type ManagementUnit = "UMUM" | "LABORATORIUM" | "TU";

const validManagementUnits: ManagementUnit[] = [
  "UMUM",
  "LABORATORIUM",
  "TU",
];

async function checkAccess() {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    user.role !== "WAKASEK_SARPRAS" ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  return session.user.id;
}

export async function createRoom(formData: FormData) {
  const userId = await checkAccess();

  const buildingId = String(formData.get("buildingId") || "");
  const responsibleUserId =
    String(formData.get("responsibleUserId") || "") || null;
  const managementUnit = String(
    formData.get("managementUnit") || "UMUM"
  );
  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "")
    .trim()
    .toUpperCase();
  const floor = Number(formData.get("floor"));
  const status = String(formData.get("status") || "ACTIVE");

  if (!buildingId || !name || !code) {
    redirect("/dashboard/rooms/create?error=required");
  }

  if (
    name.length > 150 ||
    code.length > 30 ||
    !Number.isInteger(floor) ||
    floor < 1 ||
    !validManagementUnits.includes(
      managementUnit as ManagementUnit
    )
  ) {
    redirect("/dashboard/rooms/create?error=invalid");
  }

  if (!["ACTIVE", "INACTIVE"].includes(status)) {
    redirect("/dashboard/rooms/create?error=invalid");
  }

  const building = await prisma.building.findUnique({
    where: { id: buildingId },
    select: { id: true },
  });

  if (!building) {
    redirect("/dashboard/rooms/create?error=building");
  }

  if (responsibleUserId) {
    const responsibleUser = await prisma.user.findFirst({
      where: {
        id: responsibleUserId,
        role: {
          in: [
            "WAKASEK_SARPRAS",
            "KEPALA_LAB",
            "KEPALA_TU",
          ],
        },
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!responsibleUser) {
      redirect("/dashboard/rooms/create?error=responsible");
    }
  }

  const duplicate = await prisma.room.findUnique({
    where: { code },
    select: { id: true },
  });

  if (duplicate) {
    redirect("/dashboard/rooms/create?error=duplicate");
  }

  try {
    const room = await prisma.room.create({
      data: {
        buildingId,
        responsibleUserId,
        managementUnit: managementUnit as ManagementUnit,
        name,
        code,
        floor,
        status: status as "ACTIVE" | "INACTIVE",
      },
    });

    await createAuditLog({
      userId,
      action: "CREATE",
      entityType: "ROOM",
      entityId: room.id,
      newValues: {
        buildingId,
        responsibleUserId,
        managementUnit,
        name,
        code,
        floor,
        status,
      },
    });
  } catch (error) {
    console.error("Create room error:", error);
    redirect("/dashboard/rooms/create?error=failed");
  }

  redirect("/dashboard/rooms?success=created");
}

export async function updateRoom(formData: FormData) {
  const userId = await checkAccess();

  const id = String(formData.get("id") || "");
  const buildingId = String(formData.get("buildingId") || "");
  const responsibleUserId =
    String(formData.get("responsibleUserId") || "") || null;
  const managementUnit = String(
    formData.get("managementUnit") || ""
  );
  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "")
    .trim()
    .toUpperCase();
  const floor = Number(formData.get("floor"));
  const status = String(formData.get("status") || "");

  if (!id || !buildingId || !name || !code) {
    redirect(`/dashboard/rooms/${id}/edit?error=required`);
  }

  if (
    name.length > 150 ||
    code.length > 30 ||
    !Number.isInteger(floor) ||
    floor < 1 ||
    !validManagementUnits.includes(
      managementUnit as ManagementUnit
    ) ||
    !["ACTIVE", "INACTIVE"].includes(status)
  ) {
    redirect(`/dashboard/rooms/${id}/edit?error=invalid`);
  }

  const existing = await prisma.room.findUnique({
    where: { id },
  });

  if (!existing) {
    redirect("/dashboard/rooms?error=notfound");
  }

  const building = await prisma.building.findUnique({
    where: { id: buildingId },
    select: { id: true },
  });

  if (!building) {
    redirect(`/dashboard/rooms/${id}/edit?error=building`);
  }

  if (responsibleUserId) {
    const responsibleUser = await prisma.user.findFirst({
      where: {
        id: responsibleUserId,
        role: {
          in: [
            "WAKASEK_SARPRAS",
            "KEPALA_LAB",
            "KEPALA_TU",
          ],
        },
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!responsibleUser) {
      redirect(`/dashboard/rooms/${id}/edit?error=responsible`);
    }
  }

  const duplicate = await prisma.room.findFirst({
    where: {
      code,
      NOT: { id },
    },
    select: { id: true },
  });

  if (duplicate) {
    redirect(`/dashboard/rooms/${id}/edit?error=duplicate`);
  }

  try {
    const updated = await prisma.room.update({
      where: { id },
      data: {
        buildingId,
        responsibleUserId,
        managementUnit: managementUnit as ManagementUnit,
        name,
        code,
        floor,
        status: status as "ACTIVE" | "INACTIVE",
      },
    });

    await createAuditLog({
      userId,
      action: "UPDATE",
      entityType: "ROOM",
      entityId: id,
      oldValues: {
        buildingId: existing.buildingId,
        responsibleUserId: existing.responsibleUserId,
        managementUnit: existing.managementUnit,
        name: existing.name,
        code: existing.code,
        floor: existing.floor,
        status: existing.status,
      },
      newValues: {
        buildingId: updated.buildingId,
        responsibleUserId: updated.responsibleUserId,
        managementUnit: updated.managementUnit,
        name: updated.name,
        code: updated.code,
        floor: updated.floor,
        status: updated.status,
      },
    });
  } catch (error) {
    console.error("Update room error:", error);
    redirect(`/dashboard/rooms/${id}/edit?error=failed`);
  }

  redirect("/dashboard/rooms?success=updated");
}

export async function deleteRoom(formData: FormData) {
  const userId = await checkAccess();

  const id = String(formData.get("id") || "");

  if (!id) {
    redirect("/dashboard/rooms?error=invalid");
  }

  const room = await prisma.room.findUnique({
    where: { id },
    include: {
      building: {
        select: { name: true },
      },
      _count: {
        select: {
          placements: true,
          sourceMutations: true,
          destinationMutations: true,
        },
      },
    },
  });

  if (!room) {
    redirect("/dashboard/rooms?error=notfound");
  }

  // Lindungi ruangan yang memiliki riwayat penempatan aset.
  if (
    room._count.placements > 0 ||
    room._count.sourceMutations > 0 ||
    room._count.destinationMutations > 0
  ) {
    redirect("/dashboard/rooms?error=hasrecords");
  }

  try {
    await prisma.room.delete({
      where: { id },
    });

    await createAuditLog({
      userId,
      action: "DELETE",
      entityType: "ROOM",
      entityId: id,
      oldValues: {
        name: room.name,
        code: room.code,
        building: room.building.name,
        managementUnit: room.managementUnit,
        floor: room.floor,
        status: room.status,
      },
    });
  } catch (error) {
    console.error("Delete room error:", error);
    redirect("/dashboard/rooms?error=deletefailed");
  }

  redirect("/dashboard/rooms?success=deleted");
}
