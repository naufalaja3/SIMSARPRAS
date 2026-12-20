
import { readFile } from "node:fs/promises";
import path from "node:path";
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
// IDENTITAS SEKOLAH
// ==========================================

type SchoolLogo = {
  buffer: Buffer;
  filePath: string;
  extension: "png" | "jpeg";
};

type SchoolIdentity = {
  name: string;
  details: string;
  contact: string;
  logo: SchoolLogo | null;
};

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

async function getSchoolIdentity(): Promise<SchoolIdentity> {
  const setting = await prisma.schoolSetting.findFirst({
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
    setting?.schoolName?.trim() || "Nama Sekolah";

  const schoolDetails = [
    setting?.npsn?.trim()
      ? `NPSN: ${setting.npsn.trim()}`
      : "",
    setting?.academicYear?.trim()
      ? `Tahun Ajaran: ${setting.academicYear.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const schoolContact = [
    setting?.address?.trim() || "",
    setting?.phone?.trim()
      ? `Telp. ${setting.phone.trim()}`
      : "",
    setting?.email?.trim() || "",
  ]
    .filter(Boolean)
    .join(" | ");

  return {
    name: schoolName,
    details: schoolDetails,
    contact: schoolContact,
    logo: await getSchoolLogo(setting?.logoUrl),
  };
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

async function generatePdf(
  rows: string[][],
  school: SchoolIdentity,
  exportedAt: Date,
) {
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
    0,
  );

  const startX = (doc.page.width - tableWidth) / 2;
  const rowHeight = 38;
  const bottomLimit = 545;

  let y = 0;

  // ==========================================
  // HEADER IDENTITAS SEKOLAH PDF
  // ==========================================

  function drawDocumentHeader() {
    const headerTop = 25;

    // Logo sekolah
    if (school.logo) {
      try {
        doc.image(
          school.logo.buffer,
          35,
          27,
          {
            fit: [70, 70],
            align: "center",
            valign: "center",
          },
        );
      } catch {
        // Tetap lanjutkan ekspor tanpa logo.
      }
    }

    const textX = 105;
    const textWidth = doc.page.width - 210;

    // Nama sekolah
    doc
      .fillColor("#111827")
      .font("Helvetica-Bold")
      .fontSize(17)
      .text(
        school.name,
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
    if (school.details) {
      doc
        .fillColor("#475569")
        .font("Helvetica")
        .fontSize(8.5)
        .text(
          school.details,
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

    // Alamat dan kontak
    if (school.contact) {
      doc
        .fillColor("#475569")
        .font("Helvetica")
        .fontSize(7.5)
        .text(
          school.contact,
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

    // Garis pemisah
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
        "LAPORAN PEMINJAMAN DAN PENGEMBALIAN",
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
      .rect(startX, y, tableWidth, 28)
      .fill("#1D4ED8");

    columns.forEach((column) => {
      doc
        .fillColor("#FFFFFF")
        .font("Helvetica-Bold")
        .fontSize(7)
        .text(
          column.label,
          x + 4,
          y + 9,
          {
            width: column.width - 8,
            align: column.align ?? "left",
            lineBreak: false,
          },
        );

      x += column.width;
    });

    y += 28;
  }

  // ==========================================
  // BARIS DATA PDF
  // ==========================================

  function drawTableRow(row: string[], index: number) {
    if (y + rowHeight > bottomLimit) {
      doc.addPage({
        size: "A4",
        layout: "landscape",
        margins: {
          top: 35,
          bottom: 35,
          left: 30,
          right: 30,
        },
      });

      y = drawDocumentHeader();
      drawTableHeader();
    }

    if (index % 2 === 0) {
      doc
        .rect(startX, y, tableWidth, rowHeight)
        .fill("#F8FAFC");
    }

    let x = startX;

    row.forEach((value, columnIndex) => {
      const column = columns[columnIndex];

      if (!column) return;

      doc
        .fillColor("#1E293B")
        .font("Helvetica")
        .fontSize(7)
        .text(
          value || "-",
          x + 4,
          y + 8,
          {
            width: column.width - 8,
            height: rowHeight - 12,
            align: column.align ?? "left",
            ellipsis: true,
          },
        );

      x += column.width;
    });

    doc
      .strokeColor("#E2E8F0")
      .lineWidth(0.4)
      .moveTo(startX, y + rowHeight)
      .lineTo(startX + tableWidth, y + rowHeight)
      .stroke();

    y += rowHeight;
  }

  // ==========================================
  // CETAK DOKUMEN
  // ==========================================

  y = drawDocumentHeader();
  drawTableHeader();

  rows.forEach((row, index) => {
    drawTableRow(row, index);
  });

  // ==========================================
  // FOOTER SETIAP HALAMAN
  // ==========================================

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
      .fillColor("#64748B")
      .text(
        `SIMSARPRAS | Halaman ${pageIndex + 1} dari ${pageRange.count}`,
        25,
        570,
        {
          width: 790,
          align: "right",
        },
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
    statusParam as BorrowingStatus,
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
  // IDENTITAS SEKOLAH
  // ========================================

  const school = await getSchoolIdentity();
  const exportedAt = new Date();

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
      0,
    );

    const returnedQuantity = borrowing.items.reduce(
      (sum, item) => sum + item.returnedQuantity,
      0,
    );

    const itemNames = borrowing.items
      .map(
        (item) =>
          `${item.asset.name} (${item.asset.assetCode})`,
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
    workbook.subject = "Laporan Peminjaman";
    workbook.title = "Laporan Peminjaman SIMSARPRAS";
    workbook.created = exportedAt;

    const worksheet = workbook.addWorksheet(
      "Laporan Peminjaman",
    );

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

    // ========================================
    // IDENTITAS SEKOLAH EXCEL
    // ========================================

    worksheet.mergeCells("A1:B4");
    worksheet.mergeCells("C1:J1");
    worksheet.mergeCells("C2:J2");
    worksheet.mergeCells("C3:J3");
    worksheet.mergeCells("C4:J4");

    worksheet.getCell("C1").value = school.name;
    worksheet.getCell("C1").font = {
      bold: true,
      size: 16,
      color: { argb: "FF111827" },
    };
    worksheet.getCell("C1").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getCell("C2").value = school.details || " ";
    worksheet.getCell("C2").font = {
      size: 10,
      color: { argb: "FF475569" },
    };
    worksheet.getCell("C2").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getCell("C3").value = school.contact || " ";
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
      "LAPORAN PEMINJAMAN DAN PENGEMBALIAN";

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

    // Logo sekolah
    if (school.logo) {
      const imageId = workbook.addImage({
        buffer: school.logo.buffer as never,
        extension: school.logo.extension,
      });

      worksheet.addImage(imageId, "A1:B4");
    }

    // ========================================
    // HEADER TABEL
    // ========================================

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

      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      };
    });

    headerRow.height = 32;

    // ========================================
    // DATA PEMINJAMAN
    // ========================================

    rows.forEach((row) => {
      const dataRow = worksheet.addRow(row);

      dataRow.eachCell((cell) => {
        cell.alignment = {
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

      dataRow.height = 32;
    });

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 6,
      },
    ];

    worksheet.autoFilter = {
      from: "A6",
      to: "J6",
    };

    // ========================================
    // RESPONSE EXCEL
    // ========================================

    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

        "Content-Disposition":
          `attachment; filename="laporan-peminjaman-${exportedAt.toISOString().slice(0, 10)}.xlsx"`,
      },
    });
  }

  // ========================================
  // EXPORT PDF
  // ========================================

  const pdfRows = rows.length > 0
    ? rows
    : [["-", "-", "Tidak ada data", "-", "-", "-", "-", "-", "-", "-"]];

  const pdfBuffer = await generatePdf(
    pdfRows,
    school,
    exportedAt,
  );

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",

      "Content-Disposition":
        `attachment; filename="laporan-peminjaman-${exportedAt.toISOString().slice(0, 10)}.pdf"`,
    },
  });
}
