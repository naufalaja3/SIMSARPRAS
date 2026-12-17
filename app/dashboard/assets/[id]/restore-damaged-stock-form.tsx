
"use client";

import { useState } from "react";
import { Wrench, CheckCircle } from "lucide-react";
import { restoreDamagedStock } from "../actions";

type MaintenanceReportOption = {
  id: string;
  reportCode: string;
  description: string;
  quantity: number;
  restoredQuantity: number;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
};

type RestoreDamagedStockFormProps = {
  assetId: string;
  damagedQuantity: number;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  maintenanceReports: MaintenanceReportOption[];
};

const severityLabels: Record<string, string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
  CRITICAL: "Kritis",
};

export default function RestoreDamagedStockForm({
  assetId,
  damagedQuantity,
  trackingType,
  maintenanceReports,
}: RestoreDamagedStockFormProps) {
  const isIndividual = trackingType === "INDIVIDUAL";

  const [reportId, setReportId] = useState(
    maintenanceReports[0]?.id ?? ""
  );

  const [quantity, setQuantity] = useState("1");

  if (damagedQuantity <= 0 || maintenanceReports.length === 0) {
    return null;
  }

  const selectedReport = maintenanceReports.find(
    (report) => report.id === reportId
  );

  const remainingReportQuantity = selectedReport
    ? selectedReport.quantity - selectedReport.restoredQuantity
    : 0;

  const maxQuantity = Math.min(
    damagedQuantity,
    remainingReportQuantity
  );

  const parsedQuantity = Number(quantity);

  const isValid =
    !!selectedReport &&
    Number.isSafeInteger(parsedQuantity) &&
    parsedQuantity >= 1 &&
    parsedQuantity <= maxQuantity &&
    (!isIndividual || parsedQuantity === 1);

  return (
    <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-5">
      <div className="flex items-start gap-3">
        <Wrench className="mt-0.5 text-yellow-700" size={21} />

        <div>
          <h3 className="font-semibold text-gray-900">
            Pemulihan Barang Rusak
          </h3>

          <p className="mt-1 text-sm text-gray-600">
            {isIndividual
              ? "Barang per item hanya dapat dipulihkan satu unit."
              : "Pilih laporan kerusakan dan masukkan jumlah barang yang berhasil diperbaiki."}
          </p>
        </div>
      </div>

      <form action={restoreDamagedStock} className="mt-4 space-y-4">
        <input type="hidden" name="assetId" value={assetId} />

        <div>
          <label
            htmlFor="maintenanceReportId"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Laporan Kerusakan
          </label>

          <select
            id="maintenanceReportId"
            name="maintenanceReportId"
            required
            value={reportId}
            onChange={(event) => {
              setReportId(event.target.value);
              setQuantity("1");
            }}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            {maintenanceReports.map((report) => {
              const remaining =
                report.quantity - report.restoredQuantity;

              return (
                <option key={report.id} value={report.id}>
                  {report.reportCode} — {severityLabels[report.severity]} — Sisa {remaining} unit
                </option>
              );
            })}
          </select>
        </div>

        {selectedReport && (
          <div className="rounded-lg border border-yellow-200 bg-white p-3">
            <p className="text-sm font-semibold text-gray-900">
              {selectedReport.reportCode}
            </p>

            <p className="mt-1 text-sm text-gray-600">
              {selectedReport.description}
            </p>

            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-gray-500">Jumlah dilaporkan</p>
                <p className="font-semibold text-gray-900">
                  {selectedReport.quantity} unit
                </p>
              </div>

              <div>
                <p className="text-gray-500">Sudah dipulihkan</p>
                <p className="font-semibold text-green-700">
                  {selectedReport.restoredQuantity} unit
                </p>
              </div>

              <div className="col-span-2">
                <p className="text-gray-500">Sisa belum dipulihkan</p>
                <p className="font-semibold text-red-700">
                  {remainingReportQuantity} unit
                </p>
              </div>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="restoreQuantity"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Jumlah barang yang berhasil diperbaiki
          </label>

          {isIndividual ? (
            <>
              <input type="hidden" name="quantity" value="1" />

              <div className="w-full rounded-lg border border-gray-300 bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-900">
                1 unit
              </div>
            </>
          ) : (
            <input
              id="restoreQuantity"
              name="quantity"
              type="number"
              min={1}
              max={maxQuantity}
              step={1}
              required
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          )}

          <p className="mt-1 text-xs text-gray-500">
            {isIndividual
              ? "Pemulihan aset per barang selalu dihitung satu unit."
              : `Maksimal ${maxQuantity} unit berdasarkan stok rusak dan sisa laporan.`}
          </p>
        </div>

        <button
          type="submit"
          disabled={!isValid}
          className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCircle size={17} />
          Pulihkan Menjadi Baik
        </button>
      </form>
    </div>
  );
}
