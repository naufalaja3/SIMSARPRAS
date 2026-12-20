import type { ReactNode } from "react";
import SchoolLogoInput from "./school-logo-input";
import {
  UserRound,
  AtSign,
  Mail,
  LockKeyhole,
  Building2,
  GraduationCap,
  Phone,
  MapPin,
  ImagePlus,
  ShieldCheck,
  Info,
  Save,
} from "lucide-react";

import {
  updateAccountProfile,
  changeAccountPassword,
  updateSchoolSettings,
} from "./action";

type SettingsUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
};

type SchoolSettingData = {
  schoolName: string;
  npsn: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoUrl: string | null;
  academicYear: string | null;
};

type SettingsFormProps = {
  user: SettingsUser;
  schoolSetting: SchoolSettingData | null;
  isWakasek: boolean;
};

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white py-3 px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

const inputWithIconClass =
  "w-full rounded-xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

function SectionHeader({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
        {icon}
      </div>

      <div>
        <h2 className="font-semibold text-slate-800">
          {title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );
}

function SaveButton({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-end border-t border-slate-100 px-6 py-5">
      <button
        type="submit"
        className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
      >
        <Save size={17} />
        {children}
      </button>
    </div>
  );
}

export default function SettingsForm({
  user,
  schoolSetting,
  isWakasek,
}: SettingsFormProps) {
  return (
    <div className="space-y-6">
      {/* ===================================== */}
      {/* IDENTITAS SEKOLAH */}
      {/* ===================================== */}

      {isWakasek && (
        <form
        action={updateSchoolSettings}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <SectionHeader
            icon={<Building2 size={20} />}
            title="Identitas Sekolah"
            description="Kelola informasi utama sekolah yang digunakan sistem."
          />

          <div className="space-y-6 p-6">
            {/* Logo Sekolah */}
            <div className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
                Logo Sekolah
            </label>

            <SchoolLogoInput
                currentLogoUrl={schoolSetting?.logoUrl ?? null}
            />

            {schoolSetting?.logoUrl && (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-red-600">
                <input
                    type="checkbox"
                    name="removeLogo"
                    value="true"
                    className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                />
                Hapus logo saat ini
                </label>
            )}
            </div>

            <div className="border-t border-slate-100" />

            {/* Nama dan NPSN */}
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <label
                  htmlFor="schoolName"
                  className="block text-sm font-medium text-slate-700"
                >
                  Nama Sekolah
                  <span className="ml-1 text-red-500">*</span>
                </label>

                <div className="relative">
                  <Building2
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="schoolName"
                    type="text"
                    name="schoolName"
                    required
                    maxLength={200}
                    defaultValue={schoolSetting?.schoolName ?? ""}
                    placeholder="Masukkan nama sekolah"
                    className={inputWithIconClass}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="npsn"
                  className="block text-sm font-medium text-slate-700"
                >
                  NPSN
                </label>

                <input
                  id="npsn"
                  type="text"
                  name="npsn"
                  maxLength={20}
                  defaultValue={schoolSetting?.npsn ?? ""}
                  placeholder="Nomor Pokok Sekolah Nasional"
                  className={inputClass}
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="academicYear"
                  className="block text-sm font-medium text-slate-700"
                >
                  Tahun Ajaran
                </label>

                <div className="relative">
                  <GraduationCap
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="academicYear"
                    type="text"
                    name="academicYear"
                    maxLength={20}
                    defaultValue={schoolSetting?.academicYear ?? ""}
                    placeholder="Contoh: 2026/2027"
                    pattern="[0-9]{4}/[0-9]{4}"
                    className={inputWithIconClass}
                  />
                </div>
              </div>
            </div>

            {/* Alamat */}
            <div className="space-y-2">
              <label
                htmlFor="address"
                className="block text-sm font-medium text-slate-700"
              >
                Alamat Sekolah
              </label>

              <div className="relative">
                <MapPin
                  size={17}
                  className="absolute left-3.5 top-3.5 text-slate-400"
                />
                <textarea
                  id="address"
                  name="address"
                  rows={3}
                  maxLength={5000}
                  defaultValue={schoolSetting?.address ?? ""}
                  placeholder="Masukkan alamat lengkap sekolah"
                  className={`${inputWithIconClass} min-h-28 resize-y`}
                />
              </div>
            </div>

            {/* Kontak */}
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-slate-700"
                >
                  Nomor Telepon
                </label>

                <div className="relative">
                  <Phone
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="phone"
                    type="tel"
                    name="phone"
                    maxLength={30}
                    defaultValue={schoolSetting?.phone ?? ""}
                    placeholder="Nomor telepon sekolah"
                    className={inputWithIconClass}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="schoolEmail"
                  className="block text-sm font-medium text-slate-700"
                >
                  Email Sekolah
                </label>

                <div className="relative">
                  <Mail
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="schoolEmail"
                    type="email"
                    name="email"
                    maxLength={150}
                    defaultValue={schoolSetting?.email ?? ""}
                    placeholder="email@sekolah.sch.id"
                    className={inputWithIconClass}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <Info
                  size={17}
                  className="mt-0.5 shrink-0 text-blue-600"
                />
                <p className="text-xs leading-relaxed text-blue-800">
                  Informasi ini merupakan identitas utama sekolah
                  dalam SIMSARPRAS. Pastikan data yang dimasukkan
                  sudah benar.
                </p>
              </div>
            </div>
          </div>

          <SaveButton>
            Simpan Identitas Sekolah
          </SaveButton>
        </form>
      )}

      {/* ===================================== */}
      {/* PROFIL AKUN */}
      {/* ===================================== */}

      <form
        action={updateAccountProfile}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <SectionHeader
          icon={<UserRound size={20} />}
          title="Profil Akun"
          description="Perbarui informasi akun yang digunakan untuk masuk ke sistem."
        />

        <div className="grid gap-5 p-6 md:grid-cols-2">
          {/* Nama */}
          <div className="space-y-2">
            <label
              htmlFor="name"
              className="block text-sm font-medium text-slate-700"
            >
              Nama Lengkap
              <span className="ml-1 text-red-500">*</span>
            </label>

            <div className="relative">
              <UserRound
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="name"
                type="text"
                name="name"
                required
                maxLength={150}
                defaultValue={user.name}
                placeholder="Masukkan nama lengkap"
                className={inputWithIconClass}
              />
            </div>
          </div>

          {/* Username */}
          <div className="space-y-2">
            <label
              htmlFor="username"
              className="block text-sm font-medium text-slate-700"
            >
              Username
              <span className="ml-1 text-red-500">*</span>
            </label>

            <div className="relative">
              <AtSign
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="username"
                type="text"
                name="username"
                required
                maxLength={50}
                defaultValue={user.username}
                placeholder="Masukkan username"
                className={inputWithIconClass}
              />
            </div>
          </div>

          {/* Email */}
          <div className="space-y-2 md:col-span-2">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700"
            >
              Alamat Email
              <span className="ml-1 text-red-500">*</span>
            </label>

            <div className="relative">
              <Mail
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="email"
                type="email"
                name="email"
                required
                maxLength={150}
                defaultValue={user.email}
                placeholder="nama@email.com"
                className={inputWithIconClass}
              />
            </div>
          </div>

          {/* Role */}
          <div className="space-y-2 md:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Role Pengguna
            </label>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <ShieldCheck
                size={18}
                className="shrink-0 text-slate-500"
              />
              <span className="text-sm font-medium text-slate-700">
                {user.role === "WAKASEK_SARPRAS"
                  ? "Wakasek Sarpras"
                  : user.role === "KEPALA_LAB"
                    ? "Kepala Laboratorium"
                    : "Kepala Tata Usaha"}
              </span>
              <span className="ml-auto text-xs text-slate-400">
                Tidak dapat diubah di sini
              </span>
            </div>
          </div>
        </div>

        <SaveButton>
          Simpan Profil
        </SaveButton>
      </form>

      {/* ===================================== */}
      {/* KEAMANAN AKUN */}
      {/* ===================================== */}

      <form
        action={changeAccountPassword}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <SectionHeader
          icon={<LockKeyhole size={20} />}
          title="Keamanan Akun"
          description="Ganti password untuk menjaga keamanan akun."
        />

        <div className="space-y-5 p-6">
          {/* Password saat ini */}
          <div className="space-y-2">
            <label
              htmlFor="currentPassword"
              className="block text-sm font-medium text-slate-700"
            >
              Password Saat Ini
              <span className="ml-1 text-red-500">*</span>
            </label>

            <div className="relative">
              <LockKeyhole
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="currentPassword"
                type="password"
                name="currentPassword"
                required
                autoComplete="current-password"
                placeholder="Masukkan password saat ini"
                className={inputWithIconClass}
              />
            </div>
          </div>

          {/* Password baru */}
          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-slate-700"
              >
                Password Baru
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="newPassword"
                  type="password"
                  name="newPassword"
                  required
                  minLength={8}
                  maxLength={100}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className={inputWithIconClass}
                />
              </div>
            </div>

            {/* Konfirmasi */}
            <div className="space-y-2">
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-slate-700"
              >
                Konfirmasi Password Baru
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <LockKeyhole
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="confirmPassword"
                  type="password"
                  name="confirmPassword"
                  required
                  minLength={8}
                  maxLength={100}
                  autoComplete="new-password"
                  placeholder="Ulangi password baru"
                  className={inputWithIconClass}
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-4">
            <div className="flex items-start gap-2.5">
              <Info
                size={17}
                className="mt-0.5 shrink-0 text-amber-600"
              />
              <p className="text-xs leading-relaxed text-amber-800">
                Password minimal 8 karakter. Pastikan password
                baru mudah kamu ingat dan tidak digunakan bersama
                orang lain.
              </p>
            </div>
          </div>
        </div>

        <SaveButton>
          Perbarui Password
        </SaveButton>
      </form>
    </div>
  );
}
