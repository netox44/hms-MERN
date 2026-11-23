import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Mail, Phone, RefreshCw, Archive, RotateCcw, Users } from "lucide-react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import EmptyState from "../../components/common/EmptyState";
import Loader from "../../components/common/Loader";
import StatusBadge from "../../components/common/StatusBadge";
import { deleteEnquiry, getEnquiries, restoreEnquiry, updateEnquiry } from "../../services/enquiryService";
import { getUsers } from "../../services/userService";
import { useAuth } from "../../context/AuthContext";

const STATUSES = ["new", "contacted", "confirmed", "closed"];
const dateTime = (value) => (value ? new Date(value).toLocaleString() : "—");
const dateOnly = (value) => (value ? new Date(value).toLocaleDateString() : "—");
const nameOf = (value) => value?.name || "Not recorded";

export default function Enquiries() {
  const { user } = useAuth();
  const isManagement = ["admin", "manager"].includes(user?.role);
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [assignmentChoices, setAssignmentChoices] = useState({});
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState("");
  const [archiving, setArchiving] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const response = await getEnquiries(showArchived ? { includeArchived: true } : {});
      setItems(Array.isArray(response?.enquiries) ? response.enquiries : []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Stay enquiries could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showArchived]);

  useEffect(() => {
    load();
    let active = true;
    if (isManagement) {
      getUsers()
        .then((response) => {
          if (!active) return;
          const rows = response?.users ?? response?.data?.users ?? [];
          setStaff(
            Array.isArray(rows)
              ? rows.filter(
                  (person) =>
                    ["manager", "receptionist"].includes(person.role) &&
                    person.isActive !== false &&
                    !person.archivedAt,
                )
              : [],
          );
        })
        .catch(() => setStaff([]));
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [load, isManagement]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStatus = filter === "all" || item.status === filter;
      const matchesSearch =
        !term ||
        [
          item.reference,
          item.name,
          item.email,
          item.phone,
          item.roomType,
          item.assignedTo?.name,
          item.lastHandledBy?.name,
        ].some((value) => String(value || "").toLowerCase().includes(term));
      return matchesStatus && matchesSearch;
    });
  }, [items, filter, search]);

  const setStatus = async (item, status) => {
    setUpdating(item._id);
    try {
      const response = await updateEnquiry(item._id, { status });
      const updated = response?.enquiry;
      if (updated) {
        setItems((current) => current.map((row) => (row._id === item._id ? updated : row)));
      }
      toast.success(`Enquiry ${item.reference} updated to ${status}.`);
    } catch (error) {
      toast.error(error?.response?.data?.message || "The enquiry status could not be updated.");
      await load(true);
    } finally {
      setUpdating("");
    }
  };

  const assign = async (item) => {
    const selectedId = assignmentChoices[item._id] ?? item.assignedTo?._id ?? "";
    if (!selectedId) {
      toast.error("Select an active Manager or Receptionist before assigning this enquiry.");
      return;
    }
    setUpdating(item._id);
    try {
      const response = await updateEnquiry(item._id, { assignedTo: selectedId });
      const updated = response?.enquiry;
      if (updated) {
        setItems((current) => current.map((row) => (row._id === item._id ? updated : row)));
      }
      toast.success(`Enquiry ${item.reference} assigned successfully.`);
    } catch (error) {
      toast.error(error?.response?.data?.message || "The enquiry could not be assigned.");
      await load(true);
    } finally {
      setUpdating("");
    }
  };

  const archive = async (item) => {
    if (
      !window.confirm(
        `Archive enquiry ${item.reference}? Its status and audit history will be retained and it can be restored later.`,
      )
    ) {
      return;
    }
    setArchiving(item._id);
    try {
      await deleteEnquiry(item._id);
      setItems((current) => current.filter((row) => row._id !== item._id));
      toast.success("Enquiry archived. Its history has been preserved.");
    } catch (error) {
      toast.error(error?.response?.data?.message || "The enquiry could not be archived.");
    } finally {
      setArchiving("");
    }
  };

  const restore = async (item) => {
    setArchiving(item._id);
    try {
      const response = await restoreEnquiry(item._id);
      const restored = response?.enquiry;
      setItems((current) => current.filter((row) => row._id !== item._id));
      if (!showArchived && restored) setItems((current) => [restored, ...current]);
      toast.success("Enquiry restored successfully.");
    } catch (error) {
      toast.error(error?.response?.data?.message || "The enquiry could not be restored.");
    } finally {
      setArchiving("");
    }
  };

  const counts = useMemo(
    () =>
      STATUSES.reduce((result, status) => {
        result[status] = items.filter((item) => item.status === status).length;
        return result;
      }, {}),
    [items],
  );

  return (
    <div className="page-container admin-enquiries">
      <PageHeader
        eyebrow="Reservations workspace"
        title={showArchived ? "Archived stay enquiries" : "Stay enquiries"}
        text="Review website enquiries, assign responsibility, progress guest communication and preserve a clear record of who handled and confirmed each enquiry. An enquiry is not a confirmed reservation until the reservation workflow is completed."
        action={
          <button
            className="btn btn-outline"
            type="button"
            onClick={() => load(true)}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? "spin" : ""} />{" "}
            {refreshing ? "Refreshing…" : "Refresh enquiries"}
          </button>
        }
      />

      {isManagement && (
        <label className="notice info">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => {
              setShowArchived(event.target.checked);
              setFilter("all");
            }}
          />
          <span>Include archived enquiries and retained history</span>
        </label>
      )}

      <div className="enquiry-summary-grid" aria-label="Enquiry status totals">
        <div>
          <span>{showArchived ? "Archived records" : "All enquiries"}</span>
          <strong>{items.length}</strong>
        </div>
        {STATUSES.map((status) => (
          <div key={status}>
            <span>{status.charAt(0).toUpperCase() + status.slice(1)}</span>
            <strong>{counts[status] || 0}</strong>
          </div>
        ))}
      </div>

      <div className="enquiry-toolbar">
        <label className="enquiry-search">
          Search enquiries
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, reference, email or responsible employee"
          />
        </label>
        <label className="enquiry-filter">
          Filter by status
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <Loader label="Loading stay enquiries…" />
      ) : visible.length === 0 ? (
        <EmptyState
          title={
            items.length
              ? "No enquiries match this filter"
              : showArchived
                ? "No archived enquiries"
                : "No stay enquiries yet"
          }
          text={
            items.length
              ? "Change the search or status filter to see other enquiries."
              : "New requests submitted through the guest booking enquiry workflow will appear here."
          }
        />
      ) : (
        <div className="enquiry-list">
          {visible.map((item) => {
            const assignedToId = item.assignedTo?._id || item.assignedTo;
            const assignedToAnother = Boolean(
              assignedToId && String(assignedToId) !== String(user?._id),
            );
            const canProcess = isManagement || !assignedToAnother;
            const archived = Boolean(item.archivedAt);
            const nextStatuses =
              ({
                new: ["contacted", "closed"],
                contacted: ["confirmed", "closed"],
                confirmed: ["closed"],
                closed: [],
              })[item.status || "new"] || [];
            return (
              <article className="enquiry-card" key={item._id}>
                <div className="enquiry-card-head">
                  <div>
                    <span className="eyebrow">{item.reference}</span>
                    <h3>{item.name}</h3>
                    <small>Received {dateTime(item.createdAt)}</small>
                  </div>
                  <StatusBadge value={item.status || "new"} />
                </div>

                <div className="enquiry-contact-row">
                  <a href={`mailto:${item.email}`}>
                    <Mail size={14} />
                    {item.email}
                  </a>
                  {item.phone && (
                    <a href={`tel:${item.phone}`}>
                      <Phone size={14} />
                      {item.phone}
                    </a>
                  )}
                </div>

                <div className="enquiry-details-grid">
                  <div>
                    <span>
                      <CalendarDays size={14} /> Arrival
                    </span>
                    <strong>{dateOnly(item.checkInDate)}</strong>
                  </div>
                  <div>
                    <span>
                      <CalendarDays size={14} /> Departure
                    </span>
                    <strong>{dateOnly(item.checkOutDate)}</strong>
                  </div>
                  <div>
                    <span>
                      <Users size={14} /> Guests
                    </span>
                    <strong>
                      {item.adults || 1} adults · {item.children || 0} children
                    </strong>
                  </div>
                  <div>
                    <span>Rooms / category</span>
                    <strong>
                      {item.rooms || 1} room(s) · {item.roomType || "Any suitable room"}
                    </strong>
                  </div>
                  <div>
                    <span>Payment preference</span>
                    <strong>{item.paymentMethodLabel || "Not selected"}</strong>
                  </div>
                  <div>
                    <span>Payment plan</span>
                    <strong>{item.paymentPlanLabel || "Standard arrangement"}</strong>
                  </div>
                </div>

                {item.message && (
                  <div className="enquiry-message">
                    <strong>Guest message</strong>
                    <p>{item.message}</p>
                  </div>
                )}

                <div className="enquiry-responsibility-row">
                  <span>
                    Assigned to: <strong>{nameOf(item.assignedTo)}</strong>
                    {item.assignedBy?.name ? ` · Assigned by ${item.assignedBy.name}` : ""}
                  </span>
                  <span>
                    Last handled by: <strong>{nameOf(item.lastHandledBy)}</strong>
                  </span>
                  {item.confirmedBy && (
                    <span>
                      Confirmed by: <strong>{item.confirmedBy.name}</strong> ·{" "}
                      {dateTime(item.confirmedAt)}
                    </span>
                  )}
                  {item.closedBy && (
                    <span>
                      Closed by: <strong>{item.closedBy.name}</strong> · {dateTime(item.closedAt)}
                    </span>
                  )}
                  {item.archivedAt && (
                    <span>
                      Archived by: <strong>{nameOf(item.archivedBy)}</strong> ·{" "}
                      {dateTime(item.archivedAt)}
                    </span>
                  )}
                </div>

                <div className="enquiry-card-actions">
                  <label>
                    Enquiry status
                    <select
                      value={item.status || "new"}
                      disabled={
                        archived ||
                        updating === item._id ||
                        !canProcess ||
                        nextStatuses.length === 0
                      }
                      onChange={(event) => setStatus(item, event.target.value)}
                    >
                      <option value={item.status || "new"}>
                        {(item.status || "new").charAt(0).toUpperCase() +
                          (item.status || "new").slice(1)}{" "}
                        (current)
                      </option>
                      {nextStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </option>
                      ))}
                    </select>
                  </label>

                  {isManagement && !archived && !["confirmed", "closed"].includes(item.status) && (
                    <div className="enquiry-assign-group">
                      <label>
                        Assign to
                        <select
                          value={assignmentChoices[item._id] ?? assignedToId ?? ""}
                          onChange={(event) =>
                            setAssignmentChoices((current) => ({
                              ...current,
                              [item._id]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Select employee</option>
                          {staff.map((person) => (
                            <option key={person._id} value={person._id}>
                              {person.name} · {person.role}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => assign(item)}
                        disabled={updating === item._id}
                      >
                        Assign
                      </button>
                    </div>
                  )}

                  {isManagement && !archived && (
                    <button
                      type="button"
                      className="btn btn-outline danger-btn"
                      onClick={() => archive(item)}
                      disabled={archiving === item._id}
                    >
                      <Archive size={14} />
                      {archiving === item._id ? "Archiving…" : "Archive enquiry"}
                    </button>
                  )}

                  {isManagement && archived && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => restore(item)}
                      disabled={archiving === item._id}
                    >
                      <RotateCcw size={14} />
                      {archiving === item._id ? "Restoring…" : "Restore enquiry"}
                    </button>
                  )}

                  {assignedToAnother && !isManagement && (
                    <small className="muted">
                      This enquiry is being handled by another receptionist. You can review its
                      progress.
                    </small>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}