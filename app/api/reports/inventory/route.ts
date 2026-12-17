
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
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

  const where = {
    ...getAssetScopeWhere(user.role),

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

  const assets = await prisma.asset.findMany({
    where,

    include: {
      category: true,

      placements: {
        where: {
          endDate: null,
        },

        include: {
          room: {
            include: {
              building: true,
            },
          },
        },

        orderBy: {
          startDate: "desc",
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

    const worksheet = workbook.addWorksheet(
      "Inventaris",
    );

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
      { header: "Gedung", key: "building", width: 24 },
      { header: "Ruangan", key: "room", width: 24 },
    ];

    worksheet.mergeCells("A1:Q1");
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

    worksheet.mergeCells("A2:Q2");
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

    assets.forEach((asset, index) => {
      const placement = asset.placements[0];

      const row = worksheet.addRow({
        no: index + 1,
        code: asset.assetCode,
        name: asset.name,
        category: asset.category.name,
        brand: asset.brand ?? "-",
        model: asset.model ?? "-",
        tracking: getTrackingLabel(asset.trackingType),
        quantity: asset.quantity,
        available: asset.availableQuantity,
        borrowed: asset.borrowedQuantity,
        damaged: asset.damagedQuantity,
        maintenance: asset.maintenanceQuantity,
        disposed: asset.disposedQuantity,
        condition: getConditionLabel(asset.condition),
        status: getStatusLabel(asset.status),
        building: placement?.room.building.name ?? "-",
        room: placement?.room.name ?? "-",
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
    });

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 4,
      },
    ];

    worksheet.autoFilter = {
      from: "A4",
      to: "Q4",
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

      doc.fontSize(15)
        .font("Helvetica-Bold")
        .text(
          "LAPORAN INVENTARIS SARANA DAN PRASARANA",
          { align: "center" },
        );

      doc.moveDown(0.4);

      doc.fontSize(9)
        .font("Helvetica")
        .text(
          `Tanggal ekspor: ${formatDate(exportedAt)}`,
          { align: "center" },
        );

      doc.moveDown(1);

      const columns = [
        { title: "No", width: 25 },
        { title: "Kode Aset", width: 65 },
        { title: "Nama Aset", width: 105 },
        { title: "Kategori", width: 75 },
        { title: "Jumlah", width: 38 },
        { title: "Tersedia", width: 42 },
        { title: "Dipinjam", width: 42 },
        { title: "Kondisi", width: 65 },
        { title: "Status", width: 72 },
        { title: "Gedung / Ruangan", width: 110 },
      ];

      const tableWidth = columns.reduce(
        (total, column) => total + column.width,
        0,
        );

        // Menghitung posisi agar tabel berada di tengah halaman
        const startX = (doc.page.width - tableWidth) / 2;

        const rowHeight = 30;
        let y = doc.y;

      function drawTableHeader() {
        let x = startX;

        doc.rect(
          startX,
          y,
          tableWidth,
          rowHeight,
        ).fill("#1D4ED8");

        columns.forEach((column) => {
          doc
            .fillColor("#FFFFFF")
            .font("Helvetica-Bold")
            .fontSize(7)
            .text(
              column.title,
              x + 3,
              y + 10,
              {
                width: column.width - 6,
                height: rowHeight - 6,
                align: "left",
              },
            );

          x += column.width;
        });

        y += rowHeight;
      }

      function drawTableRow(values: string[]) {
        if (y + rowHeight > 550) {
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
            .fontSize(7)
            .text(
              values[index] ?? "-",
              x + 3,
              y + 7,
              {
                width: column.width - 6,
                height: rowHeight - 8,
                ellipsis: true,
              },
            );

          x += column.width;
        });

        y += rowHeight;
      }

      drawTableHeader();

      assets.forEach((asset, index) => {
        const placement = asset.placements[0];

        const location = placement
          ? `${placement.room.building.name} / ${placement.room.name}`
          : "-";

        drawTableRow([
          String(index + 1),
          asset.assetCode,
          asset.name,
          asset.category.name,
          String(asset.quantity),
          String(asset.availableQuantity),
          String(asset.borrowedQuantity),
          getConditionLabel(asset.condition),
          getStatusLabel(asset.status),
          location,
        ]);
      });

      if (assets.length === 0) {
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
