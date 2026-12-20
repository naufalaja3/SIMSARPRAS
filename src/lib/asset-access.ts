
import { redirect } from "next/navigation";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";

export type AppUserRole =
  | "WAKASEK_SARPRAS"
  | "KEPALA_LAB"
  | "KEPALA_TU";

export type AssetManagementUnit =
  | "UMUM"
  | "LABORATORIUM"
  | "TU";

// ==========================================
// AUTHENTICATED ASSET USER
// ==========================================

export async function requireAssetUser() {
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
      name: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !user ||
    !user.isActive ||
    user.deletedAt !== null
  ) {
    redirect("/login?error=account_disabled");
  }

  const validRoles: AppUserRole[] = [
    "WAKASEK_SARPRAS",
    "KEPALA_LAB",
    "KEPALA_TU",
  ];

  if (!validRoles.includes(user.role as AppUserRole)) {
    redirect("/login?error=invalid_role");
  }

  return {
    ...user,
    role: user.role as AppUserRole,
  };
}

// ==========================================
// MANAGEMENT UNIT
// ==========================================

export function getManagedUnit(
  role: AppUserRole
): AssetManagementUnit | null {
  switch (role) {
    case "WAKASEK_SARPRAS":
      return null;

    case "KEPALA_LAB":
      return "LABORATORIUM";

    case "KEPALA_TU":
      return "TU";
  }
}

// ==========================================
// ASSET ACCESS SCOPE
// ==========================================

/**
 * Membatasi akses aset berdasarkan lokasi stok aktif.
 *
 * WAKASEK_SARPRAS:
 * - Dapat mengakses semua aset.
 *
 * KEPALA_LAB:
 * - Hanya aset yang memiliki stok di ruang LABORATORIUM.
 *
 * KEPALA_TU:
 * - Hanya aset yang memiliki stok di ruang TU.
 *
 * Stok UNASSIGNED tidak dapat diakses oleh
 * KEPALA_LAB maupun KEPALA_TU.
 */
export function getAssetScopeWhere(role: AppUserRole) {
  const managedUnit = getManagedUnit(role);

  if (managedUnit === null) {
    return {};
  }

  return {
    stockLocations: {
      some: {
        room: {
          managementUnit: managedUnit,
        },
      },
    },
  };
}

// ==========================================
// CHECK ASSET OWNERSHIP
// ==========================================

export async function requireAssetOwnership(
  assetId: string,
  role: AppUserRole
) {
  const asset = await prisma.asset.findFirst({
    where: {
      id: assetId,
      ...getAssetScopeWhere(role),
    },
    select: {
      id: true,
      assetCode: true,
      name: true,
      status: true,
      trackingType: true,
    },
  });

  if (!asset) {
    redirect("/dashboard/assets?error=notfound");
  }

  return asset;
}

// ==========================================
// CHECK ROOM ACCESS
// ==========================================

export async function requireAssetRoomAccess(
  roomId: string,
  buildingId: string,
  role: AppUserRole
) {
  const managedUnit = getManagedUnit(role);

  const room = await prisma.room.findFirst({
    where: {
      id: roomId,
      buildingId,
      status: "ACTIVE",
      ...(managedUnit
        ? {
            managementUnit: managedUnit,
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      code: true,
      buildingId: true,
      managementUnit: true,
    },
  });

  if (!room) {
    return null;
  }

  return room;
}
