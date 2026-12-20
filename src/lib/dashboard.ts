
import { connection } from "next/server";

import { prisma } from "@/src/lib/prisma";
import {
  AssetCondition,
  AssetStatus,
  MaintenanceStatus,
  BorrowingStatus,
  RoomStatus,
  Prisma,
} from "@/src/generated/prisma/client";

import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

// ==========================================
// DASHBOARD STATISTICS
// ==========================================

export async function getDashboardStats() {
  await connection();

  // Validasi pengguna dan role dari database
  const user = await requireAssetUser();

  const managedUnit = getManagedUnit(user.role);
  const assetScope = getAssetScopeWhere(user.role);

  // Filter aset berdasarkan unit
  const activeAssetFilter: Prisma.AssetWhereInput = {
    ...assetScope,
    status: {
      not: AssetStatus.DISPOSED,
    },
  };

  // Filter gedung berdasarkan unit
  const buildingFilter: Prisma.BuildingWhereInput = managedUnit
    ? {
        rooms: {
          some: {
            managementUnit: managedUnit,
          },
        },
      }
    : {};

  // Filter ruangan berdasarkan unit
  const roomFilter: Prisma.RoomWhereInput = {
    status: RoomStatus.ACTIVE,
    ...(managedUnit
      ? {
          managementUnit: managedUnit,
        }
      : {}),
  };

  // Filter peminjaman berdasarkan aset dalam unit
  const borrowingFilter: Prisma.BorrowingWhereInput = {
    status: BorrowingStatus.BORROWED,
    ...(managedUnit
      ? {
          items: {
            some: {
              asset: {
                is: assetScope,
              },
            },
          },
        }
      : {}),
  };

  // Filter pemeliharaan berdasarkan aset dalam unit
  const maintenanceFilter: Prisma.MaintenanceReportWhereInput = {
    status: {
      in: [
        MaintenanceStatus.REPORTED,
        MaintenanceStatus.IN_PROGRESS,
      ],
    },
    ...(managedUnit
      ? {
          asset: {
            is: assetScope,
          },
        }
      : {}),
  };

  const [
    totalAssets,
    totalBuildings,
    totalRooms,
    activeBorrowings,
    activeMaintenance,
    goodAssets,
    minorDamageAssets,
    majorDamageAssets,
  ] = await Promise.all([
    prisma.asset.count({
      where: activeAssetFilter,
    }),

    prisma.building.count({
      where: buildingFilter,
    }),

    prisma.room.count({
      where: roomFilter,
    }),

    prisma.borrowing.count({
      where: borrowingFilter,
    }),

    prisma.maintenanceReport.count({
      where: maintenanceFilter,
    }),

    prisma.asset.count({
      where: {
        ...activeAssetFilter,
        condition: AssetCondition.GOOD,
      },
    }),

    prisma.asset.count({
      where: {
        ...activeAssetFilter,
        condition: AssetCondition.MINOR_DAMAGE,
      },
    }),

    prisma.asset.count({
      where: {
        ...activeAssetFilter,
        condition: AssetCondition.MAJOR_DAMAGE,
      },
    }),
  ]);

  return {
    totalAssets,
    totalBuildings,
    totalRooms,
    activeBorrowings,
    activeMaintenance,

    assetConditions: {
      good: goodAssets,
      minorDamage: minorDamageAssets,
      majorDamage: majorDamageAssets,
    },
  };
}

// ==========================================
// RECENT ACTIVITIES
// ==========================================

export async function getRecentActivities() {
  await connection();

  // Validasi pengguna dan role dari database
  const user = await requireAssetUser();

  const managedUnit = getManagedUnit(user.role);

  // WAKASEK dapat melihat seluruh aktivitas
  if (managedUnit === null) {
    return prisma.auditLog.findMany({
      take: 3,
      orderBy: {
        createdAt: "desc",
      },
      include: {
        user: {
          select: {
            name: true,
          },
        },
      },
    });
  }

  const assetScope = getAssetScopeWhere(user.role);

  // Ambil ID entitas yang termasuk dalam unit pengguna
  const [
    assets,
    borrowings,
    borrowingItems,
    maintenanceReports,
    maintenanceHistories,
  ] = await Promise.all([
    prisma.asset.findMany({
      where: assetScope,
      select: {
        id: true,
      },
    }),

    prisma.borrowing.findMany({
      where: {
        items: {
          some: {
            asset: {
              is: assetScope,
            },
          },
        },
      },
      select: {
        id: true,
      },
    }),

    prisma.borrowingItem.findMany({
      where: {
        asset: {
          is: assetScope,
        },
      },
      select: {
        id: true,
      },
    }),

    prisma.maintenanceReport.findMany({
      where: {
        asset: {
          is: assetScope,
        },
      },
      select: {
        id: true,
      },
    }),

    prisma.maintenanceHistory.findMany({
      where: {
        maintenanceReport: {
          is: {
            asset: {
              is: assetScope,
            },
          },
        },
      },
      select: {
        id: true,
      },
    }),
  ]);

  // Susun filter aktivitas berdasarkan ID entitas
  const auditConditions: Prisma.AuditLogWhereInput[] = [];

  if (assets.length > 0) {
    auditConditions.push({
      entityType: "ASSET",
      entityId: {
        in: assets.map((item) => item.id),
      },
    });
  }

  if (borrowings.length > 0) {
    auditConditions.push({
      entityType: "BORROWING",
      entityId: {
        in: borrowings.map((item) => item.id),
      },
    });
  }

  if (borrowingItems.length > 0) {
    auditConditions.push({
      entityType: "BORROWING_ITEM",
      entityId: {
        in: borrowingItems.map((item) => item.id),
      },
    });
  }

  if (maintenanceReports.length > 0) {
    auditConditions.push({
      entityType: "MAINTENANCE_REPORT",
      entityId: {
        in: maintenanceReports.map((item) => item.id),
      },
    });
  }

  if (maintenanceHistories.length > 0) {
    auditConditions.push({
      entityType: "MAINTENANCE_HISTORY",
      entityId: {
        in: maintenanceHistories.map((item) => item.id),
      },
    });
  }

  // Tidak ada aktivitas yang sesuai dengan unit
  if (auditConditions.length === 0) {
    return [];
  }

  // Filter dilakukan sebelum mengambil tiga aktivitas terbaru
  const activities = await prisma.auditLog.findMany({
    where: {
      OR: auditConditions,
    },
    take: 3,
    orderBy: {
      createdAt: "desc",
    },
    include: {
      user: {
        select: {
          name: true,
        },
      },
    },
  });

  return activities;
}
