
export const readRows = (result, key) => {
  const root = result?.value ?? result?.data ?? result ?? {};
  if (Array.isArray(root)) return root;
  const candidates = [
    root?.[key],
    root?.data?.[key],
    root?.[key]?.data,
    root?.data,
    root?.items,
    root?.results,
  ];
  return candidates.find(Array.isArray) || [];
};

export const isToday = (value, now = new Date()) => {
  if (!value) return false;
  const item = new Date(value);
  return Number.isFinite(item.getTime()) &&
    item.getFullYear() === now.getFullYear() &&
    item.getMonth() === now.getMonth() &&
    item.getDate() === now.getDate();
};

export const calculateOccupancy = (rooms = []) => {
  if (!Array.isArray(rooms) || rooms.length === 0) return 0;
  const activeRooms = rooms.filter((room) => room?.isActive !== false);
  if (activeRooms.length === 0) return 0;
  const occupied = activeRooms.filter((room) => String(room?.status || "").toLowerCase() === "occupied").length;
  return Math.round((occupied / activeRooms.length) * 1000) / 10;
};
