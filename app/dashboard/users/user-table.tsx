"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Search, RotateCcw } from "lucide-react";

import type { UserRole } from "@/src/generated/prisma/enums";

import UserStatusButton from "@/src/components/dashboard/users/user-status-button";
import DeleteUserButton from "@/src/components/dashboard/users/delete-user-button";

type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
};

const roleLabels: Record<UserRole, string> = {
  WAKASEK_SARPRAS: "Wakil Kepala Sekolah Sarpras",
  KEPALA_LAB: "Kepala Laboratorium",
  KEPALA_TU: "Kepala Tata Usaha",

  // Role lama untuk kompatibilitas data historis
  ADMIN: "Administrator (Role Lama)",
  SARPRAS: "Petugas Sarpras (Role Lama)",
  TEACHER: "Guru / Staff (Nonaktif)",
  PRINCIPAL: "Kepala Sekolah (Nonaktif)",
};

export default function UsersTable({
  users,
  currentUserId,
}: {
  users: User[];
  currentUserId: string;
}) {
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("ALL");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [currentPage, setCurrentPage] = useState(1);

const itemsPerPage = 10;

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const keyword = search.toLowerCase().trim();

      const matchesSearch =
        user.name.toLowerCase().includes(keyword) ||
        user.username.toLowerCase().includes(keyword) ||
        user.email.toLowerCase().includes(keyword);

      const matchesRole =
        roleFilter === "ALL" || user.role === roleFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && user.isActive) ||
        (statusFilter === "INACTIVE" && !user.isActive);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);

const paginatedUsers = filteredUsers.slice(
  (currentPage - 1) * itemsPerPage,
  currentPage * itemsPerPage
);

const startIndex =
  filteredUsers.length === 0
    ? 0
    : (currentPage - 1) * itemsPerPage + 1;

const endIndex = Math.min(
  currentPage * itemsPerPage,
  filteredUsers.length
);

  function resetFilters() {
  setSearch("");
  setRoleFilter("ALL");
  setStatusFilter("ALL");
  setCurrentPage(1);
}

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="border-b border-slate-200 p-6">
        <h2 className="font-bold text-slate-800">
          Daftar Pengguna
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Cari dan kelola seluruh akun yang terdaftar dalam sistem.
        </p>
      </div>

      {/* Search dan Filter */}
      <div className="grid gap-4 border-b border-slate-200 p-6 md:grid-cols-2 xl:grid-cols-4">
        <div className="relative xl:col-span-2">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => {
            setSearch(event.target.value);
            setCurrentPage(1);
            }}
            placeholder="Cari nama, username, atau email..."
            className="w-full rounded-lg border border-sonClate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <select
            value={roleFilter}
            onChange={(event) => {
            setRoleFilter(event.target.value);
            setCurrentPage(1);
            }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="ALL">Semua Role</option>
          <option value="ADMIN">Administrator</option>
          <option value="SARPRAS">Petugas Sarpras</option>
          <option value="TEACHER">Guru / Staff</option>
          <option value="PRINCIPAL">Kepala Sekolah</option>
        </select>

        <select
            value={statusFilter}
            onChange={(event) => {
            setStatusFilter(event.target.value);
            setCurrentPage(1);
            }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">Aktif</option>
          <option value="INACTIVE">Nonaktif</option>
        </select>

        <div className="flex items-center justify-between gap-3 md:col-span-2 xl:col-span-4">
          <p className="text-sm text-slate-500">
            Menampilkan{" "}
            <span className="font-semibold text-slate-800">
              {filteredUsers.length}
            </span>{" "}
            dari {users.length} pengguna
          </p>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            <RotateCcw size={14} />
            Reset Filter
          </button>
        </div>
      </div>

      {/* Tabel */}
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-left text-sm">
            <colgroup>
                <col className="w-[16%]" />
                <col className="w-[11%]" />
                <col className="w-[19%]" />
                <col className="w-[13%]" />
                <col className="w-[10%]" />
                <col className="w-[13%]" />
                <col className="w-[18%]" />
            </colgroup>
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-6 py-4">Pengguna</th>
              <th className="px-6 py-4">Username</th>
              <th className="px-6 py-4">Email</th>
              <th className="px-6 py-4">Role</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Terdaftar</th>
              <th className="px-6 py-4">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {paginatedUsers.map((user) => (
              <tr
                key={user.id}
                className="transition hover:bg-slate-50"
              >
                <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-800">
                  {user.name}
                </td>

                <td className="px-6 py-4 text-slate-600">
                  {user.username}
                </td>

                <td className="px-6 py-4 text-slate-600">
                  {user.email}
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                  {roleLabels[user.role]}
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      user.isActive
                        ? "bg-green-100 text-green-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {user.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </td>

                <td className="whitespace-nowrap px-6 py-4 text-slate-500">
                  {new Date(user.createdAt).toLocaleDateString(
                    "id-ID",
                    {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      timeZone: "Asia/Jakarta",
                    }
                  )}
                </td>

                
                <td className="px-4 py-4">
                <div className="grid min-w-[190px] grid-cols-2 gap-2">
                    {/* Tombol Detail */}
                    <Link
                    href={`/dashboard/users/${user.id}`}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-2 py-2 text-xs font-medium text-black transition hover:bg-slate-50"
                    >
                    Detail
                    </Link>

                    {/* Tombol Edit */}
                    <Link
                    href={`/dashboard/users/${user.id}/edit`}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-blue-200 px-2 py-2 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
                    >
                    <Pencil size={13} />
                    Edit
                    </Link>

                    {/* Tombol Hapus */}
                    <div className="w-full [&_form]:w-full [&_button]:w-full [&_button]:justify-center">
                    <DeleteUserButton
                        userId={user.id}
                        userName={user.name}
                    />
                    </div>

                    {/* Tombol Aktifkan / Nonaktifkan */}
                    <div className="w-full [&_form]:w-full [&_button]:w-full [&_button]:justify-center">
                    <UserStatusButton
                        userId={user.id}
                        isActive={user.isActive}
                        isCurrentUser={user.id === currentUserId}
                    />
                    </div>
                </div>
                </td>

              </tr>
            ))}

            {filteredUsers.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-6 py-12 text-center text-slate-500"
                >
                  {users.length === 0
                    ? "Belum ada pengguna terdaftar."
                    : "Tidak ada pengguna yang sesuai dengan pencarian atau filter."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {/* Pagination */}
        <div className="flex flex-col gap-4 border-t border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
            Menampilkan{" "}
            <span className="font-semibold text-slate-800">
            {startIndex}-{endIndex}
            </span>{" "}
            dari{" "}
            <span className="font-semibold text-slate-800">
            {filteredUsers.length}
            </span>{" "}
            pengguna
        </p>

        <div className="flex items-center gap-2">
            <button
            type="button"
            onClick={() => setCurrentPage((page) => page - 1)}
            disabled={currentPage <= 1}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
            Sebelumnya
            </button>

            <span className="px-3 text-sm font-medium text-slate-700">
            {currentPage} / {Math.max(totalPages, 1)}
            </span>

            <button
            type="button"
            onClick={() => setCurrentPage((page) => page + 1)}
            disabled={currentPage >= totalPages}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
            Berikutnya
            </button>
        </div>
        </div>
    </section>
  );
}
