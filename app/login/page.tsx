
"use client";

import { useEffect, useState, FormEvent } from "react";
import { getSchoolLogoUrl } from "@/app/dashboard/settings/action";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Boxes,
  Building2,
  ClipboardCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  ArrowRight,
  ShieldCheck,
  Package,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getSchoolLogoUrl()
      .then((url) => {
        if (active) {
          setLogoUrl(url);
        }
      })
      .catch(() => {
        if (active) {
          setLogoUrl(null);
        }
      });

    return () => {
      active = false;
    };
  }, []);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
        callbackUrl: "/dashboard",
      });

      if (!result || result.error) {
        setError("Username atau password salah.");
        setLoading(false);
        return;
      }

      router.push(result.url || "/dashboard");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan. Silakan coba kembali.");
      setLoading(false);
    }
  }

  return (
    <main className="h-dvh overflow-hidden bg-white lg:grid lg:grid-cols-2">

      {/* BAGIAN KIRI */}
      <section className="relative hidden min-h-screen overflow-hidden bg-[#0B1F42] px-12 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-20">

        {/* Dekorasi background */}
        <div className="pointer-events-none absolute -right-40 -top-40 h-[500px] w-[500px] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-20 -top-20 h-[350px] w-[350px] rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-48 -left-32 h-[500px] w-[500px] rounded-full bg-blue-500/10 blur-3xl" />

        {/* BRAND */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-white shadow-lg shadow-blue-900/30">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt="Logo SMK"
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <Boxes
              size={27}
              strokeWidth={2.2}
              className="text-blue-700"
            />
          )}
        </div>

          <div>
            <h1 className="text-xl font-bold tracking-wide">
              SIMSARPRAS
            </h1>
            <p className="text-xs text-blue-200">
              Manajemen Sarana dan Prasarana
            </p>
          </div>
        </div>

        {/* KONTEN UTAMA */}
        <div className="relative z-10 max-w-xl py-12">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-400/10 px-4 py-2 text-xs font-medium text-blue-100">
            <ShieldCheck size={15} />
            Sistem Informasi Manajemen Sekolah
          </div>

          <h2 className="text-4xl font-bold leading-[1.2] tracking-tight xl:text-5xl">
            Kelola Sarana dan Prasarana
            <span className="mt-2 block text-blue-400">
              Lebih Mudah dan Terintegrasi.
            </span>
          </h2>

          <p className="mt-6 max-w-lg text-base leading-8 text-blue-100/75">
            Platform pengelolaan inventaris sekolah untuk
            memantau aset, mengelola peminjaman, mencatat
            pemeliharaan, dan mengawasi distribusi barang
            dalam satu sistem.
          </p>

          {/* ILUSTRASI DASHBOARD */}
          <div className="relative mt-12 max-w-lg">
            <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-5 shadow-2xl shadow-black/20 backdrop-blur-sm">

              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-xs text-blue-200/70">
                    SIMSARPRAS DASHBOARD
                  </p>
                  <p className="mt-1 font-semibold">
                    Ringkasan Pengelolaan
                  </p>
                </div>

                <div className="rounded-lg bg-blue-400/15 p-2 text-blue-300">
                  <Building2 size={21} />
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.05] p-4">
                  <div className="flex items-center justify-between">
                    <Package size={19} className="text-blue-300" />
                    <span className="text-[10px] text-blue-200/60">
                      INVENTARIS
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-semibold">
                    Data Aset
                  </p>
                  <p className="mt-1 text-xs text-blue-100/60">
                    Terorganisasi
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.05] p-4">
                  <div className="flex items-center justify-between">
                    <ClipboardCheck size={19} className="text-emerald-300" />
                    <span className="text-[10px] text-blue-200/60">
                      MONITORING
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-semibold">
                    Aktivitas
                  </p>
                  <p className="mt-1 text-xs text-blue-100/60">
                    Tercatat sistem
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.05] p-4">
                <div className="rounded-lg bg-emerald-400/10 p-2 text-emerald-300">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <p className="text-sm font-semibold">
                    Pengelolaan Terintegrasi
                  </p>
                  <p className="mt-1 text-xs text-blue-100/60">
                    Informasi tersimpan dalam satu platform.
                  </p>
                </div>
              </div>
            </div>

            <div className="absolute -bottom-5 -right-5 -z-10 h-full w-full rounded-2xl border border-blue-400/20" />
          </div>
        </div>

        {/* FOOTER KIRI */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-blue-200/60">
          <p>SIMSARPRAS © 2026</p>
          <p>Digitalisasi Manajemen Sekolah</p>
        </div>
      </section>

      {/* BAGIAN KANAN */}
      <section className="relative flex min-h-screen items-center justify-center bg-[#F8FAFC] px-5 py-10 sm:px-10 lg:bg-white xl:px-20">

        <div className="w-full max-w-md">

          {/* BRAND MOBILE */}
          <div className="mb-12 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt="Logo SMK"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <Boxes
                size={24}
                className="text-[#0B1F42]"
              />
            )}
          </div>

            <div>
              <h1 className="text-lg font-bold tracking-wide text-[#0B1F42]">
                SIMSARPRAS
              </h1>
              <p className="text-xs text-slate-500">
                Manajemen Sarana dan Prasarana
              </p>
            </div>
          </div>

          {/* JUDUL LOGIN */}
          <div className="mb-9">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
              <LockKeyhole size={23} />
            </div>

            <p className="mb-2 text-sm font-semibold tracking-wide text-blue-700">
              SELAMAT DATANG KEMBALI
            </p>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Masuk ke Akun
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-500">
              Silakan masuk menggunakan akun yang telah
              terdaftar untuk mengakses sistem SIMSARPRAS.
            </p>
          </div>

          {/* FORM LOGIN */}
          <form onSubmit={handleSubmit} className="space-y-5">

            {/* USERNAME */}
            <div>
              <label
                htmlFor="username"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Username atau Email
              </label>

              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username atau email"
                autoComplete="username"
                required
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
              />
            </div>

            {/* PASSWORD */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Password
                </label>
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-blue-700"
                >
                  {showPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {/* ERROR */}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                <ShieldCheck size={18} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {/* TOMBOL MASUK */}
            <button
              type="submit"
              disabled={loading}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F42] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/10 transition hover:bg-blue-900 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Memproses...
                </>
              ) : (
                <>
                  Masuk ke Sistem
                  <ArrowRight
                    size={18}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </>
              )}
            </button>
          </form>

          {/* FOOTER */}
          <div className="mt-10 border-t border-slate-200 pt-6">
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              <ShieldCheck size={15} />
              Akses sistem hanya untuk pengguna terdaftar.
            </div>

            <p className="mt-5 text-center text-xs text-slate-400">
              SIMSARPRAS © 2026. All rights reserved.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
