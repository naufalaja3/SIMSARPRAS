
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

type LocationRow = {
  buildingName: string;
  buildingCode: string;
  roomName: string;
  roomCode: string;
  unit: string;
  assetCode: string;
  assetName: string;
  total: number;
  available: number;
  borrowed: number;
  damaged: number;
  maintenance: number;
  disposed: number;
};

// ==========================================
// HELPERS
// ==========================================

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

function getUnitLabel(unit: string | null) {
  switch (unit) {
    case "LABORATORIUM":
      return "Laboratorium";
    case "TU":
      return "Tata Usaha";
    case "UMUM":
      return "Umum";
    default:
      return "Seluruh Unit";
  }
}

function getUnitName(unit: string) {
  switch (unit) {
    case "LABORATORIUM":
      return "Laboratorium";
    case "TU":
      return "Tata Usaha";
    default:
      return "Umum";
  }
}

function getUnitColor(unit: string) {
  switch (unit) {
    case "LABORATORIUM":
      return "FFDBEAFE";
    case "TU":
      return "FFFEF3C7";
    default:
      return "FFE2E8F0";
  }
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

    // ========================================
    // FILTER
    // ========================================

    const search = (searchParams.get("search") ?? "").trim();
    const buildingId = (searchParams.get("buildingId") ?? "").trim();

    const rawUnit = searchParams.get("unit") ?? "";

    const validUnits = ["UMUM", "LABORATORIUM", "TU"];

    const selectedUnit = validUnits.includes(rawUnit)
      ? rawUnit
      : "";

    // Role kepala unit tidak boleh memilih unit lain.
    const effectiveUnit = managedUnit || selectedUnit || "";

    const roomWhere = {
      status: "ACTIVE" as const,

      ...(effectiveUnit
        ? {
            managementUnit: effectiveUnit as
              | "UMUM"
              | "LABORATORIUM"
              | "TU",
          }
        : {}),

      ...(buildingId
        ? {
            buildingId,
          }
        : {}),
    };

    // ========================================
    // FILTER STOK LOKASI
    // ========================================

    const stockLocationWhere = {
      roomId: {
        not: null,
      },

      room: {
        is: roomWhere,
      },

      asset: {
        is: assetScope,
      },

      ...(search
        ? {
            OR: [
              {
                asset: {
                  is: {
                    ...assetScope,
                    assetCode: {
                      contains: search,
                    },
                  },
                },
              },
              {
                asset: {
                  is: {
                    ...assetScope,
                    name: {
                      contains: search,
                    },
                  },
                },
              },
              {
                room: {
                  is: {
                    ...roomWhere,
                    name: {
                      contains: search,
                    },
                  },
                },
              },
              {
                room: {
                  is: {
                    ...roomWhere,
                    code: {
                      contains: search,
                    },
                  },
                },
              },
              {
                room: {
                  is: {
                    ...roomWhere,
                    building: {
                      is: {
                        name: {
                          contains: search,
                        },
                      },
                    },
                  },
                },
              },
              {
                room: {
                  is: {
                    ...roomWhere,
                    building: {
                      is: {
                        code: {
                          contains: search,
                        },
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
    // AMBIL DATA STOK PER LOKASI
    // ========================================

    const stockLocations =
      await prisma.assetStockLocation.findMany({
        where: stockLocationWhere,

        include: {
          room: {
            include: {
              building: {
                select: {
                  name: true,
                  code: true,
                },
              },
            },
          },

          asset: {
            select: {
              id: true,
              assetCode: true,
              name: true,
            },
          },
        },
      });

    // ========================================
    // DATA BARIS LAPORAN
    // ========================================

    const rows: LocationRow[] = stockLocations
      .filter((location) => {
        const total =
          location.availableQuantity +
          location.borrowedQuantity +
          location.damagedQuantity +
          location.maintenanceQuantity +
          location.disposedQuantity;

        return total > 0 && location.room !== null;
      })
      .map((location) => {
        const room = location.room;

        const total =
          location.availableQuantity +
          location.borrowedQuantity +
          location.damagedQuantity +
          location.maintenanceQuantity +
          location.disposedQuantity;

        return {
          buildingName: room!.building.name,
          buildingCode: room!.building.code,
          roomName: room!.name,
          roomCode: room!.code,
          unit: room!.managementUnit,
          assetCode: location.asset.assetCode,
          assetName: location.asset.name,
          total,
          available: location.availableQuantity,
          borrowed: location.borrowedQuantity,
          damaged: location.damagedQuantity,
          maintenance: location.maintenanceQuantity,
          disposed: location.disposedQuantity,
        };
      })
      .sort((a, b) => {
        const buildingCompare = a.buildingName.localeCompare(
          b.buildingName,
          "id"
        );

        if (buildingCompare !== 0) return buildingCompare;

        const roomCompare = a.roomName.localeCompare(
          b.roomName,
          "id"
        );

        if (roomCompare !== 0) return roomCompare;

        return a.assetName.localeCompare(b.assetName, "id");
      });

    // ========================================
    // RINGKASAN
    // ========================================

    const totals = rows.reduce(
      (result, row) => {
        result.total += row.total;
        result.available += row.available;
        result.borrowed += row.borrowed;
        result.damaged += row.damaged;
        result.maintenance += row.maintenance;
        result.disposed += row.disposed;

        return result;
      },
      {
        total: 0,
        available: 0,
        borrowed: 0,
        damaged: 0,
        maintenance: 0,
        disposed: 0,
      }
    );

    const uniqueRooms = new Set(
      rows.map((row) => row.roomCode)
    );

    const uniqueAssets = new Set(
      rows.map(
        (row) => `${row.roomCode}:${row.assetCode}`
      )
    );

    const unitLabel = getUnitLabel(
      effectiveUnit || null
    );

    const school = await getSchoolIdentity();

    const summaryLabel =
      `Jumlah ruangan: ${formatNumber(uniqueRooms.size)} | ` +
      `Jenis aset per ruangan: ${formatNumber(uniqueAssets.size)} | ` +
      `Total stok: ${formatNumber(totals.total)}`;

    const filterLabel = [
      `Unit: ${unitLabel}`,
      buildingId ? "Filter gedung diterapkan" : "Semua gedung",
      search ? `Pencarian: ${search}` : "Semua aset",
    ].join(" | ");

    // ========================================
    // EXPORT EXCEL
    // ========================================

    if (format === "xlsx") {
      const workbook = new ExcelJS.Workbook();

      workbook.creator = "SIMSARPRAS";
      workbook.subject = "Laporan Lokasi Aset";
      workbook.title = "Laporan Lokasi Aset";
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet(
        "Lokasi Aset",
        {
          views: [
            {
              state: "frozen",
              ySplit: 10,
            },
          ],
        }
      );

      worksheet.columns = [
        { key: "no", width: 7 },
        { key: "building", width: 25 },
        { key: "buildingCode", width: 17 },
        { key: "room", width: 25 },
        { key: "roomCode", width: 17 },
        { key: "unit", width: 20 },
        { key: "assetCode", width: 20 },
        { key: "assetName", width: 32 },
        { key: "total", width: 13 },
        { key: "available", width: 13 },
        { key: "borrowed", width: 13 },
        { key: "damaged", width: 13 },
        { key: "maintenance", width: 16 },
        { key: "disposed", width: 13 },
      ];

      // ======================================
      // HEADER IDENTITAS SEKOLAH
      // ======================================

      worksheet.mergeCells("A1:B5");
      worksheet.mergeCells("C1:N1");
      worksheet.mergeCells("C2:N2");
      worksheet.mergeCells("C3:N3");
      worksheet.mergeCells("C4:N4");
      worksheet.mergeCells("C5:N5");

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
      npsnCell.value = school.npsn
        ? `NPSN: ${school.npsn}`
        : "";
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

      worksheet.getCell("C5").value =
        "SISTEM INFORMASI SARANA DAN PRASARANA";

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
        worksheet.getRow(row).height =
          row === 3 ? 24 : 20;
      }

      if (school.logo) {
        const imageId = workbook.addImage({
          buffer: school.logo.buffer as never,
          extension: school.logo.extension,
        });

        worksheet.addImage(imageId, "A1:B5");
      }

      for (let col = 1; col <= 14; col++) {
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

      worksheet.mergeCells("A7:N7");

      const titleCell = worksheet.getCell("A7");
      titleCell.value = "LAPORAN LOKASI ASET";
      titleCell.font = {
        bold: true,
        size: 15,
        color: { argb: "FFFFFFFF" },
      };
      titleCell.alignment = {
        horizontal: "center",
        vertical: "middle",
      };
      titleCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E40AF" },
      };

      worksheet.getRow(7).height = 30;

      worksheet.mergeCells("A8:N8");
      worksheet.getCell("A8").value = filterLabel;
      worksheet.getCell("A8").font = {
        bold: true,
        size: 10,
      };

      worksheet.mergeCells("A9:N9");
      worksheet.getCell("A9").value =
        `${summaryLabel} | ` +
        `Tersedia: ${formatNumber(totals.available)} | ` +
        `Dipinjam: ${formatNumber(totals.borrowed)} | ` +
        `Rusak: ${formatNumber(totals.damaged)} | ` +
        `Pemeliharaan: ${formatNumber(totals.maintenance)} | ` +
        `Dihapuskan: ${formatNumber(totals.disposed)}`;

      worksheet.getCell("A9").font = {
        size: 9,
        color: { argb: "FF475569" },
      };

      worksheet.getCell("A9").alignment = {
        vertical: "middle",
        wrapText: true,
      };

      worksheet.getRow(9).height = 30;

      // ======================================
      // HEADER TABEL
      // ======================================

      const headerRow = worksheet.getRow(10);

      headerRow.values = [
        "No.",
        "Gedung",
        "Kode Gedung",
        "Ruangan",
        "Kode Ruangan",
        "Unit",
        "Kode Aset",
        "Nama Aset",
        "Total",
        "Tersedia",
        "Dipinjam",
        "Rusak",
        "Pemeliharaan",
        "Dihapuskan",
      ];

      headerRow.height = 32;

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
          top: {
            style: "thin",
            color: { argb: "FFD1D5DB" },
          },
          bottom: {
            style: "thin",
            color: { argb: "FFD1D5DB" },
          },
          left: {
            style: "thin",
            color: { argb: "FFD1D5DB" },
          },
          right: {
            style: "thin",
            color: { argb: "FFD1D5DB" },
          },
        };
      });

      // ======================================
      // ISI TABEL
      // ======================================

      rows.forEach((row, index) => {
        const excelRow = worksheet.addRow([
          index + 1,
          row.buildingName,
          row.buildingCode,
          row.roomName,
          row.roomCode,
          getUnitName(row.unit),
          row.assetCode,
          row.assetName,
          row.total,
          row.available,
          row.borrowed,
          row.damaged,
          row.maintenance,
          row.disposed,
        ]);

        excelRow.height = 30;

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

        for (let col = 9; col <= 14; col++) {
          excelRow.getCell(col).alignment = {
            horizontal: "center",
            vertical: "middle",
          };
        }

        excelRow.getCell(6).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: {
            argb: getUnitColor(row.unit),
          },
        };

        if (index % 2 === 1) {
          excelRow.eachCell((cell, colNumber) => {
            if (colNumber !== 6) {
              cell.fill = {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: "FFF8FAFC" },
              };
            }
          });
        }
      });

      // ======================================
      // BARIS TOTAL
      // ======================================

      const totalRow = worksheet.addRow([
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "TOTAL",
        totals.total,
        totals.available,
        totals.borrowed,
        totals.damaged,
        totals.maintenance,
        totals.disposed,
      ]);

      totalRow.height = 28;

      totalRow.eachCell((cell) => {
        cell.font = {
          bold: true,
          size: 10,
          color: { argb: "FF0F172A" },
        };

        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE2E8F0" },
        };

        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
        };

        cell.border = {
          top: {
            style: "medium",
            color: { argb: "FF94A3B8" },
          },
        };
      });

      totalRow.getCell(8).alignment = {
        horizontal: "right",
        vertical: "middle",
      };

      worksheet.autoFilter = {
        from: "A10",
        to: "N10",
      };

      const buffer = await workbook.xlsx.writeBuffer();

      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            'attachment; filename="laporan-lokasi-aset.xlsx"',
          "Cache-Control": "no-store",
        },
      });
    }

    // ========================================
    // EXPORT PDF
    // ========================================

    const pdfBuffer = await new Promise<Buffer>(
      (resolve, reject) => {
        const doc = new PDFDocument({
          size: "A3",
          layout: "landscape",
          margins: {
            top: 25,
            bottom: 40,
            left: 25,
            right: 25,
          },
          bufferPages: true,
          info: {
            Title: "Laporan Lokasi Aset",
            Author: "SIMSARPRAS",
            Subject: "Laporan inventaris berdasarkan lokasi",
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
          { label: "No.", width: 28 },
          { label: "Gedung", width: 85 },
          { label: "Kode Gedung", width: 55 },
          { label: "Ruangan", width: 85 },
          { label: "Kode Ruangan", width: 58 },
          { label: "Unit", width: 72 },
          { label: "Kode Aset", width: 75 },
          { label: "Nama Aset", width: 115 },
          { label: "Total", width: 42 },
          { label: "Tersedia", width: 48 },
          { label: "Dipinjam", width: 48 },
          { label: "Rusak", width: 42 },
          { label: "Pemeliharaan", width: 60 },
          { label: "Dihapuskan", width: 55 },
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
              console.error(
                "Gagal menampilkan logo PDF:",
                error
              );
            }
          }

          const identityX = left + 65;
          const identityWidth = usableWidth - 65;

          doc.font("Helvetica-Bold");
          doc.fontSize(16);
          doc.fillColor("#0F172A");

          doc.text(
            school.schoolName,
            identityX,
            headerTop + 2,
            {
              width: identityWidth,
              align: "center",
              lineBreak: false,
              ellipsis: true,
            }
          );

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
            "LAPORAN LOKASI ASET",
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
            `SIMSARPRAS | ${filterLabel}`,
            left,
            headerTop + 94,
            {
              width: usableWidth,
              align: "center",
              lineBreak: false,
              ellipsis: true,
            }
          );

          doc.text(
            summaryLabel,
            left,
            headerTop + 107,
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
            `Total stok: ${formatNumber(totals.total)} | ` +
              `Tersedia: ${formatNumber(totals.available)} | ` +
              `Dipinjam: ${formatNumber(totals.borrowed)} | ` +
              `Rusak: ${formatNumber(totals.damaged)} | ` +
              `Pemeliharaan: ${formatNumber(totals.maintenance)} | ` +
              `Dihapuskan: ${formatNumber(totals.disposed)}`,
            left,
            headerTop + 120,
            {
              width: usableWidth,
              align: "center",
              lineBreak: false,
              ellipsis: true,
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
              x + 2,
              y + 8,
              {
                width: column.width - 4,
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
          const fontSize = 7;
          const padding = 4;

          doc.font("Helvetica");
          doc.fontSize(fontSize);

          const heights = values.map(
            (value, index) =>
              doc.heightOfString(value || "-", {
                width: columns[index].width - padding * 2,
                align:
                  index === 0 || index >= 8
                    ? "center"
                    : "left",
              })
          );

          const rowHeight = Math.max(
            22,
            ...heights.map(
              (height) => height + padding * 2
            )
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
          doc.rect(
            left,
            y,
            usableWidth,
            rowHeight
          ).fill();

          doc.strokeColor("#E2E8F0");
          doc.lineWidth(0.4);
          doc.rect(
            left,
            y,
            usableWidth,
            rowHeight
          ).stroke();

          doc.font("Helvetica");
          doc.fontSize(fontSize);
          doc.fillColor("#111827");

          values.forEach((value, index) => {
            doc.text(
              value || "-",
              x + padding,
              y + padding,
              {
                width:
                  columns[index].width - padding * 2,
                height: rowHeight - padding * 2,
                align:
                  index === 0 || index >= 8
                    ? "center"
                    : "left",
                lineBreak: true,
              }
            );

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
            row.buildingName,
            row.buildingCode,
            row.roomName,
            row.roomCode,
            getUnitName(row.unit),
            row.assetCode,
            row.assetName,
            formatNumber(row.total),
            formatNumber(row.available),
            formatNumber(row.borrowed),
            formatNumber(row.damaged),
            formatNumber(row.maintenance),
            formatNumber(row.disposed),
          ]);
        });

        if (rows.length === 0) {
          doc.moveDown(2);
          doc.font("Helvetica");
          doc.fontSize(10);
          doc.fillColor("#64748B");

          doc.text(
            "Tidak ada data lokasi aset.",
            {
              align: "center",
            }
          );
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
            `SIMSARPRAS - Laporan Lokasi Aset | ` +
              `Halaman ${pageIndex + 1} dari ${range.count}`,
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
      }
    );

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition":
          'attachment; filename="laporan-lokasi-aset.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("LOCATION REPORT EXPORT ERROR:", error);

    return Response.json(
      {
        message: "Gagal membuat laporan lokasi aset.",
      },
      {
        status: 500,
      }
    );
  }
}
