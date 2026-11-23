const labels = {
  partial: "Advance paid",
  approved: "Approved",
  rejected: "Declined",
};

export default function StatusBadge({ value }) {
  const key = String(value || "unknown").toLowerCase();
  return (
    <span className={`status status-${key.replaceAll(" ", "-")}`}>
      {labels[key] || String(value || "Unknown").replaceAll("-", " ")}
    </span>
  );
}
