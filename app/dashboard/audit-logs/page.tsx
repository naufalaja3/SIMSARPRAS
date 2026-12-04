import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/src/auth";
import { prisma } from "@/src/lib/prisma";
import { connection } from "next/server";
type AuditLogsPageProps = {
  searchParams: Promise<{
    q?: string;
    action?: string;
  }>;
};

async function AuditLogsContent({
  searchParams,
}: AuditLogsPageProps) {
  // ==========================================
  // 1. AUTENTIKASI DAN OTORISASI ADMIN
  // ==========================================

  await connection();

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const currentUser = await prisma.user.findUnique({
    where: {
      id: session.user.id,
    },
    select: {
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (
    !currentUser ||
    currentUser.role !== "ADMIN" ||
    !currentUser.isActive ||
    currentUser.deletedAt !== null
  ) {
    redirect("/dashboard");
  }

  // ==========================================
  // 2. PARAMETER PENCARIAN DAN FILTER
  // ==========================================

  const params = await searchParams;

  const search = params.q?.trim() ?? "";
  const selectedAction = params.action ?? "";

  const allowedActions = [
    "CREATE",
    "UPDATE",
    "DELETE",
    "ACTIVATE",
    "DEACTIVATE",
  ];

  const actionFilter = allowedActions.includes(selectedAction)
    ? selectedAction
    : "";

  const where = {
    ...(actionFilter
      ? {
          action: actionFilter,
        }
      : {}),

    ...(search
      ? {
          OR: [
            {
              entityId: {
                contains: search,
              },
            },
            {
              user: {
                is: {
                  name: {
                    contains: search,
                  },
                },
              },
            },
            {
              user: {
                is: {
                  username: {
                    contains: search,
                  },
                },
              },
            },
          ],
        }
      : {}),
  };

  // ==========================================
  // 3. MENGAMBIL DATA AUDIT LOG
  // ==========================================

  const auditLogs = await prisma.auditLog.findMany({
    where,
    orderBy: {
      createdAt: "desc",
    },
    take: 50,
    include: {
      user: {
        select: {
          name: true,
          username: true,
          role: true,
        },
      },
    },
  });

  // ==========================================
  // 4. STATISTIK AUDIT LOG
  // ==========================================

  const totalLogs = await prisma.auditLog.count();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todayLogs = await prisma.auditLog.count({
    where: {
      createdAt: {
        gte: todayStart,
      },
    },
  });

  // ==========================================
  // 5. LABEL AKTIVITAS
  // ==========================================

  const actionLabels: Record<string, string> = {
    CREATE: "Membuat Data",
    UPDATE: "Mengubah Data",
    DELETE: "Menghapus Data",
    ACTIVATE: "Mengaktifkan Akun",
    DEACTIVATE: "Menonaktifkan Akun",
  };

  // ==========================================
  // 6. TAMPILAN HALAMAN AUDIT LOG
  // ==========================================

  return (
    <div className="space-y-6">
      {/* HEADER HALAMAN */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Riwayat Aktivitas
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Pantau seluruh aktivitas pengguna dalam sistem SIMSARPRAS.
        </p>
      </div>

      {/* STATISTIK */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">
            Total Aktivitas
          </p>

          <h2 className="mt-2 text-3xl font-bold text-slate-800">
            {totalLogs}
          </h2>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-slate-500">
            Aktivitas Hari Ini
          </p>

          <h2 className="mt-2 text-3xl font-bold text-slate-800">
            {todayLogs}
          </h2>
        </div>
      </div>

      {/* PENCARIAN DAN FILTER */}
      <form
        action="/dashboard/audit-logs"
        method="GET"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row"
      >
        <input
          type="text"
          name="q"
          defaultValue={search}
          placeholder="Cari nama pengguna atau ID data..."
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <select
          name="action"
          defaultValue={actionFilter}
          className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-700 outline-none transition focus:border-blue-500"
        >
          <option value="">
            Semua Aktivitas
          </option>

          <option value="CREATE">
            Membuat Data
          </option>

          <option value="UPDATE">
            Mengubah Data
          </option>

          <option value="DELETE">
            Menghapus Data
          </option>

          <option value="ACTIVATE">
            Mengaktifkan Akun
          </option>

          <option value="DEACTIVATE">
            Menonaktifkan Akun
          </option>
        </select>

        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
        >
          Cari
        </button>

        <a
          href="/dashboard/audit-logs"
          className="rounded-lg border border-slate-300 px-5 py-2.5 text-center text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
        >
          Reset
        </a>
      </form>

      {/* TABEL RIWAYAT AKTIVITAS */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800">
            Daftar Aktivitas Terbaru
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Menampilkan maksimal 50 aktivitas terakhir.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4">Waktu</th>
                <th className="px-5 py-4">Pengguna</th>
                <th className="px-5 py-4">Aktivitas</th>
                <th className="px-5 py-4">Jenis Data</th>
                <th className="px-5 py-4">ID Data</th>
                <th className="px-5 py-4">Detail</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    Tidak ada aktivitas yang ditemukan.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="transition hover:bg-slate-50"
                  >
                    {/* WAKTU */}
                    <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                      {new Intl.DateTimeFormat("id-ID", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(log.createdAt)}
                    </td>

                    {/* PENGGUNA */}
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-800">
                        {log.user?.name ?? "Pengguna Dihapus"}
                      </p>

                      <p className="text-xs text-slate-500">
                        {log.user?.role ?? "Tidak tersedia"}
                      </p>
                    </td>

                    {/* AKTIVITAS */}
                    <td className="px-5 py-4">
                      <span className="whitespace-nowrap rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        {actionLabels[log.action] ?? log.action}
                      </span>
                    </td>

                    {/* JENIS DATA */}
                    <td className="px-5 py-4 text-slate-600">
                      {log.entityType}
                    </td>

                    {/* ID DATA */}
                    <td className="max-w-48 truncate px-5 py-4 font-mono text-xs text-slate-500">
                      {log.entityId}
                    </td>
                    <td className="px-5 py-4">
                    <Link
                        href={`/dashboard/audit-logs/${log.id}`}
                        className="inline-flex items-center rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                        Lihat Detail
                    </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 7. HALAMAN UTAMA DENGAN SUSPENSE
// ==========================================

export default function AuditLogsPage({
  searchParams,
}: AuditLogsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-500">
            Memuat riwayat aktivitas...
          </p>
        </div>
      }
    >
      <AuditLogsContent searchParams={searchParams} />
    </Suspense>
  );
}
