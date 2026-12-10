
import { connection } from "next/server";

import { prisma } from "@/src/lib/prisma";
import {
  AssetCondition,
  AssetStatus,
  MaintenanceStatus,
  BorrowingStatus,
  RoomStatus,
} from "@/src/generated/prisma/client";

export async function getDashboardStats() {
  await connection();

  const activeAssetFilter = {
    status: {
      not: AssetStatus.DISPOSED,
    },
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

    prisma.building.count(),

    prisma.room.count({
      where: {
        status: RoomStatus.ACTIVE,
      },
    }),

    prisma.borrowing.count({
      where: {
        status: BorrowingStatus.BORROWED,
      },
    }),

    prisma.maintenanceReport.count({
      where: {
        status: {
          in: [
            MaintenanceStatus.REPORTED,
            MaintenanceStatus.IN_PROGRESS,
          ],
        },
      },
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
export async function getRecentActivities() {
  await connection();

  const activities = await prisma.auditLog.findMany({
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