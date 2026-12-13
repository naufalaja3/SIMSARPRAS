
"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
} from "lucide-react";

import {
  approveBorrowing,
  rejectBorrowing,
} from "../actions";

type BorrowingDecisionProps = {
  borrowingId: string;
};

export default function BorrowingDecision({
  borrowingId,
}: BorrowingDecisionProps) {
  const [showRejectForm, setShowRejectForm] = useState(false);

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h2 className="font-semibold text-gray-900">
          Keputusan Petugas
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Periksa pengajuan sebelum memberikan keputusan.
        </p>
      </div>

      {!showRejectForm ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <form action={approveBorrowing} className="flex-1">
            <input
              type="hidden"
              name="borrowingId"
              value={borrowingId}
            />

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
            >
              <CheckCircle2 size={18} />
              Setujui Pengajuan
            </button>
          </form>

          <button
            type="button"
            onClick={() => setShowRejectForm(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-300 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
          >
            <XCircle size={18} />
            Tolak Pengajuan
          </button>
        </div>
      ) : (
        <form action={rejectBorrowing} className="space-y-4">
          <input
            type="hidden"
            name="borrowingId"
            value={borrowingId}
          />

          <div className="rounded-lg bg-red-50 p-3">
            <div className="flex gap-2">
              <AlertTriangle
                size={18}
                className="mt-0.5 shrink-0 text-red-600"
              />
              <p className="text-sm text-red-700">
                Tuliskan alasan penolakan agar guru mengetahui
                mengapa pengajuannya tidak disetujui.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="rejectionReason"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              Alasan Penolakan <span className="text-red-500">*</span>
            </label>

            <textarea
              id="rejectionReason"
              name="rejectionReason"
              required
              minLength={1}
              maxLength={2000}
              rows={4}
              placeholder="Contoh: Barang sedang digunakan untuk kegiatan sekolah..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
            />
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setShowRejectForm(false)}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Batal
            </button>

            <button
              type="submit"
              className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              Konfirmasi Penolakan
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
