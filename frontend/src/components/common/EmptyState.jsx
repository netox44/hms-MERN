import { Building2 } from "lucide-react";

export default function EmptyState({
  title = "Nothing here yet",
  text = "There is no data to display.",
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        <Building2 size={24} strokeWidth={1.4} />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
