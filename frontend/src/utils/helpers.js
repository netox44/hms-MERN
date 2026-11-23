export const money = (v) => `PKR ${Number(v || 0).toLocaleString()}`;
export const date = (v) =>
  v
    ? new Date(v).toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";
export const getId = (x) => x?._id || x?.id || x;
export const unwrap = (r, key) => r?.[key] ?? r?.data ?? r?.items ?? r;
