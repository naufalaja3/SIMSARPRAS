
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  type AppUserRole,
} from "@/src/lib/asset-access";

// ==========================================
// KONFIGURASI
// ==========================================

const BORROWING_STATUSES = [
  "PENDING",
  "APPROVED",
  "BORROWED",
  "RETURNED",
  "REJECTED",
  "CANCELLED",
  "OVERDUE",
] as const;

type BorrowingStatus = (typeof BORROWING_STATUSES)[number];

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Menunggu Persetujuan",
    APPROVED: "Disetujui",
    BORROWED: "Sedang Dipinjam",
    RETURNED: "Dikembalikan",
    REJECTED: "Ditolak",
    CANCELLED: "Dibatalkan",
    OVERDUE: "Terlambat",
  };

  return labels[status] ?? status;
}

function formatDate(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function parseDate(value: string | null, endOfDay = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(
    `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`
  );

  if (Number.isNaN(date.getTime())) return undefined;

  if (date.toISOString().slice(0, 10) !== value) {
    return undefined;
  }

  return date;
}

// ==========================================
// PEMBATASAN AKSES PEMINJAMAN
// ==========================================

function getBorrowingScope(role: AppUserRole) {
  const assetScope = getAssetScopeWhere(role);

  if (Object.keys(assetScope).length === 0) {
    return {};
  }

  return {
    items: {
      some: {
        asset: {
          is: assetScope,
        },
      },
      every: {
        asset: {
          is: assetScope,
        },
      },
    },
  };
}

// ==========================================
// PDF HELPER
// ==========================================

type PdfColumn = {
  label: string;
  width: number;
  align?: "left" | "center";
};

async function generatePdf(rows: string[][]) {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margins: {
      top: 35,
      bottom: 35,
      left: 30,
      right: 30,
    },
    bufferPages: true,
  });

  const chunks: Buffer[] = [];

  const pdfBuffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const columns: PdfColumn[] = [
    { label: "No", width: 25, align: "center" },
    { label: "Kode", width: 75 },
    { label: "Peminjam", width: 100 },
    { label: "Instansi", width: 85 },
    { label: "Tanggal Pinjam", width: 75 },
    { label: "Batas Kembali", width: 75 },
    { label: "Barang", width: 150 },
    { label: "Jumlah", width: 45, align: "center" },
    { label: "Dikembalikan", width: 65, align: "center" },
    { label: "Status", width: 85 },
  ];

  const tableWidth = columns.reduce(
    (total, column) => total + column.width,
    0
  );

  const startX = (doc.page.width - tableWidth) / 2;
  const rowHeight = 38;

  function drawHeader(y: number) {
    let x = startX;

    doc.rect(startX, y, tableWidth, 28).fill("#1d4ed8");

    columns.forEach((column) => {
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(7)
        .text(column.label, x + 4, y + 9, {
          width: column.width - 8,
          align: column.align ?? "left",
          lineBreak: false,
        });

      x += column.width;
    });

    return y + 28;
  }

  // Judul laporan
  doc
    .fillColor("#111827")
    .font("Helvetica-Bold")
    .fontSize(16)
    .text("LAPORAN PEMINJAMAN DAN PENGEMBALIAN", {
      align: "center",
    });

  doc.moveDown(0.5);

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#475569")
    .text(`Tanggal ekspor: ${formatDate(new Date())}`, {
      align: "center",
    });

  doc.moveDown(1.5);

  let y = drawHeader(doc.y);

  rows.forEach((row, index) => {
    if (y + rowHeight > doc.page.height - 35) {
      doc.addPage();
      y = drawHeader(35);
    }

    if (index % 2 === 0) {
      doc
        .rect(startX, y, tableWidth, rowHeight)
        .fill("#f8fafc");
    }

    let x = startX;

    row.forEach((value, columnIndex) => {
      const column = columns[columnIndex];

      doc
        .fillColor("#1e293b")
        .font("Helvetica")
        .fontSize(7)
        .text(value || "-", x + 4, y + 8, {
          width: column.width - 8,
          height: rowHeight - 12,
          align: column.align ?? "left",
          ellipsis: true,
        });

      x += column.width;
    });

    doc
      .strokeColor("#e2e8f0")
      .lineWidth(0.4)
      .moveTo(startX, y + rowHeight)
      .lineTo(startX + tableWidth, y + rowHeight)
      .stroke();

    y += rowHeight;
  });

  // Nomor halaman
  const pageRange = doc.bufferedPageRange();

  for (
    let pageIndex = pageRange.start;
    pageIndex < pageRange.start + pageRange.count;
    pageIndex++
  ) {
    doc.switchToPage(pageIndex);

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748b")
      .text(
        `Halaman ${pageIndex + 1} dari ${pageRange.count}`,
        30,
        doc.page.height - 25,
        {
          width: doc.page.width - 60,
          align: "center",
        }
      );
  }

  doc.end();

  return pdfBuffer;
}

