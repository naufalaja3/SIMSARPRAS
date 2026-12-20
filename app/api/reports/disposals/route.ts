
import { connection } from "next/server";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { prisma } from "@/src/lib/prisma";
import {
  requireAssetUser,
  getAssetScopeWhere,
  getManagedUnit,
} from "@/src/lib/asset-access";

// ==========================================
// TYPES
// ==========================================

type SchoolLogo = {
  buffer: Buffer;
  extension: "png" | "jpeg";
};

type SchoolIdentity = {
  schoolName: string;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo: SchoolLogo | null;
};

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
// IDENTITAS SEKOLAH
// ==========================================

async function getSchoolIdentity(): Promise<SchoolIdentity> {
  const setting = await prisma.schoolSetting.findFirst();

  if (!setting) {
    return {
      schoolName: "Nama Sekolah belum diatur",
      npsn: null,
      address: null,
      phone: null,
      email: null,
      logo: null,
    };
  }

  let logo: SchoolLogo | null = null;

  if (setting.logoUrl?.startsWith("/uploads/school/")) {
    try {
      const filename = path.basename(setting.logoUrl);

      const filePath = path.join(
        process.cwd(),
        "public",
        "uploads",
        "school",
        filename
      );

      const buffer = await readFile(filePath);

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
    } catch (error) {
      console.error("Gagal membaca logo sekolah:", error);
    }
  }

  return {
    schoolName: setting.schoolName || "Nama Sekolah belum diatur",
    npsn: setting.npsn,
    address: setting.address,
    phone: setting.phone,
    email: setting.email,
    logo,
  };
}

function getSchoolContact(school: SchoolIdentity) {
  return [
    school.phone ? `Telp. ${school.phone}` : null,
    school.email,
  ]
    .filter(Boolean)
    .join(" | ");
}

