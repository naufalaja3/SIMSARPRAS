
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

// ==========================================
// HELPERS
// ==========================================

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function formatDate(value: Date | null) {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatDateTime(value: Date | null) {
  if (!value) return "-";

  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

function getUnitLabel(unit: string | null) {
  switch (unit) {
    case "LABORATORIUM":
      return "Laboratorium";
    case "TU":
      return "Tata Usaha";
    default:
      return "Seluruh Unit";
  }
}

// ==========================================
// GET REPORT
// ==========================================

export async function GET(request: Request) {
  await connection();

  try {
    const user = await requireAssetUser();

    const assetScope = getAssetScopeWhere(user.role);
    const managedUnit = getManagedUnit(user.role);

    const { searchParams } = new URL(request.url);

    const format = searchParams.get("format") ?? "xlsx";

    if (format !== "xlsx" && format !== "pdf") {
      return Response.json(
        { message: "Format laporan tidak valid." },
        { status: 400 }
      );
    }

    const search = (searchParams.get("search") ?? "").trim();
    const categoryId = searchParams.get("category") ?? "";

    const rawFrom = searchParams.get("from") ?? "";
    const rawTo = searchParams.get("to") ?? "";

    const from = rawFrom && isValidDate(rawFrom) ? rawFrom : "";
    const to = rawTo && isValidDate(rawTo) ? rawTo : "";

    if (rawFrom && !from) {
      return Response.json(
        { message: "Tanggal awal tidak valid." },
        { status: 400 }
      );
    }

    if (rawTo && !to) {
      return Response.json(
        { message: "Tanggal akhir tidak valid." },
        { status: 400 }
      );
    }

    if (from && to && from > to) {
      return Response.json(
        { message: "Tanggal awal tidak boleh melebihi tanggal akhir." },
        { status: 400 }
      );
    }

    // ========================================
    // FILTER TANGGAL
    // ========================================

    const dateFilter: {
      gte?: Date;
      lt?: Date;
    } = {};

    if (from) {
      dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
    }

    if (to) {
      const nextDay = new Date(`${to}T00:00:00.000Z`);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      dateFilter.lt = nextDay;
    }

    const hasDateFilter = Boolean(from || to);

    // ========================================
    // FILTER ASET
    // ========================================

    const assetFilter = {
      ...assetScope,
      ...(categoryId ? { categoryId } : {}),
    };

    const disposalWhere = {
      status: "COMPLETED" as const,

      ...(hasDateFilter
        ? {
            requestDate: dateFilter,
          }
        : {}),

      items: {
        some: {
          asset: {
            is: assetFilter,
          },
        },
      },

      ...(search
        ? {
            OR: [
              {
                disposalCode: {
                  contains: search,
                },
              },
              {
                reason: {
                  contains: search,
                },
              },
              {
                requester: {
                  is: {
                    name: {
                      contains: search,
                    },
                  },
                },
              },
              {
                items: {
                  some: {
                    asset: {
                      is: {
                        ...assetFilter,
                        OR: [
                          {
                            name: {
                              contains: search,
                            },
                          },
                          {
                            assetCode: {
                              contains: search,
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    // ========================================
    // AMBIL DATA
    // ========================================

    const disposals = await prisma.disposal.findMany({
      where: disposalWhere,

      orderBy: [
        {
          requestDate: "desc",
        },
        {
          completedAt: "desc",
        },
      ],

      include: {
        requester: {
          select: {
            name: true,
          },
        },

        items: {
          where: {
            asset: {
              is: assetFilter,
            },
          },

          include: {
            asset: {
              include: {
                category: {
                  select: {
                    name: true,
                  },
                },

                placements: {
                  where: {
                    endDate: null,
                    ...(managedUnit
                      ? {
                          room: {
                            managementUnit: managedUnit,
                          },
                        }
                      : {}),
                  },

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

                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    // ========================================
    // DATA BARIS LAPORAN
    // ========================================

    const rows = disposals.flatMap((disposal) =>
      disposal.items.map((item) => {
        const placement = item.asset.placements[0];

        const location = placement
          ? `${placement.room.building.name} - ${placement.room.name}`
          : "Belum ditempatkan";

        return {
          disposalCode: disposal.disposalCode,
          requestDate: formatDate(disposal.requestDate),
          completedAt: formatDateTime(disposal.completedAt),
          assetCode: item.asset.assetCode,
          assetName: item.asset.name,
          category: item.asset.category.name,
          location,
          quantity: item.quantity,
          requester: disposal.requester.name,
          reason: disposal.reason,
          conditionNotes: item.conditionNotes ?? "-",
        };
      })
    );

    const totalQuantity = rows.reduce(
      (total, row) => total + row.quantity,
      0
    );

    const unitLabel = getUnitLabel(managedUnit);

    // ========================================
    // EXPORT EXCEL
    // ========================================

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();

      workbook.creator = "SIMSARPRAS";
      workbook.subject = "Laporan Penghapusan Aset";
      workbook.title = "Laporan Penghapusan Aset";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet(
        "Penghapusan Aset",
        {
          views: [
            {
              state: "frozen",
              ySplit: 5,
            },
          ],
        }
      );

      worksheet.columns = [
        { key: "no", width: 7 },
        { key: "disposalCode", width: 25 },
        { key: "requestDate", width: 20 },
        { key: "completedAt", width: 23 },
        { key: "assetCode", width: 20 },
        { key: "assetName", width: 30 },
        { key: "category", width: 22 },
        { key: "location", width: 30 },
        { key: "quantity", width: 13 },
        { key: "requester", width: 25 },
        { key: "reason", width: 40 },
        { key: "conditionNotes", width: 35 },
      ];

      worksheet.mergeCells("A1:L1");

      worksheet.getCell("A1").value =
        "LAPORAN PENGHAPUSAN ASET";

      worksheet.getCell("A1").font = {
        bold: true,
        size: 16,
        color: { argb: "FFFFFFFF" },
      };

      worksheet.getCell("A1").alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      worksheet.getCell("A1").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E40AF" },
      };

      worksheet.getRow(1).height = 32;

      worksheet.mergeCells("A2:L2");
      worksheet.getCell("A2").value = `Unit Pengelolaan: ${unitLabel}`;
      worksheet.getCell("A2").font = {
        bold: true,
        size: 11,
      };

      worksheet.mergeCells("A3:L3");
      worksheet.getCell("A3").value =
        `Periode: ${from || "Semua tanggal"} sampai ${to || "Semua tanggal"}`;

      worksheet.getCell("A3").font = {
        size: 10,
        color: { argb: "FF475569" },
      };

      worksheet.mergeCells("A4:L4");
      worksheet.getCell("A4").value =
        `Total transaksi: ${disposals.length} | Jenis aset: ${rows.length} | Jumlah unit dihapus: ${formatNumber(totalQuantity)}`;

      worksheet.getCell("A4").font = {
        bold: true,
        size: 10,
      };

      const headerRow = worksheet.getRow(5);

      headerRow.values = [
        "No.",
        "Kode Transaksi",
        "Tanggal",
        "Tanggal Selesai",
        "Kode Aset",
        "Nama Barang",
        "Kategori",
        "Lokasi",
        "Jumlah",
        "Petugas",
        "Alasan Penghapusan",
        "Catatan Kondisi",
      ];

      headerRow.height = 30;

      headerRow.eachCell((cell) => {
        cell.font = {
          bold: true,
          color: { argb: "FFFFFFFF" },
          size: 10,
        };

        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF334155" },
        };

        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };

        cell.border = {
          top: { style: "thin", color: { argb: "FFD1D5DB" } },
          bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
          left: { style: "thin", color: { argb: "FFD1D5DB" } },
          right: { style: "thin", color: { argb: "FFD1D5DB" } },
        };
      });

      rows.forEach((row, index) => {
        const excelRow = worksheet.addRow([
          index + 1,
          row.disposalCode,
          row.requestDate,
          row.completedAt,
          row.assetCode,
          row.assetName,
          row.category,
          row.location,
          row.quantity,
          row.requester,
          row.reason,
          row.conditionNotes,
        ]);

        excelRow.height = 32;

        excelRow.eachCell((cell) => {
          cell.font = {
            size: 10,
            color: { argb: "FF111827" },
          };

          cell.alignment = {
            vertical: "middle",
            wrapText: true,
          };

          cell.border = {
            bottom: {
              style: "thin",
              color: { argb: "FFE5E7EB" },
            },
          };
        });

        excelRow.getCell(1).alignment = {
          horizontal: "center",
          vertical: "middle",
        };

        excelRow.getCell(9).alignment = {
          horizontal: "center",
          vertical: "middle",
        };

        if (index % 2 === 1) {
          excelRow.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF8FAFC" },
            };
          });
        }
      });

      worksheet.autoFilter = {
        from: "A5",
        to: "L5",
      };

      const buffer = await workbook.xlsx.writeBuffer();

      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            'attachment; filename="laporan-penghapusan-aset.xlsx"',
          "Cache-Control": "no-store",
        },
      });
    }

    // ========================================
    // EXPORT PDF
    // ========================================

    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: "A4",
        layout: "landscape",
        margins: {
          top: 35,
          bottom: 40,
          left: 25,
          right: 25,
        },
        bufferPages: true,
        info: {
          Title: "Laporan Penghapusan Aset",
          Author: "SIMSARPRAS",
          Subject: "Laporan penghapusan inventaris sekolah",
        },
      });

      const chunks: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => {
        chunks.push(chunk);
      });

      doc.on("end", () => {
        resolve(Buffer.concat(chunks));
      });

      doc.on("error", reject);

      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;

      const left = 25;
      const right = pageWidth - 25;
      const usableWidth = right - left;

      const columns = [
        { label: "No.", width: 25 },
        { label: "Kode Transaksi", width: 78 },
        { label: "Tanggal", width: 65 },
        { label: "Kode Aset", width: 65 },
        { label: "Nama Barang", width: 105 },
        { label: "Kategori", width: 72 },
        { label: "Jumlah", width: 38 },
        { label: "Petugas", width: 75 },
        { label: "Alasan Penghapusan", width: 125 },
        { label: "Catatan Kondisi", width: 100 },
      ];

      const columnTotal = columns.reduce(
        (total, column) => total + column.width,
        0
      );

      const scale = usableWidth / columnTotal;

      columns.forEach((column) => {
        column.width *= scale;
      });

      function drawTableHeader() {
        const y = doc.y;
        let x = left;

        doc.save();
        doc.fillColor("#334155");
        doc.rect(left, y, usableWidth, 25).fill();

        doc.font("Helvetica-Bold");
        doc.fontSize(7);
        doc.fillColor("#FFFFFF");

        columns.forEach((column) => {
          doc.text(
            column.label,
            x + 3,
            y + 8,
            {
              width: column.width - 6,
              align: "center",
              lineBreak: false,
            }
          );

          x += column.width;
        });

        doc.restore();

        doc.y = y + 25;
      }

      function drawRow(values: string[]) {
        const fontSize = 6.5;
        const padding = 4;

        doc.font("Helvetica");
        doc.fontSize(fontSize);

        const heights = values.map((value, index) =>
          doc.heightOfString(value || "-", {
            width: columns[index].width - padding * 2,
            align: index === 0 || index === 6 ? "center" : "left",
          })
        );

        const rowHeight = Math.max(
          22,
          ...heights.map((height) => height + padding * 2)
        );

        if (doc.y + rowHeight > pageHeight - 45) {
          doc.addPage();
          drawTableHeader();
        }

        const y = doc.y;
        let x = left;

        doc.save();

        doc.fillColor("#F8FAFC");
        doc.rect(left, y, usableWidth, rowHeight).fill();

        doc.strokeColor("#E2E8F0");
        doc.lineWidth(0.4);
        doc.rect(left, y, usableWidth, rowHeight).stroke();

        doc.font("Helvetica");
        doc.fontSize(fontSize);
        doc.fillColor("#111827");

        values.forEach((value, index) => {
          doc.text(value || "-", x + padding, y + padding, {
            width: columns[index].width - padding * 2,
            height: rowHeight - padding * 2,
            align: index === 0 || index === 6 ? "center" : "left",
            lineBreak: true,
          });

          x += columns[index].width;
        });

        doc.restore();

        doc.y = y + rowHeight;
      }

      // JUDUL

      doc.font("Helvetica-Bold");
      doc.fontSize(17);
      doc.fillColor("#0F172A");
      doc.text("LAPORAN PENGHAPUSAN ASET", {
        align: "center",
      });

      doc.moveDown(0.4);

      doc.font("Helvetica");
      doc.fontSize(9);
      doc.fillColor("#475569");
      doc.text(`SIMSARPRAS | Unit Pengelolaan: ${unitLabel}`, {
        align: "center",
      });

      doc.text(
        `Periode: ${from || "Semua tanggal"} sampai ${to || "Semua tanggal"}`,
        {
          align: "center",
        }
      );

      doc.moveDown(0.4);

      doc.font("Helvetica-Bold");
      doc.fontSize(8);
      doc.fillColor("#111827");

      doc.text(
        `Total transaksi: ${disposals.length} | Jenis aset: ${rows.length} | Jumlah unit dihapus: ${formatNumber(totalQuantity)}`,
        {
          align: "center",
        }
      );

      doc.moveDown(1);

      // TABEL

      drawTableHeader();

      rows.forEach((row, index) => {
        drawRow([
          String(index + 1),
          row.disposalCode,
          row.requestDate,
          row.assetCode,
          row.assetName,
          row.category,
          formatNumber(row.quantity),
          row.requester,
          row.reason,
          row.conditionNotes,
        ]);
      });

      if (rows.length === 0) {
        doc.moveDown(2);
        doc.font("Helvetica");
        doc.fontSize(10);
        doc.fillColor("#64748B");
        doc.text("Tidak ada data penghapusan aset.", {
          align: "center",
        });
      }

      // FOOTER SETIAP HALAMAN

      const range = doc.bufferedPageRange();

      for (
        let pageIndex = range.start;
        pageIndex < range.start + range.count;
        pageIndex++
      ) {
        doc.switchToPage(pageIndex);

        doc.save();
        doc.font("Helvetica");
        doc.fontSize(7);
        doc.fillColor("#64748B");

        doc.text(
          `SIMSARPRAS - Laporan Penghapusan Aset | Halaman ${pageIndex + 1} dari ${range.count}`,
          25,
          pageHeight - 25,
          {
            width: usableWidth,
            align: "center",
            lineBreak: false,
          }
        );

        doc.restore();
      }

      doc.end();
    });

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          'attachment; filename="laporan-penghapusan-aset.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("DISPOSAL REPORT EXPORT ERROR:", error);

    return Response.json(
      {
        message: "Gagal membuat laporan penghapusan aset.",
      },
      {
        status: 500,
      }
    );
  }
}
