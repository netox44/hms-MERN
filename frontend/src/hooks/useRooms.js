import { useEffect, useState } from "react";
import { getPublicRooms } from "../services/roomService";

const normaliseRoom = (room) => {
  const type = typeof room.roomType === "object" ? room.roomType : null;
  const typeName = type?.name || room.roomTypeName || "Room";
  const images = [
    ...(Array.isArray(room.images) ? room.images : []),
    ...(Array.isArray(type?.images) ? type.images : []),
  ].filter(Boolean);

  return {
    _id: room._id,
    id: room._id,
    name: typeName,
    kicker: typeName,
    roomNumber: room.roomNumber || "",
    price: Number(room.pricePerNight ?? type?.basePrice ?? 0),
    capacity: Number(type?.capacity ?? 1),
    typeName,
    roomDescription: String(room.description || "").trim(),
    typeDescription: String(type?.description || "").trim(),
    description: room.description || type?.description || "",
    images: [...new Set(images)],
    amenities: [...new Set([...(room.amenities || []), ...(type?.amenities || [])])],
    floorLabel: Number.isFinite(Number(room.floor)) ? `Floor ${room.floor}` : "",
    status: room.status || "unknown",
    isActive: room.isActive !== false,
    raw: room,
  };
};


export function useRooms() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;

    getPublicRooms()
      .then((response) => {
        if (!active) return;
        const list = Array.isArray(response?.rooms)
          ? response.rooms
          : Array.isArray(response?.data)
            ? response.data
            : Array.isArray(response)
              ? response
              : [];
        setRooms(list.filter((room) => room?.isActive !== false).map(normaliseRoom));
        setOffline(false);
      })
      .catch(() => {
        if (!active) return;
        setRooms([]);
        setOffline(true);
      })
      .finally(() => active && setLoading(false));

    return () => {
      active = false;
    };
  }, []);

  return { rooms, loading, offline };
}