// ==========================================
// ROUTE HANDLER
// ==========================================

export async function GET(request: Request) {
  await connection();

  const user = await requireAssetUser();

  const { searchParams } = new URL(request.url);

  const format = searchParams.get("format");

  if (format !== "xlsx" && format !== "pdf") {
    return new Response("Format ekspor tidak valid.", {
      status: 400,
    });
  }

  const search = searchParams.get("search")?.trim() ?? "";
  const statusParam = searchParams.get("status");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const selectedStatus = BORROWING_STATUSES.includes(
    statusParam as BorrowingStatus
  )
    ? (statusParam as BorrowingStatus)
    : "";

  const startDate = parseDate(from);
  const endDate = parseDate(to, true);

  const assetScope = getAssetScopeWhere(user.role);
  const borrowingScope = getBorrowingScope(user.role);

  // ========================================
  // FILTER DATABASE
  // ========================================

  const where = {
    ...borrowingScope,

    ...(selectedStatus
      ? {
          status: selectedStatus,
        }
      : {}),

    ...(startDate || endDate
      ? {
          borrowDate: {
            ...(startDate ? { gte: startDate } : {}),
            ...(endDate ? { lte: endDate } : {}),
          },
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              borrowingCode: {
                contains: search,
              },
            },
            {
              borrowerName: {
                contains: search,
              },
            },
            {
              borrowerInstitution: {
                contains: search,
              },
            },
            {
              purpose: {
                contains: search,
              },
            },
          ],
        }
      : {}),
  };

  // ========================================
  // AMBIL SELURUH DATA SESUAI FILTER
  // ========================================

  const borrowings = await prisma.borrowing.findMany({
    where,

    include: {
      items: {
        where: {
          asset: {
            is: assetScope,
          },
        },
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

    orderBy: {
      borrowDate: "desc",
    },
  });

  // ========================================
  // FORMAT DATA
  // ========================================

  const rows = borrowings.map((borrowing, index) => {
    const totalQuantity = borrowing.items.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    const returnedQuantity = borrowing.items.reduce(
      (sum, item) => sum + item.returnedQuantity,
      0
    );

    const itemNames = borrowing.items
      .map(
        (item) =>
          `${item.asset.name} (${item.asset.assetCode})`
      )
      .join(", ");

    return [
      String(index + 1),
      borrowing.borrowingCode,
      borrowing.borrowerName,
      borrowing.borrowerInstitution || "Umum",
      formatDate(borrowing.borrowDate),
      formatDate(borrowing.expectedReturnDate),
      itemNames || "-",
      String(totalQuantity),
      String(returnedQuantity),
      getStatusLabel(borrowing.status),
    ];
  });

  // ========================================
  // EXPORT EXCEL
  // ========================================

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "SIMSARPRAS";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Laporan Peminjaman");

    worksheet.mergeCells("A1:J1");

    worksheet.getCell("A1").value =
      "LAPORAN PEMINJAMAN DAN PENGEMBALIAN";

    worksheet.getCell("A1").font = {
      bold: true,
      size: 16,
      color: { argb: "FF1E293B" },
    };

    worksheet.getCell("A1").alignment = {
      horizontal: "center",
    };

    worksheet.mergeCells("A2:J2");

    worksheet.getCell("A2").value =
      `Tanggal ekspor: ${formatDate(new Date())}`;

    worksheet.getCell("A2").alignment = {
      horizontal: "center",
    };

    worksheet.addRow([]);

    const header = [
      "No",
      "Kode Peminjaman",
      "Nama Peminjam",
      "Instansi",
      "Tanggal Pinjam",
      "Batas Kembali",
      "Barang",
      "Jumlah",
      "Dikembalikan",
      "Status",
    ];

    const headerRow = worksheet.addRow(header);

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
    });

    rows.forEach((row) => {
      worksheet.addRow(row);
    });

    worksheet.columns = [
      { width: 8 },
      { width: 22 },
      { width: 25 },
      { width: 22 },
      { width: 20 },
      { width: 20 },
      { width: 45 },
      { width: 12 },
      { width: 16 },
      { width: 25 },
    ];

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 4,
      },
    ];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 4) {
        row.eachCell((cell) => {
          cell.alignment = {
            vertical: "middle",
            wrapText: true,
          };

          cell.border = {
            bottom: {
              style: "thin",
              color: { argb: "FFE2E8F0" },
            },
          };
        });
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="laporan-peminjaman.xlsx"',
      },
    });
  }

  // ========================================
  // EXPORT PDF
  // ========================================

  const pdfRows = rows.length > 0
    ? rows
    : [["-", "-", "Tidak ada data", "-", "-", "-", "-", "-", "-", "-"]];

  const pdfBuffer = await generatePdf(pdfRows);

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        'attachment; filename="laporan-peminjaman.pdf"',
    },
  });
}
