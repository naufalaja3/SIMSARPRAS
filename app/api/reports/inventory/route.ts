
import { readFile } from "node:fs/promises";
import path from "node:path";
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

type SchoolLogo = {
  buffer: Buffer;
  filePath: string;
  extension: "png" | "jpeg";
};

function calculateStock(
  locations: StockLocation[],
): StockTotals {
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

function getLocationLabels(
  locations: StockLocation[],
) {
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
      const roomName =
        location.room?.name ?? "Belum ditempatkan";

      const buildingName =
        location.room?.building.name ??
        "Lokasi belum ditentukan";

      const quantity =
        location.availableQuantity +
        location.borrowedQuantity +
        location.damagedQuantity +
        location.maintenanceQuantity +
        location.disposedQuantity;

      return `${buildingName} / ${roomName} (${quantity} unit)`;
    });
}

/**
 * Mengambil logo sekolah dari folder public/uploads/school.
 * PNG dan JPG/JPEG didukung oleh ExcelJS dan PDFKit.
 */
async function getSchoolLogo(
  logoUrl: string | null | undefined,
): Promise<SchoolLogo | null> {
  if (!logoUrl || !logoUrl.startsWith("/uploads/school/")) {
    return null;
  }

  const filename = path.basename(logoUrl);
  const extension = path.extname(filename).toLowerCase();

  if (![".png", ".jpg", ".jpeg"].includes(extension)) {
    return null;
  }

  try {
    const filePath = path.join(
      process.cwd(),
      "public",
      "uploads",
      "school",
      filename,
    );

    const buffer = await readFile(filePath);

    return {
      buffer,
      filePath,
      extension: extension === ".png" ? "png" : "jpeg",
    };
  } catch {
    return null;
  }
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
  // IDENTITAS SEKOLAH
  // ==========================================

  const schoolSetting = await prisma.schoolSetting.findFirst({
    select: {
      schoolName: true,
      npsn: true,
      academicYear: true,
      address: true,
      phone: true,
      email: true,
      logoUrl: true,
    },
  });

  const schoolName =
    schoolSetting?.schoolName?.trim() || "Nama Sekolah";

  const schoolNpsn = schoolSetting?.npsn?.trim() || "";
  const academicYear =
    schoolSetting?.academicYear?.trim() || "";

  const schoolAddress =
    schoolSetting?.address?.trim() || "";

  const schoolPhone =
    schoolSetting?.phone?.trim() || "";

  const schoolEmail =
    schoolSetting?.email?.trim() || "";

  const schoolLogo = await getSchoolLogo(
    schoolSetting?.logoUrl,
  );

  const schoolDetails = [
    schoolNpsn ? `NPSN: ${schoolNpsn}` : "",
    academicYear ? `Tahun Ajaran: ${academicYear}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const schoolContact = [
    schoolAddress,
    schoolPhone ? `Telp. ${schoolPhone}` : "",
    schoolEmail,
  ]
    .filter(Boolean)
    .join(" | ");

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

  // Semua angka stok dihitung dari stockLocations
  // yang sudah dibatasi berdasarkan unit pengelolaan.
  const exportRows = assets.map((asset) => {
    const locations =
      asset.stockLocations as StockLocation[];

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
      {
        header: "Jenis Pencatatan",
        key: "tracking",
        width: 20,
      },
      { header: "Jumlah", key: "quantity", width: 12 },
      { header: "Tersedia", key: "available", width: 12 },
      { header: "Dipinjam", key: "borrowed", width: 12 },
      { header: "Rusak", key: "damaged", width: 12 },
      {
        header: "Perbaikan",
        key: "maintenance",
        width: 14,
      },
      { header: "Dihapus", key: "disposed", width: 12 },
      { header: "Kondisi", key: "condition", width: 18 },
      { header: "Status", key: "status", width: 20 },
      {
        header: "Gedung / Ruangan",
        key: "location",
        width: 45,
      },
    ];

    // ==========================================
    // IDENTITAS SEKOLAH EXCEL
    // ==========================================

    worksheet.mergeCells("A1:B4");
    worksheet.mergeCells("C1:P1");
    worksheet.mergeCells("C2:P2");
    worksheet.mergeCells("C3:P3");
    worksheet.mergeCells("C4:P4");

    worksheet.getCell("C1").value = schoolName;
    worksheet.getCell("C1").font = {
      bold: true,
      size: 16,
      color: { argb: "FF111827" },
    };
    worksheet.getCell("C1").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getCell("C2").value = schoolDetails || " ";
    worksheet.getCell("C2").font = {
      size: 10,
      color: { argb: "FF475569" },
    };
    worksheet.getCell("C2").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getCell("C3").value = schoolContact || " ";
    worksheet.getCell("C3").font = {
      size: 9,
      color: { argb: "FF475569" },
    };
    worksheet.getCell("C3").alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };

    worksheet.getCell("C4").value =
      "LAPORAN INVENTARIS SARANA DAN PRASARANA";

    worksheet.getCell("C4").font = {
      bold: true,
      size: 12,
      color: { argb: "FF1D4ED8" },
    };

    worksheet.getCell("C4").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getRow(1).height = 28;
    worksheet.getRow(2).height = 20;
    worksheet.getRow(3).height = 25;
    worksheet.getRow(4).height = 25;
    worksheet.getRow(5).height = 12;

    // ExcelJS membaca file logo langsung dari disk.
    if (schoolLogo) {
      const imageId = workbook.addImage({
        filename: schoolLogo.filePath,
        extension: schoolLogo.extension,
      });

      worksheet.addImage(imageId, "A1:B4");
    }

    // ==========================================
    // HEADER TABEL
    // ==========================================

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

    headerRow.height = 32;

    // ==========================================
    // DATA INVENTARIS
    // ==========================================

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
        ySplit: 6,
      },
    ];

    worksheet.autoFilter = {
      from: "A6",
      to: "P6",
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

      // ==========================================
      // KONFIGURASI TABEL
      // ==========================================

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

      let y = 0;

      // ==========================================
      // HEADER IDENTITAS SEKOLAH PDF
      // ==========================================

      function drawDocumentHeader() {
        const headerTop = 25;

        // Logo sekolah
        const logoX = 35;
        const logoY = 27;
        const logoSize = 70;

        if (schoolLogo) {
          try {
            doc.image(
              schoolLogo.buffer,
              logoX,
              logoY,
              {
                fit: [logoSize, logoSize],
                align: "center",
                valign: "center",
              },
            );
          } catch {
            // Tetap lanjutkan ekspor tanpa logo.
          }
        }

        // Area identitas sekolah dibuat simetris
        // terhadap titik tengah halaman PDF.
        const textX = 105;
        const textWidth = doc.page.width - 210;

        // Nama sekolah
        doc
          .fillColor("#111827")
          .font("Helvetica-Bold")
          .fontSize(17)
          .text(
            schoolName,
            textX,
            headerTop + 7,
            {
              width: textWidth,
              align: "center",
              height: 23,
              ellipsis: true,
            },
          );

        // NPSN dan tahun ajaran
        if (schoolDetails) {
          doc
            .fillColor("#475569")
            .font("Helvetica")
            .fontSize(8.5)
            .text(
              schoolDetails,
              textX,
              headerTop + 34,
              {
                width: textWidth,
                align: "center",
                height: 13,
                ellipsis: true,
              },
            );
        }

        // Alamat dan kontak sekolah
        if (schoolContact) {
          doc
            .fillColor("#475569")
            .font("Helvetica")
            .fontSize(7.5)
            .text(
              schoolContact,
              textX,
              headerTop + 51,
              {
                width: textWidth,
                align: "center",
                height: 15,
                ellipsis: true,
              },
            );
        }

        // Garis pemisah kop sekolah
        doc
          .moveTo(30, headerTop + 82)
          .lineTo(doc.page.width - 30, headerTop + 82)
          .lineWidth(1)
          .strokeColor("#CBD5E1")
          .stroke();

        // Judul laporan
        doc
          .fillColor("#1D4ED8")
          .font("Helvetica-Bold")
          .fontSize(11.5)
          .text(
            "LAPORAN INVENTARIS SARANA DAN PRASARANA",
            30,
            headerTop + 92,
            {
              width: doc.page.width - 60,
              align: "center",
              height: 17,
            },
          );

        // Tanggal ekspor
        doc
          .fillColor("#64748B")
          .font("Helvetica")
          .fontSize(8)
          .text(
            `Tanggal ekspor: ${formatDate(exportedAt)}`,
            30,
            headerTop + 113,
            {
              width: doc.page.width - 60,
              align: "center",
              height: 12,
            },
          );

        return headerTop + 145;
      }

      // ==========================================
      // HEADER TABEL PDF
      // ==========================================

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

      // ==========================================
      // BARIS DATA PDF
      // ==========================================

      function drawTableRow(values: string[]) {
        // Pindah halaman jika ruang tabel tidak cukup.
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

          y = drawDocumentHeader();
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

      // ==========================================
      // CETAK DOKUMEN
      // ==========================================

      y = drawDocumentHeader();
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

      // Pesan jika tidak ada data.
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

      // ==========================================
      // FOOTER SETIAP HALAMAN
      // ==========================================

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
