
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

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

  function drawHeader(y: number) {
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

  // Judul laporan
  doc
    .fillColor("#111827")
    .font("Helvetica-Bold")
    .fontSize(15)
    .text(
      "LAPORAN KERUSAKAN DAN PEMELIHARAAN",
      {
        align: "center",
      }
    );

  doc.moveDown(0.5);

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#475569")
    .text(
      `Tanggal ekspor: ${formatDate(new Date())}`,
      {
        align: "center",
      }
    );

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
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(
      "Laporan Pemeliharaan"
    );

    worksheet.mergeCells("A1:J1");

    worksheet.getCell("A1").value =
      "LAPORAN KERUSAKAN DAN PEMELIHARAAN";

    worksheet.getCell("A1").font = {
      bold: true,
      size: 16,
      color: {
        argb: "FF1E293B",
      },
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

    rows.forEach((row) => {
      worksheet.addRow(row);
    });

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

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 4,
      },
    ];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber > 4) {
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

  const pdfBuffer = await generatePdf(pdfRows);

  return new Response(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        'attachment; filename="laporan-pemeliharaan.pdf"',
    },
  });
}