function getSchoolAddress(school: SchoolIdentity) {
  return school.address?.trim() || "Alamat belum diatur";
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

    // Ambil identitas sekolah untuk kedua format export.
    const school = await getSchoolIdentity();

    const periodLabel = `Periode: ${from || "Semua tanggal"} sampai ${
      to || "Semua tanggal"
    }`;

    const summaryLabel =
      `Total transaksi: ${disposals.length} | ` +
      `Jenis aset: ${rows.length} | ` +
      `Jumlah unit dihapus: ${formatNumber(totalQuantity)}`;

    // ========================================
    // EXPORT EXCEL
    // ========================================

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();

      workbook.creator = "SIMSARPRAS";
      workbook.subject = "Laporan Penghapusan Aset";
      workbook.title = "Laporan Penghapusan Aset";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet("Penghapusan Aset", {
        views: [
          {
            state: "frozen",
            ySplit: 10,
          },
        ],
      });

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

      // ======================================
      // HEADER IDENTITAS SEKOLAH
      // ======================================

      worksheet.mergeCells("A1:B5");
      worksheet.mergeCells("C1:L1");
      worksheet.mergeCells("C2:L2");
      worksheet.mergeCells("C3:L3");
      worksheet.mergeCells("C4:L4");
      worksheet.mergeCells("C5:L5");

      const schoolNameCell = worksheet.getCell("C1");
      schoolNameCell.value = school.schoolName;
      schoolNameCell.font = {
        bold: true,
        size: 16,
        color: { argb: "FF0F172A" },
      };
      schoolNameCell.alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      const npsnCell = worksheet.getCell("C2");
      npsnCell.value = school.npsn ? `NPSN: ${school.npsn}` : "";
      npsnCell.font = {
        size: 10,
        color: { argb: "FF475569" },
      };
      npsnCell.alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      const addressCell = worksheet.getCell("C3");
      addressCell.value = getSchoolAddress(school);
      addressCell.font = {
        size: 9,
        color: { argb: "FF475569" },
      };
      addressCell.alignment = {
        horizontal: "center",
        vertical: "middle",
        wrapText: true,
      };

      const contactCell = worksheet.getCell("C4");
      contactCell.value = getSchoolContact(school);
      contactCell.font = {
        size: 9,
        color: { argb: "FF475569" },
      };
      contactCell.alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      worksheet.getCell("C5").value = "SISTEM INFORMASI SARANA DAN PRASARANA";
      worksheet.getCell("C5").font = {
        size: 8,
        italic: true,
        color: { argb: "FF64748B" },
      };
      worksheet.getCell("C5").alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      for (let row = 1; row <= 5; row++) {
        worksheet.getRow(row).height = row === 3 ? 24 : 20;
      }

      // Logo sekolah.
      if (school.logo) {
        const imageId = workbook.addImage({
          buffer: school.logo.buffer as never,
          extension: school.logo.extension,
        });

        worksheet.addImage(imageId, "A1:B5");
      }

      // Garis pemisah identitas sekolah.
      for (let col = 1; col <= 12; col++) {
        worksheet.getCell(6, col).border = {
          top: {
            style: "medium",
            color: { argb: "FF1E40AF" },
          },
        };
      }

      // ======================================
      // JUDUL LAPORAN
      // ======================================

      worksheet.mergeCells("A7:L7");

      worksheet.getCell("A7").value =
        "LAPORAN PENGHAPUSAN ASET";

      worksheet.getCell("A7").font = {
        bold: true,
        size: 15,
        color: { argb: "FFFFFFFF" },
      };

      worksheet.getCell("A7").alignment = {
        horizontal: "center",
        vertical: "middle",
      };

      worksheet.getCell("A7").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E40AF" },
      };

      worksheet.getRow(7).height = 30;

      worksheet.mergeCells("A8:L8");
      worksheet.getCell("A8").value =
        `Unit Pengelolaan: ${unitLabel}`;
      worksheet.getCell("A8").font = {
        bold: true,
        size: 10,
      };

      worksheet.mergeCells("A9:L9");
      worksheet.getCell("A9").value =
        `${periodLabel} | ${summaryLabel}`;
      worksheet.getCell("A9").font = {
        size: 9,
        color: { argb: "FF475569" },
      };
      worksheet.getCell("A9").alignment = {
        vertical: "middle",
        wrapText: true,
      };
      worksheet.getRow(9).height = 25;

      // ======================================
      // HEADER TABEL
      // ======================================

      const headerRow = worksheet.getRow(10);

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

      // ======================================
      // ISI TABEL
      // ======================================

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
        from: "A10",
        to: "L10",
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
          top: 25,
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

      // ======================================
      // HEADER PDF
      // ======================================

      function drawDocumentHeader() {
        const headerTop = 25;

        // Logo sekolah.
        if (school.logo) {
          try {
            doc.image(
              school.logo.buffer,
              left,
              headerTop,
              {
                fit: [55, 55],
                align: "center",
                valign: "center",
              }
            );
          } catch (error) {
            console.error("Gagal menampilkan logo PDF:", error);
          }
        }

        // Identitas sekolah.
        const identityX = left + 65;
        const identityWidth = usableWidth - 65;

        doc.font("Helvetica-Bold");
        doc.fontSize(16);
        doc.fillColor("#0F172A");
        doc.text(school.schoolName, identityX, headerTop + 2, {
          width: identityWidth,
          align: "center",
          lineBreak: false,
          ellipsis: true,
        });

        doc.font("Helvetica");
        doc.fontSize(8);
        doc.fillColor("#475569");

        if (school.npsn) {
          doc.text(
            `NPSN: ${school.npsn}`,
            identityX,
            headerTop + 22,
            {
              width: identityWidth,
              align: "center",
              lineBreak: false,
            }
          );
        }

        doc.text(
          getSchoolAddress(school),
          identityX,
          headerTop + 34,
          {
            width: identityWidth,
            align: "center",
            lineBreak: false,
            ellipsis: true,
          }
        );

        const contact = getSchoolContact(school);

        if (contact) {
          doc.text(
            contact,
            identityX,
            headerTop + 46,
            {
              width: identityWidth,
              align: "center",
              lineBreak: false,
              ellipsis: true,
            }
          );
        }

        // Garis pemisah.
        doc.save();
        doc.strokeColor("#1E40AF");
        doc.lineWidth(1.2);
        doc.moveTo(left, headerTop + 65);
        doc.lineTo(right, headerTop + 65);
        doc.stroke();
        doc.restore();

        // Judul laporan.
        doc.font("Helvetica-Bold");
        doc.fontSize(14);
        doc.fillColor("#0F172A");
        doc.text(
          "LAPORAN PENGHAPUSAN ASET",
          left,
          headerTop + 73,
          {
            width: usableWidth,
            align: "center",
            lineBreak: false,
          }
        );

        doc.font("Helvetica");
        doc.fontSize(8);
        doc.fillColor("#475569");

        doc.text(
          `SIMSARPRAS | Unit Pengelolaan: ${unitLabel}`,
          left,
          headerTop + 94,
          {
            width: usableWidth,
            align: "center",
            lineBreak: false,
          }
        );

        doc.text(
          periodLabel,
          left,
          headerTop + 106,
          {
            width: usableWidth,
            align: "center",
            lineBreak: false,
          }
        );

        doc.font("Helvetica-Bold");
        doc.fontSize(8);
        doc.fillColor("#111827");

        doc.text(
          summaryLabel,
          left,
          headerTop + 121,
          {
            width: usableWidth,
            align: "center",
            lineBreak: false,
          }
        );

        doc.y = headerTop + 145;
      }

      // ======================================
      // HEADER TABEL PDF
      // ======================================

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

      // ======================================
      // BARIS PDF
      // ======================================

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

          drawDocumentHeader();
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

      // ======================================
      // MULAI DOKUMEN
      // ======================================

      drawDocumentHeader();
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

      // ======================================
      // FOOTER SETIAP HALAMAN
      // ======================================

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
          `SIMSARPRAS - Laporan Penghapusan Aset | Halaman ${
            pageIndex + 1
          } dari ${range.count}`,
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
