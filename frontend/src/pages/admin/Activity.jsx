import { useCallback, useEffect, useRef, useState } from "react";
import { Activity as ActivityIcon, Users, UserRound, ClipboardCheck, RefreshCw, Search, ChevronLeft, ChevronRight } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import StatCard from "../../components/common/StatCard";
import EmptyState from "../../components/common/EmptyState";
import { getActivity, getTeamActivity } from "../../services/activityService";
import { useAuth } from "../../context/AuthContext";

const actionLabel = (action = "") => String(action).split(".").map((part) => part.replaceAll("-", " ")).join(" · ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const dateTime = (value) => value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
const roleName = (role = "") => role ? role.charAt(0).toUpperCase() + role.slice(1) : "Unknown";
const cleanActivitySummary = (value = "") => String(value)
  .replace(/(?:in\s*)?\d+(?:\.\d+)?\s*(?:mss|ms)\b/gi, "")
  .replace(/\bmss\b/gi, "")
  .replace(/\s{2,}/g, " ")
  .replace(/[·,;]\s*$/g, "")
  .trim();

const subjectLabel = (item) => {
  if (!item.subjectName) return null;
  const role = String(item.subjectRole || "").trim().toLowerCase();
  const prefix = role && role !== "system" ? `${roleName(role)} account` : "Account";
  return `${prefix}: ${item.subjectName}`;
};

export default function Activity() {
  const { user } = useAuth();
  const isAdministrator = user?.role === "admin";
  const isHousekeeping = user?.role === "housekeeping";
  const [data, setData] = useState({ activities: [], pagination: { page: 1, pages: 1, total: 0 }, summary: {} });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({ role: "", entityType: "", page: 1, search: "" });
  const activityScrollRef = useRef(null);
  const dragStateRef = useRef(null);
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false });

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const result = isAdministrator
        ? await getActivity({ ...filters, limit: 30 })
        : await getTeamActivity({ ...filters, limit: 30 });
      setData({
        activities: Array.isArray(result?.activities) ? result.activities : [],
        pagination: result?.pagination || { page: 1, pages: 1, total: 0 },
        summary: result?.summary || {},
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load staff and guest activity.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filters, isAdministrator]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [load]);
  const updateScrollEdges = useCallback(() => {
    const element = activityScrollRef.current;
    if (!element) return;
    setScrollEdges({
      left: element.scrollLeft > 4,
      right: element.scrollLeft + element.clientWidth < element.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    updateScrollEdges();
  }, [data.activities, loading, updateScrollEdges]);

  const moveActivityTable = (direction) => {
    const element = activityScrollRef.current;
    if (!element) return;
    element.scrollBy({ left: direction * Math.max(280, Math.round(element.clientWidth * 0.7)), behavior: "smooth" });
  };

  const startActivityDrag = (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const element = activityScrollRef.current;
    if (!element) return;
    dragStateRef.current = { pointerId: event.pointerId, startX: event.clientX, scrollLeft: element.scrollLeft, moved: false };
    element.setPointerCapture?.(event.pointerId);
  };

  const moveActivityDrag = (event) => {
    const drag = dragStateRef.current;
    const element = activityScrollRef.current;
    if (!drag || !element || drag.pointerId !== event.pointerId) return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 4) drag.moved = true;
    if (drag.moved) {
      event.preventDefault();
      element.scrollLeft = drag.scrollLeft - distance;
    }
  };

  const endActivityDrag = (event) => {
    const drag = dragStateRef.current;
    if (!drag || (event?.pointerId !== undefined && drag.pointerId !== event.pointerId)) return;
    dragStateRef.current = null;
    updateScrollEdges();
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setFilters((current) => ({ ...current, search: searchInput.trim(), page: 1 }));
  };

  return (
    <>
      <PageHeader
        eyebrow={isAdministrator ? "Administrator oversight" : "Department operations"}
        title={isAdministrator ? "Staff & Guest Activity" : "Team Activity"}
        text={isAdministrator
          ? "A complete audit trail of important actions across guest accounts, reservations, front desk, housekeeping, maintenance, services and billing."
          : isHousekeeping
            ? "Shared housekeeping and maintenance activity. Review who was assigned each task, who started it and who completed or resolved it."
            : "Shared operational activity for your department. Review who handled each guest request, reservation workflow and service update."}
        action={<button className="btn btn-outline" type="button" onClick={() => load(true)} disabled={refreshing}><RefreshCw size={15} /> {refreshing ? "Refreshing…" : "Refresh"}</button>}
      />
      {error && <div className="notice error" role="alert">{error}</div>}

      <div className="stats-grid">
        <StatCard icon={<ActivityIcon />} label="Recorded actions" value={data.summary.total ?? 0} detail="Matching current filters" />
        <StatCard icon={<Users />} label="Staff actions" value={data.summary.staffActions ?? 0} />
        {isAdministrator && <StatCard icon={<UserRound />} label="Guest actions" value={data.summary.guestActions ?? 0} />}
        <StatCard icon={<ClipboardCheck />} label="Housekeeping completed" value={data.summary.housekeepingCompleted ?? 0} detail={`${data.summary.maintenanceResolved ?? 0} maintenance resolved`} />
      </div>

      <section className="dashboard-panel">
        <div className="panel-heading"><div><span className="eyebrow">{isAdministrator ? "Audit trail" : "Shared operational record"}</span><h2>{isAdministrator ? "All important account activity" : "Recent team actions"}</h2></div><span className="muted">{data.pagination.total || 0} records</span></div>
        <form className="filters-row" onSubmit={submitSearch}>
          <label className="search-field"><span className="sr-only">Search activity</span><Search size={16} /><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search person, email, record or action" /></label>
          {!isHousekeeping && <label><span className="sr-only">Filter by role</span><select value={filters.role} onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value, page: 1 }))}><option value="">All roles</option><option value="admin">Admin</option><option value="manager">Manager</option><option value="receptionist">Receptionist</option>{(isAdministrator || user?.role === "manager") && <option value="housekeeping">Housekeeping</option>}{isAdministrator && <option value="guest">Guest</option>}</select></label>}
          <label><span className="sr-only">Filter by process</span><select value={filters.entityType} onChange={(event) => setFilters((current) => ({ ...current, entityType: event.target.value, page: 1 }))}><option value="">All processes</option>{!isHousekeeping && <><option value="reservation">Reservations</option><option value="check-in">Check-in</option><option value="check-out">Check-out</option><option value="bill">Billing</option><option value="invoice">Invoices</option><option value="service-request">Guest services</option><option value="stay-enquiry">Stay enquiries</option><option value="feedback">Feedback</option><option value="contact-message">Contact messages</option></>}<option value="housekeeping-task">Housekeeping</option><option value="maintenance-request">Maintenance</option></select></label>
          <button className="btn btn-primary" type="submit">Search</button>
          <button className="btn btn-outline" type="button" onClick={() => { setSearchInput(""); setFilters({ role: "", entityType: "", page: 1, search: "" }); }}>Clear</button>
        </form>

        {loading ? <Loader /> : !data.activities.length ? <EmptyState title="No activity found" text="Actions will appear here as your department processes guest requests and operational tasks." /> : (
          <>
            <div className="activity-scroll-toolbar">
              <span className="muted">Drag the table horizontally or use the arrows to view all details.</span>
              <div className="activity-scroll-buttons">
                <button type="button" className="btn btn-outline btn-sm" aria-label="Scroll activity left" disabled={!scrollEdges.left} onClick={() => moveActivityTable(-1)}><ChevronLeft size={17} /></button>
                <button type="button" className="btn btn-outline btn-sm" aria-label="Scroll activity right" disabled={!scrollEdges.right} onClick={() => moveActivityTable(1)}><ChevronRight size={17} /></button>
              </div>
            </div>
            <div
              ref={activityScrollRef}
              className="table-wrap activity-horizontal-scroll"
              role="region"
              aria-label="Scrollable staff and guest activity table"
              tabIndex={0}
              onScroll={updateScrollEdges}
              onPointerDown={startActivityDrag}
              onPointerMove={moveActivityDrag}
              onPointerUp={endActivityDrag}
              onPointerCancel={endActivityDrag}
              onLostPointerCapture={endActivityDrag}
            >
              <table className="activity-table"><thead><tr><th>Date & time</th><th>Person</th><th>Role</th><th>Action</th><th>Related record</th><th>Details</th></tr></thead><tbody>
                {data.activities.map((item) => <tr key={item._id}>
                  <td>{dateTime(item.createdAt)}</td>
                  <td><strong>{item.actorName || "Unknown user"}</strong>{!isHousekeeping && <small className="table-subtext">{item.actorEmail || ""}</small>}</td>
                  <td><span className={`role-pill role-${item.actorRole}`}>{roleName(item.actorRole)}</span></td>
                  <td>{actionLabel(item.action)}</td>
                  <td>{item.entityLabel || `${item.entityType}${item.entityId ? ` #${String(item.entityId).slice(-6)}` : ""}`}</td>
                  <td><span>{subjectLabel(item) || cleanActivitySummary(item.summary) || "—"}</span>{item.assignedToName && <small className="table-subtext">Assigned to: {item.assignedToName}</small>}{item.entityStatus && <small className="table-subtext">Status: {item.entityStatus}</small>}{item.changedFields?.length > 0 && <small className="table-subtext">Updated fields: {item.changedFields.join(", ")}</small>}</td>
                </tr>)}
              </tbody></table>
            </div>
          </>
        )}
        {!loading && data.pagination.pages > 1 && <div className="modal-actions"><button className="btn btn-outline" disabled={data.pagination.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><span className="muted">Page {data.pagination.page} of {data.pagination.pages}</span><button className="btn btn-outline" disabled={data.pagination.page >= data.pagination.pages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div>}
      </section>
    </>
  );
}
