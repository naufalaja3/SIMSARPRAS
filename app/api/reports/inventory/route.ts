
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

type ExportCondition =
  | "GOOD"
  | "MINOR_DAMAGE"
  | "MAJOR_DAMAGE";

type ExportStatus =
  | "AVAILABLE"
  | "BORROWED"
  | "MAINTENANCE"
  | "DISPOSED";

const conditions: ExportCondition[] = [
  "GOOD",
  "MINOR_DAMAGE",
  "MAJOR_DAMAGE",
];

const statuses: ExportStatus[] = [
  "AVAILABLE",
  "BORROWED",
  "MAINTENANCE",
  "DISPOSED",
];

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getConditionLabel(value: string) {
  const labels: Record<string, string> = {
    GOOD: "Baik",
    MINOR_DAMAGE: "Rusak Ringan",
    MAJOR_DAMAGE: "Rusak Berat",
  };

  return labels[value] ?? value;
}

function getStatusLabel(value: string) {
  const labels: Record<string, string> = {
    AVAILABLE: "Tersedia",
    BORROWED: "Dipinjam",
    MAINTENANCE: "Dalam Perbaikan",
    DISPOSED: "Dihapus",
  };

  return labels[value] ?? value;
}

function getTrackingLabel(value: string) {
  return value === "INDIVIDUAL"
    ? "Per Unit"
    : "Kuantitas";
}

type StockLocation = {
  id: string;
  availableQuantity: number;
  borrowedQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  disposedQuantity: number;
  room: {
    name: string;
    building: {
      name: string;
    };
  } | null;
};

type StockTotals = {
  quantity: number;
  available: number;
  borrowed: number;
  damaged: number;
  maintenance: number;
  disposed: number;
};

function calculateStock(locations: StockLocation[]): StockTotals {
  return locations.reduce(
    (totals, location) => {
      totals.available += location.availableQuantity;
      totals.borrowed += location.borrowedQuantity;
      totals.damaged += location.damagedQuantity;
      totals.maintenance += location.maintenanceQuantity;
      totals.disposed += location.disposedQuantity;

      totals.quantity +=
        location.availableQuantity +
        location.borrowedQuantity +
        location.damagedQuantity +
        location.maintenanceQuantity +
        location.disposedQuantity;

      return totals;
    },
    {
      quantity: 0,
      available: 0,
      borrowed: 0,
      damaged: 0,
      maintenance: 0,
      disposed: 0,
    },
  );
}

function getLocationLabels(locations: StockLocation[]) {
  return locations
    .filter((location) => {
      const quantity =
        location.availableQuantity +
        location.borrowedQuantity +
        location.damagedQuantity +
        location.maintenanceQuantity +
        location.disposedQuantity;

      return quantity > 0;
    })
    .map((location) => {
      const roomName = location.room?.name ?? "Belum ditempatkan";
      const buildingName =
        location.room?.building.name ?? "Lokasi belum ditentukan";

      const quantity =
        location.availableQuantity +
        location.borrowedQuantity +
        location.damagedQuantity +
        location.maintenanceQuantity +
        location.disposedQuantity;

      return `${buildingName} / ${roomName} (${quantity} unit)`;
    });
}

