
import { Prisma } from "@/src/generated/prisma/client";

export type StockBucket =
  | "availableQuantity"
  | "borrowedQuantity"
  | "damagedQuantity"
  | "maintenanceQuantity"
  | "disposedQuantity";

export type StockBuckets = Record<StockBucket, number>;

export type StockChanges = Partial<
  Record<StockBucket, number>
>;

export type AssetStockStatus =
  | "AVAILABLE"
  | "BORROWED"
  | "MAINTENANCE"
  | "DISPOSED";

type TransactionClient = Prisma.TransactionClient;

const BUCKET_FIELDS: StockBucket[] = [
  "availableQuantity",
  "borrowedQuantity",
  "damagedQuantity",
  "maintenanceQuantity",
  "disposedQuantity",
];

type StockLocationRecord = {
  id: string;
  assetId: string;
  roomId: string | null;
  locationKey: string;
  availableQuantity: number;
  borrowedQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  disposedQuantity: number;
};

function validateBuckets(buckets: StockBuckets) {
  const values = BUCKET_FIELDS.map(
    (field) => buckets[field]
  );

  if (
    values.some(
      (value) =>
        !Number.isSafeInteger(value) || value < 0
    )
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }
}

function calculateStatus(
  quantity: number,
  stock: StockBuckets
): AssetStockStatus {
  if (
    quantity > 0 &&
    stock.disposedQuantity >= quantity
  ) {
    return "DISPOSED";
  }

  if (stock.availableQuantity > 0) {
    return "AVAILABLE";
  }

  if (stock.borrowedQuantity > 0) {
    return "BORROWED";
  }

  if (
    stock.maintenanceQuantity > 0 ||
    stock.damagedQuantity > 0
  ) {
    return "MAINTENANCE";
  }

  return "AVAILABLE";
}

function calculateNextBuckets(
  current: StockBuckets,
  changes: StockChanges
): StockBuckets {
  const next = { ...current };

  for (const field of BUCKET_FIELDS) {
    const delta = changes[field] ?? 0;

    if (!Number.isSafeInteger(delta)) {
      throw new Error("STOCK_CHANGE_INVALID");
    }

    next[field] += delta;
  }

  validateBuckets(next);

  return next;
}

function getBucketTotal(stock: StockBuckets) {
  const total = BUCKET_FIELDS.reduce(
    (sum, field) => sum + stock[field],
    0
  );

  if (!Number.isSafeInteger(total)) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  return total;
}

function toStockBuckets(
  record: Pick<
    StockLocationRecord,
    | "availableQuantity"
    | "borrowedQuantity"
    | "damagedQuantity"
    | "maintenanceQuantity"
    | "disposedQuantity"
  >
): StockBuckets {
  return {
    availableQuantity: record.availableQuantity,
    borrowedQuantity: record.borrowedQuantity,
    damagedQuantity: record.damagedQuantity,
    maintenanceQuantity: record.maintenanceQuantity,
    disposedQuantity: record.disposedQuantity,
  };
}

/**
 * Memeriksa apakah total stok seluruh lokasi
 * sama dengan saldo agregat pada Asset.
 *
 * Pemeriksaan dilakukan sebelum perubahan stok.
 */
