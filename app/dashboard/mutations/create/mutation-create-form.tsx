
"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Package,
  ArrowLeftRight,
  Send,
  LoaderCircle,
} from "lucide-react";

import { createMutation } from "../actions";

type FormAsset = {
  id: string;
  assetCode: string;
  name: string;
  trackingType: "INDIVIDUAL" | "QUANTITY";
  stockLocations: {
    id: string;
    roomId: string | null;
    locationKey: string;
    availableQuantity: number;
    room: {
      id: string;
      name: string;
      code: string;
      buildingName: string;
    } | null;
  }[];
};

type FormRoom = {
  id: string;
  name: string;
  code: string;
  buildingName: string;
};

type FormItem = {
  id: string;
  assetId: string;
  fromRoomId: string;
  toRoomId: string;
  quantity: number;
  notes: string;
};

type Props = {
  assets: FormAsset[];
  rooms: FormRoom[];
};

function getSourceLabel(
  location: FormAsset["stockLocations"][number],
) {
  if (!location.room) {
    return "Belum ditempatkan (UNASSIGNED)";
  }

  return `${location.room.buildingName} - ${location.room.name} (${location.room.code})`;
}

export default function MutationCreateForm({
  assets,
  rooms,
}: Props) {
  const router = useRouter();

  // ID stabil antara server dan client.
  const initialId = useId();

  const [isPending, startTransition] = useTransition();

  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [mutationDate, setMutationDate] = useState(
    new Date().toLocaleDateString("en-CA"),
  );

  const [items, setItems] = useState<FormItem[]>(() => {
    const firstAsset = assets[0];
    const firstLocation = firstAsset?.stockLocations[0];

    if (!firstAsset || !firstLocation) {
      return [];
    }

    const firstRoom = rooms.find(
      (room) => room.id !== firstLocation.roomId,
    );

    return [
      {
        id: initialId,
        assetId: firstAsset.id,
        fromRoomId: firstLocation.roomId ?? "",
        toRoomId: firstRoom?.id ?? "",
        quantity: 1,
        notes: "",
      },
    ];
  });

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  function getAsset(assetId: string) {
    return assets.find((asset) => asset.id === assetId);
  }

  function getLocations(assetId: string) {
    return getAsset(assetId)?.stockLocations ?? [];
  }

  function getSelectedLocation(item: FormItem) {
    return getLocations(item.assetId).find(
      (location) =>
        (location.roomId ?? "") === item.fromRoomId,
    );
  }

  function updateItem(
    itemId: string,
    changes: Partial<FormItem>,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? { ...item, ...changes }
          : item,
      ),
    );
  }

  function addItem() {
    const firstAsset = assets[0];
    const firstLocation = firstAsset?.stockLocations[0];

    if (!firstAsset || !firstLocation) {
      setErrorMessage(
        "Belum ada aset dengan stok tersedia untuk dimutasi.",
      );
      return;
    }

    const firstRoom = rooms.find(
      (room) => room.id !== firstLocation.roomId,
    );

    setErrorMessage("");
    setSuccessMessage("");

    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        assetId: firstAsset.id,
        fromRoomId: firstLocation.roomId ?? "",
        toRoomId: firstRoom?.id ?? "",
        quantity: 1,
        notes: "",
      },
    ]);
  }

  function removeItem(itemId: string) {
    setItems((current) =>
      current.filter((item) => item.id !== itemId),
    );

    setErrorMessage("");
  }

  function changeAsset(itemId: string, assetId: string) {
    const asset = getAsset(assetId);
    const location = asset?.stockLocations[0];

    if (!asset || !location) return;

    const destination = rooms.find(
      (room) => room.id !== location.roomId,
    );

    updateItem(itemId, {
      assetId,
      fromRoomId: location.roomId ?? "",
      toRoomId: destination?.id ?? "",
      quantity: 1,
    });

    setErrorMessage("");
  }

  function changeSource(
    itemId: string,
    assetId: string,
    roomId: string,
  ) {
    const location = getLocations(assetId).find(
      (entry) => (entry.roomId ?? "") === roomId,
    );

    if (!location) return;

    setItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) return item;

        const destination = rooms.find(
          (room) => room.id !== location.roomId,
        );

        return {
          ...item,
          fromRoomId: location.roomId ?? "",
          toRoomId:
            item.toRoomId === location.roomId
              ? destination?.id ?? ""
              : item.toRoomId,
          quantity: 1,
        };
      }),
    );

    setErrorMessage("");
  }

  function getMaximumQuantity(item: FormItem) {
    return getSelectedLocation(item)?.availableQuantity ?? 0;
  }

  function validateForm() {
    if (!reason.trim()) {
      return "Alasan mutasi wajib diisi.";
    }

    if (!mutationDate) {
      return "Tanggal mutasi wajib diisi.";
    }

    if (items.length === 0) {
      return "Tambahkan minimal satu aset.";
    }

    const uniqueKeys = new Set<string>();

    for (const item of items) {
      const asset = getAsset(item.assetId);

      if (!asset) {
        return "Aset tidak ditemukan.";
      }

      const source = asset.stockLocations.find(
        (entry) =>
          (entry.roomId ?? "") === item.fromRoomId,
      );

      if (!source) {
        return `Lokasi asal ${asset.assetCode} tidak ditemukan.`;
      }

      if (!item.toRoomId) {
        return `Ruangan tujuan ${asset.assetCode} wajib dipilih.`;
      }

      if (item.fromRoomId === item.toRoomId) {
        return `Ruangan asal dan tujuan ${asset.assetCode} tidak boleh sama.`;
      }

      const destinationExists = rooms.some(
        (room) => room.id === item.toRoomId,
      );

      if (!destinationExists) {
        return `Ruangan tujuan ${asset.assetCode} tidak valid.`;
      }

      if (
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1
      ) {
        return `Jumlah ${asset.assetCode} harus minimal 1.`;
      }

      if (item.quantity > source.availableQuantity) {
        return `Stok ${asset.assetCode} di lokasi asal tidak mencukupi.`;
      }

      if (
        asset.trackingType === "INDIVIDUAL" &&
        item.quantity !== 1
      ) {
        return `Aset individual ${asset.assetCode} hanya dapat dipindahkan satu unit.`;
      }

      const key = `${item.assetId}:${item.fromRoomId || "UNASSIGNED"}`;

      if (uniqueKeys.has(key)) {
        return `Aset ${asset.assetCode} dengan lokasi asal yang sama dimasukkan lebih dari satu kali.`;
      }

      uniqueKeys.add(key);
    }

    return "";
  }

  function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    const validationError = validateForm();

    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    const formData = new FormData(event.currentTarget);

    formData.set(
      "items",
      JSON.stringify(
        items.map((item) => ({
          assetId: item.assetId,
          fromRoomId: item.fromRoomId || null,
          toRoomId: item.toRoomId,
          quantity: item.quantity,
          notes: item.notes.trim() || null,
        })),
      ),
    );

    startTransition(async () => {
      const result = await createMutation(formData);

      if (!result.success) {
        setErrorMessage(result.message);
        return;
      }

      setSuccessMessage(result.message);

      if (result.mutationId) {
        router.push(
          `/dashboard/mutations/${result.mutationId}`,
        );

        router.refresh();
      } else {
        router.push("/dashboard/mutations");
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
    >
      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
            <ArrowLeftRight size={20} />
          </div>

          <div>
            <h2 className="font-semibold text-gray-900">
              Informasi Mutasi
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Informasi umum permintaan pemindahan aset.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="mutationDate"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Tanggal Mutasi
            </label>

            <input
              id="mutationDate"
              name="mutationDate"
              type="date"
              required
              value={mutationDate}
              onChange={(event) =>
                setMutationDate(event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="reason"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Alasan Mutasi
            </label>

            <input
              id="reason"
              name="reason"
              type="text"
              required
              maxLength={500}
              value={reason}
              onChange={(event) =>
                setReason(event.target.value)
              }
              placeholder="Contoh: Pemindahan untuk kebutuhan laboratorium"
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="notes"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Catatan Tambahan
              <span className="ml-1 font-normal text-gray-400">
                (Opsional)
              </span>
            </label>

            <textarea
              id="notes"
              name="notes"
              rows={3}
              value={notes}
              onChange={(event) =>
                setNotes(event.target.value)
              }
              placeholder="Tambahkan informasi lain jika diperlukan..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-100 p-2 text-indigo-700">
              <Package size={20} />
            </div>

            <div>
              <h2 className="font-semibold text-gray-900">
                Daftar Aset
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Pilih aset, lokasi asal, tujuan, dan jumlah.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={addItem}
            disabled={isPending || assets.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
          >
            <Plus size={17} />
            Tambah Aset
          </button>
        </div>

        <div className="space-y-5 p-5">
          {items.map((item, index) => {
            const asset = getAsset(item.assetId);
            const locations = getLocations(item.assetId);
            const maximumQuantity = getMaximumQuantity(item);

            return (
              <div
                key={item.id}
                className="rounded-xl border border-gray-200 bg-gray-50 p-4"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                      {index + 1}
                    </span>

                    <h3 className="text-sm font-semibold text-gray-900">
                      Item Mutasi {index + 1}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    disabled={isPending}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                    Hapus
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label
                      htmlFor={`asset-${item.id}`}
                      className="mb-2 block text-xs font-semibold text-gray-700"
                    >
                      Aset
                    </label>

                    <select
                      id={`asset-${item.id}`}
                      value={item.assetId}
                      onChange={(event) =>
                        changeAsset(item.id, event.target.value)
                      }
                      disabled={isPending}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      {assets.map((option) => (
                        <option
                          key={option.id}
                          value={option.id}
                        >
                          {option.assetCode} - {option.name}
                          {option.trackingType === "QUANTITY"
                            ? " (Stok)"
                            : " (Individual)"}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`source-${item.id}`}
                      className="mb-2 block text-xs font-semibold text-gray-700"
                    >
                      Lokasi Asal
                    </label>

                    <select
                      id={`source-${item.id}`}
                      value={item.fromRoomId}
                      onChange={(event) =>
                        changeSource(
                          item.id,
                          item.assetId,
                          event.target.value,
                        )
                      }
                      disabled={isPending}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      {locations.map((location) => (
                        <option
                          key={location.id}
                          value={location.roomId ?? ""}
                        >
                          {getSourceLabel(location)} —{" "}
                          {location.availableQuantity} tersedia
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`destination-${item.id}`}
                      className="mb-2 block text-xs font-semibold text-gray-700"
                    >
                      Ruangan Tujuan
                    </label>

                    <select
                      id={`destination-${item.id}`}
                      value={item.toRoomId}
                      onChange={(event) =>
                        updateItem(item.id, {
                          toRoomId: event.target.value,
                        })
                      }
                      disabled={isPending}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    >
                      <option value="">
                        Pilih ruangan tujuan
                      </option>

                      {rooms.map((room) => (
                        <option
                          key={room.id}
                          value={room.id}
                          disabled={room.id === item.fromRoomId}
                        >
                          {room.buildingName} - {room.name} ({room.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`quantity-${item.id}`}
                      className="mb-2 block text-xs font-semibold text-gray-700"
                    >
                      Jumlah Dipindahkan
                    </label>

                    <input
                      id={`quantity-${item.id}`}
                      type="number"
                      min={1}
                      max={
                        asset?.trackingType === "INDIVIDUAL"
                          ? 1
                          : maximumQuantity
                      }
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(item.id, {
                          quantity:
                            event.target.value === ""
                              ? 0
                              : Number(event.target.value),
                        })
                      }
                      onWheel={(event) =>
                        event.currentTarget.blur()
                      }
                      disabled={isPending}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />

                    <p className="mt-1 text-[11px] text-gray-500">
                      Stok tersedia: {maximumQuantity} unit
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor={`item-notes-${item.id}`}
                      className="mb-2 block text-xs font-semibold text-gray-700"
                    >
                      Catatan Item
                    </label>

                    <input
                      id={`item-notes-${item.id}`}
                      type="text"
                      maxLength={500}
                      value={item.notes}
                      onChange={(event) =>
                        updateItem(item.id, {
                          notes: event.target.value,
                        })
                      }
                      disabled={isPending}
                      placeholder="Opsional"
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                  </div>
                </div>

                {asset && (
                  <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-3">
                    <p className="text-xs text-blue-800">
                      <strong>{asset.assetCode}</strong>
                      {" — "}
                      {asset.trackingType === "INDIVIDUAL"
                        ? "Aset individual, hanya dapat dipindahkan satu unit."
                        : `Aset stok, maksimal ${maximumQuantity} unit dari lokasi asal.`}
                    </p>
                  </div>
                )}
              </div>
            );
          })}

          {items.length === 0 && (
            <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
              <Package
                size={30}
                className="mx-auto mb-3 text-gray-400"
              />

              <p className="font-medium text-gray-900">
                Belum Ada Aset
              </p>

              <p className="mt-1 text-sm text-gray-500">
                Tambahkan aset yang ingin dipindahkan.
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 bg-gray-50 px-5 py-3">
          <div className="flex flex-wrap justify-between gap-2 text-xs text-gray-600">
            <span>Total jenis aset: {items.length}</span>

            <span>
              Total unit:{" "}
              {items
                .reduce(
                  (total, item) => total + (item.quantity || 0),
                  0,
                )
                .toLocaleString("id-ID")}
            </span>
          </div>
        </div>
      </section>

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {successMessage}
        </div>
      )}

      <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => router.push("/dashboard/mutations")}
          disabled={isPending}
          className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
        >
          Batal
        </button>

        <button
          type="submit"
          disabled={isPending || items.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <LoaderCircle
                size={17}
                className="animate-spin"
              />
              Mengirim...
            </>
          ) : (
            <>
              <Send size={17} />
              Kirim Permintaan Mutasi
            </>
          )}
        </button>
      </div>
    </form>
  );
}
