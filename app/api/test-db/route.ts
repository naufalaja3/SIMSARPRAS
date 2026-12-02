
import { prisma } from "../../../src/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await prisma.$connect();

    const result = await prisma.$queryRaw`
      SELECT DATABASE() AS database_name,
             VERSION() AS mysql_version
    `;

    return NextResponse.json({
      success: true,
      message: "Koneksi database berhasil!",
      data: result,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Koneksi database gagal.",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
