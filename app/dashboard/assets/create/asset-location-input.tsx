
"use client";

import { useState } from "react";

type Building = {
  id: string;
  name: string;
  code: string;
};

type Room = {
  id: string;
  name: string;
  code: string;
  buildingId: string;
};

type Props = {
  buildings: Building[];
  rooms: Room[];
  initialBuildingId?: string;
  initialRoomId?: string;
  required?: boolean;
};

export default function AssetLocationInput({
  buildings,
  rooms,
  initialBuildingId = "",
  initialRoomId = "",
  required = false,
}: Props) {
  const [buildingId, setBuildingId] = useState(initialBuildingId);
  const [roomId, setRoomId] = useState(initialRoomId);

  const filteredRooms = rooms.filter(
    (room) => room.buildingId === buildingId
  );

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <div>
        <label
          htmlFor="buildingId"
          className="mb-2 block text-sm font-semibold text-gray-900"
        >
          Gedung
          {required && <span className="text-red-600"> *</span>}
        </label>

        <select
          id="buildingId"
          name="buildingId"
          value={buildingId}
          required={required}
          onChange={(event) => {
            setBuildingId(event.target.value);
            setRoomId("");
          }}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        >
          <option value="">
            {required ? "Pilih gedung" : "Belum ditentukan"}
          </option>

          {buildings.map((building) => (
            <option key={building.id} value={building.id}>
              {building.code} - {building.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor="roomId"
          className="mb-2 block text-sm font-semibold text-gray-900"
        >
          Ruangan
          {required && <span className="text-red-600"> *</span>}
        </label>

        <select
          id="roomId"
          name="roomId"
          value={roomId}
          onChange={(event) => setRoomId(event.target.value)}
          disabled={!buildingId}
          required={required}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-black outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100 disabled:text-gray-400"
        >
          <option value="">
            {buildingId
              ? "Pilih ruangan"
              : "Pilih gedung terlebih dahulu"}
          </option>

          {filteredRooms.map((room) => (
            <option key={room.id} value={room.id}>
              {room.code} - {room.name}
            </option>
          ))}
        </select>

        {buildingId && filteredRooms.length === 0 && (
          <p className="mt-2 text-xs text-amber-600">
            Belum ada ruangan yang tersedia di gedung ini.
          </p>
        )}
      </div>
    </div>
  );
}