async function validateAssetLocationBalance(
  tx: TransactionClient,
  assetId: string,
  assetStock: StockBuckets
) {
  const locationTotals =
    await tx.assetStockLocation.aggregate({
      where: {
        assetId,
      },
      _sum: {
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    });

  const totalLocationStock: StockBuckets = {
    availableQuantity:
      locationTotals._sum.availableQuantity ?? 0,

    borrowedQuantity:
      locationTotals._sum.borrowedQuantity ?? 0,

    damagedQuantity:
      locationTotals._sum.damagedQuantity ?? 0,

    maintenanceQuantity:
      locationTotals._sum.maintenanceQuantity ?? 0,

    disposedQuantity:
      locationTotals._sum.disposedQuantity ?? 0,
  };

  validateBuckets(totalLocationStock);

  for (const field of BUCKET_FIELDS) {
    if (
      totalLocationStock[field] !== assetStock[field]
    ) {
      throw new Error("STOCK_LOCATION_BALANCE_INVALID");
    }
  }

  return totalLocationStock;
}

/**
 * Mengubah stok pada satu lokasi dan memperbarui
 * agregat stok Asset dalam transaksi yang sama.
 *
 * roomId null berarti lokasi UNASSIGNED.
 *
 * Contoh peminjaman:
 * availableQuantity: -3
 * borrowedQuantity: 3
 *
 * Contoh pengembalian:
 * borrowedQuantity: -3
 * availableQuantity: 3
 *
 * Contoh mutasi:
 * Lokasi asal:
 * availableQuantity: -3
 *
 * Lokasi tujuan:
 * availableQuantity: 3
 *
 * Kedua pemanggilan harus berada dalam transaksi
 * database yang sama.
 */
export async function applyAssetStockChange(
  tx: TransactionClient,
  input: {
    assetId: string;
    roomId: string | null;
    changes: StockChanges;
  }
) {
  const { assetId, roomId, changes } = input;

  if (!assetId) {
    throw new Error("ASSET_NOT_FOUND");
  }

  if (
    roomId !== null &&
    (typeof roomId !== "string" || !roomId.trim())
  ) {
    throw new Error("STOCK_LOCATION_INVALID");
  }

  const hasChanges = BUCKET_FIELDS.some(
    (field) => (changes[field] ?? 0) !== 0
  );

  if (!hasChanges) {
    throw new Error("STOCK_CHANGE_INVALID");
  }

  // Pastikan semua perubahan berupa bilangan bulat aman.
  for (const field of BUCKET_FIELDS) {
    const delta = changes[field] ?? 0;

    if (!Number.isSafeInteger(delta)) {
      throw new Error("STOCK_CHANGE_INVALID");
    }
  }

  const locationKey = roomId ?? "UNASSIGNED";

  // Ambil saldo agregat aset.
  const asset = await tx.asset.findUnique({
    where: {
      id: assetId,
    },
    select: {
      id: true,
      quantity: true,
      availableQuantity: true,
      borrowedQuantity: true,
      damagedQuantity: true,
      maintenanceQuantity: true,
      disposedQuantity: true,
    },
  });

  if (!asset) {
    throw new Error("ASSET_NOT_FOUND");
  }

  if (
    !Number.isSafeInteger(asset.quantity) ||
    asset.quantity < 1
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  const previousAsset: StockBuckets = {
    availableQuantity: asset.availableQuantity,
    borrowedQuantity: asset.borrowedQuantity,
    damagedQuantity: asset.damagedQuantity,
    maintenanceQuantity: asset.maintenanceQuantity,
    disposedQuantity: asset.disposedQuantity,
  };

  validateBuckets(previousAsset);

  // Validasi saldo agregat Asset.
  if (
    getBucketTotal(previousAsset) !== asset.quantity
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  // Validasi saldo seluruh lokasi sebelum perubahan.
  // Jika data belum dimigrasikan atau tidak konsisten,
  // transaksi dihentikan.
  await validateAssetLocationBalance(
    tx,
    assetId,
    previousAsset
  );

  // Cari lokasi yang akan diubah.
  let location =
    await tx.assetStockLocation.findUnique({
      where: {
        assetId_locationKey: {
          assetId,
          locationKey,
        },
      },
      select: {
        id: true,
        assetId: true,
        roomId: true,
        locationKey: true,
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    });

  // Lokasi tujuan baru boleh dibuat dengan saldo nol.
  // Pemeriksaan total saldo sebelumnya memastikan
  // pembuatan lokasi kosong tidak menyembunyikan
  // ketidaksesuaian saldo.
  if (!location) {
    location = await tx.assetStockLocation.create({
      data: {
        assetId,
        roomId,
        locationKey,
        availableQuantity: 0,
        borrowedQuantity: 0,
        damagedQuantity: 0,
        maintenanceQuantity: 0,
        disposedQuantity: 0,
      },
      select: {
        id: true,
        assetId: true,
        roomId: true,
        locationKey: true,
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    });
  }

  if (
    location.assetId !== assetId ||
    location.roomId !== roomId ||
    location.locationKey !== locationKey
  ) {
    throw new Error("STOCK_LOCATION_INVALID");
  }

  const previousLocation = toStockBuckets(location);

  validateBuckets(previousLocation);

  // Hitung saldo lokasi setelah perubahan.
  const nextLocation = calculateNextBuckets(
    previousLocation,
    changes
  );

  // Hitung saldo agregat setelah perubahan.
  const nextAsset = calculateNextBuckets(
    previousAsset,
    changes
  );

  // Total stok aset harus tetap sama.
  if (
    getBucketTotal(nextAsset) !== asset.quantity
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  // Perbarui saldo lokasi dengan optimistic check.
  const updatedLocation =
    await tx.assetStockLocation.updateMany({
      where: {
        id: location.id,
        assetId,
        roomId,
        locationKey,
        availableQuantity:
          previousLocation.availableQuantity,
        borrowedQuantity:
          previousLocation.borrowedQuantity,
        damagedQuantity:
          previousLocation.damagedQuantity,
        maintenanceQuantity:
          previousLocation.maintenanceQuantity,
        disposedQuantity:
          previousLocation.disposedQuantity,
      },
      data: nextLocation,
    });

  if (updatedLocation.count !== 1) {
    throw new Error("STOCK_LOCATION_UPDATE_FAILED");
  }

  // Perbarui agregat Asset dengan optimistic check.
  const updatedAsset = await tx.asset.updateMany({
    where: {
      id: asset.id,
      quantity: asset.quantity,
      availableQuantity:
        previousAsset.availableQuantity,
      borrowedQuantity:
        previousAsset.borrowedQuantity,
      damagedQuantity:
        previousAsset.damagedQuantity,
      maintenanceQuantity:
        previousAsset.maintenanceQuantity,
      disposedQuantity:
        previousAsset.disposedQuantity,
    },
    data: {
      ...nextAsset,
      status: calculateStatus(
        asset.quantity,
        nextAsset
      ),
    },
  });

  if (updatedAsset.count !== 1) {
    throw new Error("ASSET_STOCK_UPDATE_FAILED");
  }

  return {
    locationId: location.id,
    locationKey,
    roomId,
    previousLocation,
    nextLocation,
    previousAsset,
    nextAsset,
    status: calculateStatus(
      asset.quantity,
      nextAsset
    ),
  };
}

/**
 * Memindahkan stok antar lokasi tanpa mengubah
 * agregat stok pada Asset.
 *
 * Digunakan khusus untuk mutasi aset.
 */
export async function transferAssetStock(
  tx: TransactionClient,
  input: {
    assetId: string;
    fromRoomId: string | null;
    toRoomId: string;
    quantity: number;
  }
) {
  const { assetId, fromRoomId, toRoomId, quantity } = input;

  if (
    !assetId ||
    !toRoomId ||
    fromRoomId === toRoomId ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1
  ) {
    throw new Error("STOCK_CHANGE_INVALID");
  }

  const sourceKey = fromRoomId ?? "UNASSIGNED";
  const destinationKey = toRoomId;

  const asset = await tx.asset.findUnique({
    where: { id: assetId },
    select: {
      id: true,
      quantity: true,
      availableQuantity: true,
      borrowedQuantity: true,
      damagedQuantity: true,
      maintenanceQuantity: true,
      disposedQuantity: true,
    },
  });

  if (!asset) {
    throw new Error("ASSET_NOT_FOUND");
  }

  const assetStock: StockBuckets = {
    availableQuantity: asset.availableQuantity,
    borrowedQuantity: asset.borrowedQuantity,
    damagedQuantity: asset.damagedQuantity,
    maintenanceQuantity: asset.maintenanceQuantity,
    disposedQuantity: asset.disposedQuantity,
  };

  validateBuckets(assetStock);

  if (
    !Number.isSafeInteger(asset.quantity) ||
    asset.quantity < 1 ||
    getBucketTotal(assetStock) !== asset.quantity
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  // Pastikan saldo seluruh lokasi sesuai agregat aset.
  await validateAssetLocationBalance(
    tx,
    assetId,
    assetStock
  );

  const source = await tx.assetStockLocation.findUnique({
    where: {
      assetId_locationKey: {
        assetId,
        locationKey: sourceKey,
      },
    },
    select: {
      id: true,
      assetId: true,
      roomId: true,
      locationKey: true,
      availableQuantity: true,
      borrowedQuantity: true,
      damagedQuantity: true,
      maintenanceQuantity: true,
      disposedQuantity: true,
    },
  });

  if (
    !source ||
    source.roomId !== fromRoomId ||
    source.assetId !== assetId
  ) {
    throw new Error("SOURCE_LOCATION_INVALID");
  }

  if (source.availableQuantity < quantity) {
    throw new Error("STOCK_INSUFFICIENT");
  }

  let destination = await tx.assetStockLocation.findUnique({
    where: {
      assetId_locationKey: {
        assetId,
        locationKey: destinationKey,
      },
    },
    select: {
      id: true,
      assetId: true,
      roomId: true,
      locationKey: true,
      availableQuantity: true,
      borrowedQuantity: true,
      damagedQuantity: true,
      maintenanceQuantity: true,
      disposedQuantity: true,
    },
  });

  if (!destination) {
    destination = await tx.assetStockLocation.create({
      data: {
        assetId,
        roomId: toRoomId,
        locationKey: destinationKey,
        availableQuantity: 0,
        borrowedQuantity: 0,
        damagedQuantity: 0,
        maintenanceQuantity: 0,
        disposedQuantity: 0,
      },
      select: {
        id: true,
        assetId: true,
        roomId: true,
        locationKey: true,
        availableQuantity: true,
        borrowedQuantity: true,
        damagedQuantity: true,
        maintenanceQuantity: true,
        disposedQuantity: true,
      },
    });
  }

  if (
    destination.assetId !== assetId ||
    destination.roomId !== toRoomId ||
    destination.locationKey !== destinationKey
  ) {
    throw new Error("STOCK_LOCATION_INVALID");
  }

  const previousSource = toStockBuckets(source);
  const previousDestination = toStockBuckets(destination);

  validateBuckets(previousSource);
  validateBuckets(previousDestination);

  const nextSource = calculateNextBuckets(
    previousSource,
    {
      availableQuantity: -quantity,
    }
  );

  const nextDestination = calculateNextBuckets(
    previousDestination,
    {
      availableQuantity: quantity,
    }
  );

  // Total stok di kedua lokasi harus tetap sama.
  if (
    getBucketTotal(nextSource) +
      getBucketTotal(nextDestination) !==
    getBucketTotal(previousSource) +
      getBucketTotal(previousDestination)
  ) {
    throw new Error("STOCK_BALANCE_INVALID");
  }

  const updatedSource = await tx.assetStockLocation.updateMany({
    where: {
      id: source.id,
      assetId,
      roomId: fromRoomId,
      locationKey: sourceKey,
      availableQuantity: previousSource.availableQuantity,
      borrowedQuantity: previousSource.borrowedQuantity,
      damagedQuantity: previousSource.damagedQuantity,
      maintenanceQuantity: previousSource.maintenanceQuantity,
      disposedQuantity: previousSource.disposedQuantity,
    },
    data: nextSource,
  });

  if (updatedSource.count !== 1) {
    throw new Error("STOCK_LOCATION_UPDATE_FAILED");
  }

  const updatedDestination =
    await tx.assetStockLocation.updateMany({
      where: {
        id: destination.id,
        assetId,
        roomId: toRoomId,
        locationKey: destinationKey,
        availableQuantity: previousDestination.availableQuantity,
        borrowedQuantity: previousDestination.borrowedQuantity,
        damagedQuantity: previousDestination.damagedQuantity,
        maintenanceQuantity: previousDestination.maintenanceQuantity,
        disposedQuantity: previousDestination.disposedQuantity,
      },
      data: nextDestination,
    });

  if (updatedDestination.count !== 1) {
    throw new Error("STOCK_LOCATION_UPDATE_FAILED");
  }

  return {
    sourceLocationId: source.id,
    destinationLocationId: destination.id,
    previousSource,
    nextSource,
    previousDestination,
    nextDestination,
    assetStock,
  };
}

