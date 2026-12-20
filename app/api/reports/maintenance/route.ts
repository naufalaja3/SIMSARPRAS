
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
} from "@/src/lib/asset-access";

// ==========================================
// KONFIGURASI
// ==========================================

const MAINTENANCE_STATUSES = [
  "REPORTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

const MAINTENANCE_SEVERITIES = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
] as const;

type MaintenanceStatus =
  (typeof MAINTENANCE_STATUSES)[number];

type MaintenanceSeverity =
  (typeof MAINTENANCE_SEVERITIES)[number];

// ==========================================
// HELPER STATUS
// ==========================================

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    REPORTED: "Dilaporkan",
    IN_PROGRESS: "Sedang Dikerjakan",
    COMPLETED: "Selesai",
    CANCELLED: "Dibatalkan",
  };

  return labels[status] ?? status;
}

function getSeverityLabel(severity: string) {
  const labels: Record<string, string> = {
    LOW: "Rendah",
    MEDIUM: "Sedang",
    HIGH: "Tinggi",
    CRITICAL: "Kritis",
  };

  return labels[severity] ?? severity;
}

// ==========================================
// HELPER TANGGAL
// ==========================================

function formatDate(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDateTime(date: Date | null | undefined) {
  if (!date) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function parseDate(
  value: string | null,
  endOfDay = false
) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }

  const date = new Date(
    `${value}T${
      endOfDay ? "23:59:59.999" : "00:00:00.000"
    }`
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
  extension: "png" | "jpeg";
};

type SchoolIdentity = {
  schoolName: string;
  npsn: string;
  academicYear: string;
  address: string;
  phone: string;
  email: string;
  logo: SchoolLogo | null;
};

async function getSchoolIdentity(): Promise<SchoolIdentity> {
  const setting = await prisma.schoolSetting.findFirst();

  let logo: SchoolLogo | null = null;

  if (setting?.logoUrl) {
    const filename = path.basename(setting.logoUrl);
    const logoPath = path.join(
      process.cwd(),
      "public",
      "uploads",
      "school",
      filename
    );

    if (
      setting.logoUrl.startsWith("/uploads/school/") &&
      filename === setting.logoUrl.split("/").pop()
    ) {
      try {
        const buffer = await readFile(logoPath);

        const isPng =
          buffer.length >= 8 &&
          buffer.subarray(0, 8).equals(
            Buffer.from([
              0x89, 0x50, 0x4e, 0x47,
              0x0d, 0x0a, 0x1a, 0x0a,
            ])
          );

        const isJpeg =
          buffer.length >= 3 &&
          buffer[0] === 0xff &&
          buffer[1] === 0xd8 &&
          buffer[2] === 0xff;

        if (isPng) {
          logo = {
            buffer,
            extension: "png",
          };
        } else if (isJpeg) {
          logo = {
            buffer,
            extension: "jpeg",
          };
        }
      } catch {
        logo = null;
      }
    }
  }

  return {
    schoolName: setting?.schoolName || "Nama Sekolah",
    npsn: setting?.npsn || "-",
    academicYear: setting?.academicYear || "-",
    address: setting?.address || "-",
    phone: setting?.phone || "-",
    email: setting?.email || "-",
    logo,
  };
}

// ==========================================
// HELPER RIWAYAT PEMELIHARAAN
// ==========================================

type MaintenanceHistoryItem = {
  action: string;
  performedAt: Date;
  performer: {
    name: string;
  };
  vendor: {
    name: string;
  } | null;
};

function formatHistories(
  histories: MaintenanceHistoryItem[]
) {
  if (histories.length === 0) {
    return "Belum ada tindakan";
  }

  return histories
    .map((history, index) => {
      const vendor = history.vendor
        ? ` | Vendor: ${history.vendor.name}`
        : "";

      return [
        `${index + 1}. ${history.action}`,
        `Tanggal: ${formatDateTime(history.performedAt)}`,
        `Petugas: ${history.performer.name}${vendor}`,
      ].join("\n");
    })
    .join("\n\n");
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
  exportedAt: Date
) {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margins: {
      top: 30,
      bottom: 35,
      left: 30,
      right: 30,
    },
    bufferPages: true,
  });

  const chunks: Buffer[] = [];

  const pdfBuffer = new Promise<Buffer>(
    (resolve, reject) => {
      doc.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });

      doc.on("end", () => {
        resolve(Buffer.concat(chunks));
      });

      doc.on("error", reject);
    }
  );

  const columns: PdfColumn[] = [
    { label: "No", width: 25, align: "center" },
    { label: "Kode Laporan", width: 65 },
    { label: "Barang", width: 85 },
    { label: "Pelapor", width: 70 },
    { label: "Keparahan", width: 55 },
    { label: "Deskripsi Kerusakan", width: 125 },
    { label: "Tanggal Lapor", width: 65 },
    { label: "Tanggal Selesai", width: 60 },
    { label: "Status", width: 75 },
    { label: "Riwayat Tindakan", width: 100 },
  ];

  const tableWidth = columns.reduce(
    (total, column) => total + column.width,
    0
  );

  const startX = (doc.page.width - tableWidth) / 2;
  const rowHeight = 48;
  const bottomLimit = doc.page.height - 45;

  // ========================================
  // KOP SEKOLAH
  // ========================================

  function drawSchoolHeader() {
    const headerTop = 25;
    const logoSize = 65;
    const textX = 110;
    const textWidth = doc.page.width - textX - 110;

    if (school.logo) {
      try {
        doc.image(
          school.logo.buffer,
          35,
          headerTop,
          {
            fit: [logoSize, logoSize],
            align: "center",
            valign: "center",
          }
        );
      } catch {
        // Ekspor tetap berjalan jika logo gagal dibaca.
      }
    }

    doc
      .fillColor("#111827")
      .font("Helvetica-Bold")
      .fontSize(16)
      .text(
        school.schoolName.toUpperCase(),
        textX,
        headerTop + 2,
        {
          width: textWidth,
          align: "center",
        }
      );

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#475569")
      .text(
        `NPSN: ${school.npsn} | Tahun Ajaran: ${school.academicYear}`,
        textX,
        headerTop + 25,
        {
          width: textWidth,
          align: "center",
        }
      );

    doc
      .fontSize(7.5)
      .text(
        school.address,
        textX,
        headerTop + 39,
        {
          width: textWidth,
          align: "center",
          height: 18,
          ellipsis: true,
        }
      );

    doc
      .fontSize(7)
      .text(
        `Telp: ${school.phone} | Email: ${school.email}`,
        textX,
        headerTop + 53,
        {
          width: textWidth,
          align: "center",
          ellipsis: true,
        }
      );

    const dividerY = headerTop + 78;

    doc
      .strokeColor("#334155")
      .lineWidth(1)
      .moveTo(30, dividerY)
      .lineTo(doc.page.width - 30, dividerY)
      .stroke();

    doc
      .fillColor("#111827")
      .font("Helvetica-Bold")
      .fontSize(13)
      .text(
        "LAPORAN KERUSAKAN DAN PEMELIHARAAN",
        30,
        dividerY + 10,
        {
          width: doc.page.width - 60,
          align: "center",
        }
      );

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748b")
      .text(
        `Tanggal ekspor: ${formatDate(exportedAt)}`,
        30,
        dividerY + 30,
        {
          width: doc.page.width - 60,
          align: "center",
        }
      );

    return dividerY + 52;
  }

  // ========================================
  // HEADER TABEL PDF
  // ========================================

  function drawTableHeader(y: number) {
    let x = startX;

    doc
      .rect(startX, y, tableWidth, 30)
      .fill("#1d4ed8");

    columns.forEach((column) => {
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(7)
        .text(
          column.label,
          x + 4,
          y + 10,
          {
            width: column.width - 8,
            align: column.align ?? "left",
            lineBreak: false,
          }
        );

      x += column.width;
    });

    return y + 30;
  }

  // ========================================
  // ISI TABEL PDF
  // ========================================

  let y = drawTableHeader(drawSchoolHeader());

  rows.forEach((row, index) => {
    if (y + rowHeight > bottomLimit) {
      doc.addPage();
      y = drawTableHeader(drawSchoolHeader());
    }

    if (index % 2 === 0) {
      doc
        .rect(startX, y, tableWidth, rowHeight)
        .fill("#f8fafc");
    }

    let x = startX;

    row.forEach((value, columnIndex) => {
      const column = columns[columnIndex];

      if (!column) return;

      doc
        .fillColor("#1e293b")
        .font("Helvetica")
        .fontSize(6.5)
        .text(
          value || "-",
          x + 4,
          y + 7,
          {
            width: column.width - 8,
            height: rowHeight - 10,
            align: column.align ?? "left",
            ellipsis: true,
          }
        );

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

  // ========================================
  // NOMOR HALAMAN
  // ========================================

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
        `SIMSARPRAS | Halaman ${pageIndex + 1} dari ${pageRange.count}`,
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

  const school = await getSchoolIdentity();
  const exportedAt = new Date();

  const { searchParams } = new URL(request.url);

  const format = searchParams.get("format");

  if (format !== "xlsx" && format !== "pdf") {
    return new Response("Format ekspor tidak valid.", {
      status: 400,
    });
  }

  const search =
    searchParams.get("search")?.trim() ?? "";

  const statusParam = searchParams.get("status");
  const severityParam = searchParams.get("severity");

  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const selectedStatus = MAINTENANCE_STATUSES.includes(
    statusParam as MaintenanceStatus
  )
    ? (statusParam as MaintenanceStatus)
    : "";

  const selectedSeverity = MAINTENANCE_SEVERITIES.includes(
    severityParam as MaintenanceSeverity
  )
    ? (severityParam as MaintenanceSeverity)
    : "";

  const startDate = parseDate(from);
  const endDate = parseDate(to, true);

  const assetScope = getAssetScopeWhere(user.role);

  // ========================================
  // FILTER DATABASE
  // ========================================

  const where = {
    asset: {
      is: assetScope,
    },

    ...(selectedStatus
      ? {
          status: selectedStatus,
        }
      : {}),

    ...(selectedSeverity
      ? {
          severity: selectedSeverity,
        }
      : {}),

    ...(startDate || endDate
      ? {
          reportedAt: {
            ...(startDate
              ? { gte: startDate }
              : {}),
            ...(endDate
              ? { lte: endDate }
              : {}),
          },
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              reportCode: {
                contains: search,
              },
            },
            {
              description: {
                contains: search,
              },
            },
            {
              asset: {
                is: {
                  assetCode: {
                    contains: search,
                  },
                },
              },
            },
            {
              asset: {
                is: {
                  name: {
                    contains: search,
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  // ========================================
  // AMBIL SELURUH DATA SESUAI FILTER
  // ========================================

  const reports = await prisma.maintenanceReport.findMany({
    where,

    include: {
      asset: {
        select: {
          assetCode: true,
          name: true,
        },
      },

      reporter: {
        select: {
          name: true,
        },
      },

      histories: {
        orderBy: {
          performedAt: "desc",
        },

        include: {
          performer: {
            select: {
              name: true,
            },
          },

          vendor: {
            select: {
              name: true,
            },
          },
        },
      },
    },

    orderBy: {
      reportedAt: "desc",
    },
  });

  // ========================================
  // FORMAT DATA
  // ========================================

  const rows = reports.map((report, index) => {
    const itemName =
      `${report.asset.name} (${report.asset.assetCode})`;

    const historyText = formatHistories(
      report.histories
    );

    return [
      String(index + 1),
      report.reportCode,
      itemName,
      report.reporter.name,
      getSeverityLabel(report.severity),
      report.description,
      formatDate(report.reportedAt),
      formatDate(report.completedAt),
      getStatusLabel(report.status),
      historyText,
    ];
  });

  // ========================================
  // EXPORT EXCEL
  // ========================================

  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();

    workbook.creator = "SIMSARPRAS";
    workbook.created = exportedAt;

    const worksheet = workbook.addWorksheet(
      "Laporan Pemeliharaan"
    );

    worksheet.columns = [
      { width: 8 },
      { width: 22 },
      { width: 35 },
      { width: 22 },
      { width: 20 },
      { width: 45 },
      { width: 20 },
      { width: 20 },
      { width: 24 },
      { width: 55 },
    ];

    // ========================================
    // KOP SEKOLAH
    // ========================================

    worksheet.mergeCells("A1:B4");
    worksheet.mergeCells("C1:J1");
    worksheet.mergeCells("C2:J2");
    worksheet.mergeCells("C3:J3");
    worksheet.mergeCells("C4:J4");

    worksheet.getRow(1).height = 27;
    worksheet.getRow(2).height = 22;
    worksheet.getRow(3).height = 20;
    worksheet.getRow(4).height = 20;
    worksheet.getRow(5).height = 10;

    worksheet.getCell("C1").value =
      school.schoolName.toUpperCase();

    worksheet.getCell("C1").font = {
      bold: true,
      size: 16,
      color: {
        argb: "FF111827",
      },
    };

    worksheet.getCell("C1").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getCell("C2").value =
      `NPSN: ${school.npsn} | Tahun Ajaran: ${school.academicYear}`;

    worksheet.getCell("C3").value = school.address;

    worksheet.getCell("C4").value =
      `Telp: ${school.phone} | Email: ${school.email}`;

    ["C2", "C3", "C4"].forEach((cellAddress) => {
      worksheet.getCell(cellAddress).font = {
        size: 9,
        color: {
          argb: "FF475569",
        },
      };

      worksheet.getCell(cellAddress).alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
    });

    // ========================================
    // LOGO SEKOLAH
    // ========================================

    if (school.logo) {
      const imageId = workbook.addImage({
        buffer: school.logo.buffer as never,
        extension: school.logo.extension,
      });

     worksheet.addImage(
      imageId,
      "A1:B4"
    );
    }

    // ========================================
    // GARIS PEMISAH KOP
    // ========================================

    for (let column = 1; column <= 10; column++) {
      worksheet.getRow(5).getCell(column).border = {
        bottom: {
          style: "medium",
          color: {
            argb: "FF334155",
          },
        },
      };
    }

    // ========================================
    // JUDUL LAPORAN
    // ========================================

    worksheet.mergeCells("A6:J6");

    worksheet.getCell("A6").value =
      "LAPORAN KERUSAKAN DAN PEMELIHARAAN";

    worksheet.getCell("A6").font = {
      bold: true,
      size: 14,
      color: {
        argb: "FF1E293B",
      },
    };

    worksheet.getCell("A6").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.mergeCells("A7:J7");

    worksheet.getCell("A7").value =
      `Tanggal ekspor: ${formatDate(exportedAt)}`;

    worksheet.getCell("A7").font = {
      size: 10,
      color: {
        argb: "FF64748B",
      },
    };

    worksheet.getCell("A7").alignment = {
      horizontal: "center",
    };

    worksheet.getRow(6).height = 25;
    worksheet.getRow(7).height = 20;
    worksheet.getRow(8).height = 8;

    // ========================================
    // HEADER TABEL
    // ========================================

    const header = [
      "No",
      "Kode Laporan",
      "Nama Barang dan Kode Aset",
      "Pelapor",
      "Tingkat Kerusakan",
      "Deskripsi Kerusakan",
      "Tanggal Dilaporkan",
      "Tanggal Selesai",
      "Status",
      "Riwayat Tindakan",
    ];

    const headerRow = worksheet.addRow(header);

    headerRow.height = 32;

    headerRow.eachCell((cell) => {
      cell.font = {
        bold: true,
        color: {
          argb: "FFFFFFFF",
        },
      };

      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb: "FF1D4ED8",
        },
      };

      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };
    });

    // ========================================
    // ISI TABEL
    // ========================================

    rows.forEach((row) => {
      worksheet.addRow(row);
    });

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 9,
      },
    ];

    worksheet.autoFilter = {
      from: "A9",
      to: "J9",
    };

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 9) {
        row.alignment = {
          vertical: "top",
          wrapText: true,
        };

        row.eachCell((cell) => {
          cell.border = {
            bottom: {
              style: "thin",
              color: {
                argb: "FFE2E8F0",
              },
            },
          };
        });

        // Tinggi baris menyesuaikan riwayat tindakan
        const historyCell = row.getCell(10);

        const historyLines = String(
          historyCell.value ?? ""
        ).split("\n").length;

        row.height = Math.max(
          30,
          Math.min(historyLines * 15, 120)
        );
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="laporan-pemeliharaan.xlsx"',
      },
    });
  }

  // ========================================
  // EXPORT PDF
  // ========================================

  const pdfRows =
    rows.length > 0
      ? rows
      : [
          [
            "-",
            "-",
            "Tidak ada data",
            "-",
            "-",
            "-",
            "-",
            "-",
            "-",
            "-",
          ],
        ];

  const pdfBuffer = await generatePdf(
    pdfRows,
    school,
    exportedAt
  );

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        'attachment; filename="laporan-pemeliharaan.pdf"',
    },
  });
}
