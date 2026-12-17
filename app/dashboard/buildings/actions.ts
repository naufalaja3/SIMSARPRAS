
"use server";

import { connection } from "next/server";
import { redirect } from "next/navigation";

import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { createAuditLog } from "@/src/lib/audit-log";

async function checkAccess() {
  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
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

  return user.id;
}

export async function createBuilding(formData: FormData) {
  const userId = await checkAccess();

  const name = String(formData.get("name") || "").trim();

  const code = String(formData.get("code") || "")
    .trim()
    .toUpperCase();

  const description =
    String(formData.get("description") || "").trim() || null;

  if (!name || !code) {
    redirect("/dashboard/buildings/create?error=required");
  }

  if (name.length > 150 || code.length > 30) {
    redirect("/dashboard/buildings/create?error=length");
  }

  const existingBuilding = await prisma.building.findUnique({
    where: { code },
    select: { id: true },
  });

  if (existingBuilding) {
    redirect("/dashboard/buildings/create?error=duplicate");
  }

  try {
    const building = await prisma.building.create({
      data: {
        name,
        code,
        description,
      },
    });

    await createAuditLog({
      userId,
      action: "CREATE",
      entityType: "BUILDING",
      entityId: building.id,
      newValues: {
        name: building.name,
        code: building.code,
        description: building.description,
      },
    });
  } catch (error) {
    console.error("Create building error:", error);

    redirect("/dashboard/buildings/create?error=failed");
  }

  redirect("/dashboard/buildings?success=created");
}

export async function updateBuilding(formData: FormData) {
  const userId = await checkAccess();

  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();

  const code = String(formData.get("code") || "")
    .trim()
    .toUpperCase();

  const description =
    String(formData.get("description") || "").trim() || null;

  if (!id || !name || !code) {
    redirect(`/dashboard/buildings/${id}/edit?error=required`);
  }

  if (name.length > 150 || code.length > 30) {
    redirect(`/dashboard/buildings/${id}/edit?error=length`);
  }

  const existing = await prisma.building.findUnique({
    where: { id },
  });

  if (!existing) {
    redirect("/dashboard/buildings");
  }

  const duplicate = await prisma.building.findFirst({
    where: {
      code,
      NOT: { id },
    },
    select: { id: true },
  });

  if (duplicate) {
    redirect(`/dashboard/buildings/${id}/edit?error=duplicate`);
  }

  try {
    const updated = await prisma.building.update({
      where: { id },
      data: {
        name,
        code,
        description,
      },
    });

    await createAuditLog({
      userId,
      action: "UPDATE",
      entityType: "BUILDING",
      entityId: id,
      oldValues: {
        name: existing.name,
        code: existing.code,
        description: existing.description,
      },
      newValues: {
        name: updated.name,
        code: updated.code,
        description: updated.description,
      },
    });
  } catch (error) {
    console.error("Update building error:", error);

    redirect(`/dashboard/buildings/${id}/edit?error=failed`);
  }

  redirect("/dashboard/buildings?success=updated");
}

export async function deleteBuilding(formData: FormData) {
  const userId = await checkAccess();

  const id = String(formData.get("id") || "");

  if (!id) {
    redirect("/dashboard/buildings?error=invalid");
  }

  const building = await prisma.building.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          rooms: true,
        },
      },
    },
  });

  if (!building) {
    redirect("/dashboard/buildings?error=notfound");
  }

  if (building._count.rooms > 0) {
    redirect("/dashboard/buildings?error=hasrooms");
  }

  try {
    await prisma.building.delete({
      where: { id },
    });

    await createAuditLog({
      userId,
      action: "DELETE",
      entityType: "BUILDING",
      entityId: id,
      oldValues: {
        name: building.name,
        code: building.code,
        description: building.description,
      },
    });
  } catch (error) {
    console.error("Delete building error:", error);

    redirect("/dashboard/buildings?error=deletefailed");
  }

  redirect("/dashboard/buildings?success=deleted");
}