export async function GET(request: Request) {
  await connection();

  const user = await requireAssetUser();

  const { searchParams } = new URL(request.url);

  const format = searchParams.get("format") ?? "xlsx";
  const search = searchParams.get("search")?.trim() ?? "";
  const rawCondition = searchParams.get("condition") ?? "";
  const rawStatus = searchParams.get("status") ?? "";

  if (!["xlsx", "pdf"].includes(format)) {
    return Response.json(
      { message: "Format ekspor tidak valid." },
      { status: 400 },
    );
  }

  const condition = conditions.includes(
    rawCondition as ExportCondition,
  )
    ? (rawCondition as ExportCondition)
    : undefined;

  const status = statuses.includes(
    rawStatus as ExportStatus,
  )
    ? (rawStatus as ExportStatus)
    : undefined;

  const assetScope = getAssetScopeWhere(user.role);
  const managedUnit = getManagedUnit(user.role);

  // Kepala Lab dan Kepala TU hanya mengambil stok
  // dari ruangan unit pengelolaannya.
  //
  // WAKASEK mengambil semua lokasi, termasuk UNASSIGNED.
  const stockLocationWhere = managedUnit
    ? {
        room: {
          managementUnit: managedUnit,
        },
      }
    : {};

  const where = {
    ...assetScope,

    ...(condition ? { condition } : {}),
    ...(status ? { status } : {}),

    ...(search
      ? {
          OR: [
            {
              assetCode: {
                contains: search,
              },
            },
            {
              name: {
                contains: search,
              },
            },
            {
              brand: {
                contains: search,
              },
            },
            {
              model: {
                contains: search,
              },
            },
            {
              category: {
                name: {
                  contains: search,
                },
              },
            },
          ],
        }
      : {}),
  };

  // ==========================================
  // AMBIL ASET DAN STOK SESUAI AKSES
  // ==========================================

  const assets = await prisma.asset.findMany({
    where,

    include: {
      category: {
        select: {
          name: true,
        },
      },

      stockLocations: {
        where: stockLocationWhere,

        include: {
          room: {
            include: {
              building: {
                select: {
                  name: true,
                },
              },
            },
          },
        },

        orderBy: {
          locationKey: "asc",
        },
      },
    },

    orderBy: [
      {
        name: "asc",
      },
      {
        assetCode: "asc",
      },
    ],
  });

  // Seluruh angka stok di bawah ini dihitung dari
  // stockLocations yang sudah dibatasi berdasarkan unit.
  const exportRows = assets.map((asset) => {
    const locations = asset.stockLocations as StockLocation[];
    const stock = calculateStock(locations);

    return {
      asset,
      stock,
      locations: getLocationLabels(locations),
    };
  });

  const exportedAt = new Date();

  const filenameDate = exportedAt
    .toISOString()
    .slice(0, 10);

  // ==========================================
  // EKSPOR EXCEL
  // ==========================================

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "SIMSARPRAS";
    workbook.subject = "Laporan Inventaris";
    workbook.title = "Laporan Inventaris SIMSARPRAS";
    workbook.created = exportedAt;

    const worksheet = workbook.addWorksheet("Inventaris");

    worksheet.columns = [
      { header: "No", key: "no", width: 8 },
      { header: "Kode Aset", key: "code", width: 18 },
      { header: "Nama Aset", key: "name", width: 30 },
      { header: "Kategori", key: "category", width: 20 },
      { header: "Merek", key: "brand", width: 18 },
      { header: "Model", key: "model", width: 18 },
      { header: "Jenis Pencatatan", key: "tracking", width: 20 },
      { header: "Jumlah", key: "quantity", width: 12 },
      { header: "Tersedia", key: "available", width: 12 },
      { header: "Dipinjam", key: "borrowed", width: 12 },
      { header: "Rusak", key: "damaged", width: 12 },
      { header: "Perbaikan", key: "maintenance", width: 14 },
      { header: "Dihapus", key: "disposed", width: 12 },
      { header: "Kondisi", key: "condition", width: 18 },
      { header: "Status", key: "status", width: 20 },
      { header: "Gedung / Ruangan", key: "location", width: 45 },
    ];

    worksheet.mergeCells("A1:P1");

    worksheet.getCell("A1").value =
      "LAPORAN INVENTARIS SARANA DAN PRASARANA";

    worksheet.getCell("A1").font = {
      bold: true,
      size: 14,
    };

    worksheet.getCell("A1").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.mergeCells("A2:P2");

    worksheet.getCell("A2").value =
      `Tanggal ekspor: ${formatDate(exportedAt)}`;

    worksheet.getCell("A2").alignment = {
      horizontal: "center",
    };

    worksheet.addRow([]);

    const headerRow = worksheet.addRow(
      worksheet.columns.map((column) => column.header),
    );

    headerRow.eachCell((cell) => {
      cell.font = {
        bold: true,
        color: { argb: "FFFFFFFF" },
      };

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1D4ED8" },
      };

      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };

      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      };
    });

    exportRows.forEach((rowData, index) => {
      const { asset, stock, locations } = rowData;

      const row = worksheet.addRow({
        no: index + 1,
        code: asset.assetCode,
        name: asset.name,
        category: asset.category.name,
        brand: asset.brand ?? "-",
        model: asset.model ?? "-",
        tracking: getTrackingLabel(asset.trackingType),
        quantity: stock.quantity,
        available: stock.available,
        borrowed: stock.borrowed,
        damaged: stock.damaged,
        maintenance: stock.maintenance,
        disposed: stock.disposed,
        condition: getConditionLabel(asset.condition),
        status: getStatusLabel(asset.status),
        location: locations.length > 0
          ? locations.join("\n")
          : "-",
      });

      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin" },
          bottom: { style: "thin" },
          left: { style: "thin" },
          right: { style: "thin" },
        };

        cell.alignment = {
          vertical: "middle",
          wrapText: true,
        };
      });

      row.height = Math.max(
        24,
        Math.min(90, locations.length * 18),
      );
    });

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 4,
      },
    ];

    worksheet.autoFilter = {
      from: "A4",
      to: "P4",
    };

    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

        "Content-Disposition":
          `attachment; filename="laporan-inventaris-${filenameDate}.xlsx"`,
      },
    });
  }

  // ==========================================
  // EKSPOR PDF
  // ==========================================

  const pdfBuffer = await new Promise<Buffer>(
    (resolve, reject) => {
      const doc = new PDFDocument({
        size: "A4",
        layout: "landscape",
        margins: {
          top: 35,
          bottom: 35,
          left: 25,
          right: 25,
        },
        bufferPages: true,
      });

      const chunks: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });

      doc.on("end", () => {
        resolve(Buffer.concat(chunks));
      });

      doc.on("error", reject);

      doc
        .fontSize(15)
        .font("Helvetica-Bold")
        .text(
          "LAPORAN INVENTARIS SARANA DAN PRASARANA",
          { align: "center" },
        );

      doc.moveDown(0.4);

      doc
        .fontSize(9)
        .font("Helvetica")
        .text(
          `Tanggal ekspor: ${formatDate(exportedAt)}`,
          { align: "center" },
        );

      doc.moveDown(1);

      const columns = [
        { title: "No", width: 22 },
        { title: "Kode", width: 55 },
        { title: "Nama Aset", width: 85 },
        { title: "Kategori", width: 62 },
        { title: "Jumlah", width: 35 },
        { title: "Tersedia", width: 42 },
        { title: "Dipinjam", width: 42 },
        { title: "Rusak", width: 35 },
        { title: "Perbaikan", width: 42 },
        { title: "Dihapus", width: 35 },
        { title: "Kondisi", width: 55 },
        { title: "Status", width: 58 },
        { title: "Gedung / Ruangan", width: 95 },
      ];

      const tableWidth = columns.reduce(
        (total, column) => total + column.width,
        0,
      );

      const startX = (doc.page.width - tableWidth) / 2;

      const rowHeight = 34;
      const bottomLimit = 545;

      let y = doc.y;

      function drawTableHeader() {
        let x = startX;

        doc
          .rect(startX, y, tableWidth, rowHeight)
          .fill("#1D4ED8");

        columns.forEach((column) => {
          doc
            .fillColor("#FFFFFF")
            .font("Helvetica-Bold")
            .fontSize(6.5)
            .text(
              column.title,
              x + 2,
              y + 11,
              {
                width: column.width - 4,
                height: rowHeight - 4,
                align: "center",
              },
            );

          x += column.width;
        });

        y += rowHeight;
      }

      function drawTableRow(values: string[]) {
        if (y + rowHeight > bottomLimit) {
          doc.addPage({
            size: "A4",
            layout: "landscape",
            margins: {
              top: 35,
              bottom: 35,
              left: 25,
              right: 25,
            },
          });

          y = 35;
          drawTableHeader();
        }

        let x = startX;

        doc
          .rect(startX, y, tableWidth, rowHeight)
          .lineWidth(0.4)
          .strokeColor("#CBD5E1")
          .stroke();

        columns.forEach((column, index) => {
          doc
            .fillColor("#111827")
            .font("Helvetica")
            .fontSize(6)
            .text(
              values[index] ?? "-",
              x + 2,
              y + 6,
              {
                width: column.width - 4,
                height: rowHeight - 8,
                ellipsis: true,
                lineBreak: true,
              },
            );

          x += column.width;
        });

        y += rowHeight;
      }

      drawTableHeader();

      exportRows.forEach((rowData, index) => {
        const { asset, stock, locations } = rowData;

        const locationText = locations.length > 0
          ? locations.join("; ")
          : "-";

        drawTableRow([
          String(index + 1),
          asset.assetCode,
          asset.name,
          asset.category.name,
          String(stock.quantity),
          String(stock.available),
          String(stock.borrowed),
          String(stock.damaged),
          String(stock.maintenance),
          String(stock.disposed),
          getConditionLabel(asset.condition),
          getStatusLabel(asset.status),
          locationText,
        ]);
      });

      if (exportRows.length === 0) {
        doc
          .fillColor("#64748B")
          .font("Helvetica")
          .fontSize(10)
          .text(
            "Tidak ada data inventaris yang sesuai dengan filter.",
            startX,
            y + 10,
          );
      }

      const range = doc.bufferedPageRange();

      for (
        let page = range.start;
        page < range.start + range.count;
        page++
      ) {
        doc.switchToPage(page);

        doc
          .font("Helvetica")
          .fontSize(8)
          .fillColor("#64748B")
          .text(
            `SIMSARPRAS | Halaman ${page + 1} dari ${range.count}`,
            25,
            570,
            {
              width: 790,
              align: "right",
            },
          );
      }

      doc.end();
    },
  );

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",

      "Content-Disposition":
        `attachment; filename="laporan-inventaris-${filenameDate}.pdf"`,
    },
  });
}
