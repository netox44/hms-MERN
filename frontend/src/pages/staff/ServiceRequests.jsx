import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import { getServiceRequests, updateServiceRequest } from "../../services/serviceService";
import { getUsers } from "../../services/userService";
import { useAuth } from "../../context/AuthContext";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";

const filters = ["all", "pending", "processing", "completed", "cancelled"];
const displayName = (user) => user?.name || "Not assigned";
const dateTime = (value) => (value ? new Date(value).toLocaleString() : "—");

export default function ServiceRequests() {
  const { user } = useAuth();
  const isManagement = ["admin", "manager"].includes(user?.role);
  const [requests, setRequests] = useState([]);
  const [staff, setStaff] = useState([]);
  const [assignmentChoices, setAssignmentChoices] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState("");

  const loadRequests = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await getServiceRequests();
      const rows = response?.requests ?? response?.data?.requests ?? response?.data ?? [];
      setRequests(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load service requests.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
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
      if (document.visibilityState === "visible") loadRequests(true);
    }, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loadRequests, isManagement]);

  const updateRequest = async (id, payload, successMessage) => {
    setBusyId(id);
    setError("");
    try {
      await updateServiceRequest(id, payload);
      toast.success(successMessage);
      await loadRequests(true);
    } catch (err) {
      const message = err.response?.data?.message || "Unable to update this request.";
      setError(message);
      toast.error(message);
      await loadRequests(true);
    } finally {
      setBusyId("");
    }
  };

  const assignRequest = (request) => {
    const selectedId = assignmentChoices[request._id] ?? request.assignedTo?._id ?? "";
    if (!selectedId) {
      toast.error("Select an active staff member before assigning this request.");
      return;
    }
    const selected = staff.find((person) => person._id === selectedId);
    updateRequest(
      request._id,
      { assignedTo: selectedId },
      `Request assigned to ${selected?.name || "the selected employee"}.`,
    );
  };

  const counts = useMemo(
    () =>
      filters.reduce((acc, item) => {
        acc[item] =
          item === "all" ? requests.length : requests.filter((r) => r.status === item).length;
        return acc;
      }, {}),
    [requests],
  );

  const visibleRequests =
    filter === "all" ? requests : requests.filter((request) => request.status === filter);

  return (
    <div className="page-container operations-page">
      <PageHeader
        eyebrow="Front desk operations"
        title="Guest Service Requests"
        text="Shared team queue. Every assignment, status change and completion is attributed to the responsible employee."
        action={
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => loadRequests(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw size={15} /> {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}

      <div className="cms-tabs" role="tablist" aria-label="Filter service requests">
        {filters.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={filter === item}
            onClick={() => setFilter(item)}
          >
            {item === "all"
              ? `All requests (${counts.all})`
              : `${item.charAt(0).toUpperCase() + item.slice(1)} (${counts[item] || 0})`}
          </button>
        ))}
      </div>

      {loading ? (
        <Loader />
      ) : visibleRequests.length === 0 ? (
        <EmptyState
          title={requests.length ? "No requests in this filter" : "No service requests yet"}
          text={
            requests.length
              ? "Select another status to review the shared queue."
              : "Guest service requests will appear here once submitted."
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="service-requests-table">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Room</th>
                <th>Service</th>
                <th>Qty</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Responsibility &amp; history</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRequests.map((request) => {
                const guest = request.guest?.user || request.guest;
                const busy = busyId === request._id;
                const assignedToId = request.assignedTo?._id || request.assignedTo;
                const assignedToAnother = Boolean(
                  assignedToId && String(assignedToId) !== String(user?._id),
                );
                const canProcess = isManagement || !assignedToAnother;
                const nextStatus =
                  request.status === "pending"
                    ? "processing"
                    : request.status === "processing"
                      ? "completed"
                      : null;
                return (
                  <tr key={request._id}>
                    <td>
                      <strong>{guest?.name || "Guest"}</strong>
                      {guest?.email && <small className="table-subtext">{guest.email}</small>}
                    </td>
                    <td>{request.room?.roomNumber || "—"}</td>
                    <td>{request.service?.name || "—"}</td>
                    <td>{request.quantity || 1}</td>
                    <td>PKR {Number(request.totalAmount || 0).toLocaleString()}</td>
                    <td>
                      <StatusBadge value={request.status || "pending"} />
                    </td>
                    <td>
                      <small className="table-subtext">
                        Assigned to: <strong>{displayName(request.assignedTo)}</strong>
                      </small>
                      <small className="table-subtext">
                        Assigned by: {displayName(request.assignedBy)}
                      </small>
                      {request.startedBy && (
                        <small className="table-subtext">
                          Started by: {displayName(request.startedBy)} ·{" "}
                          {dateTime(request.startedAt)}
                        </small>
                      )}
                      {request.handledBy && (
                        <small className="table-subtext">
                          Last handled by: {displayName(request.handledBy)}
                        </small>
                      )}
                      {request.completedBy && (
                        <small className="table-subtext">
                          Completed by: {displayName(request.completedBy)} ·{" "}
                          {dateTime(request.completedAt)}
                        </small>
                      )}
                      {request.cancelledBy && (
                        <small className="table-subtext">
                          Cancelled by: {displayName(request.cancelledBy)} ·{" "}
                          {dateTime(request.cancelledAt)}
                        </small>
                      )}
                    </td>
                    <td>
                      <div className="table-actions service-request-actions">
                        {isManagement && request.status === "pending" && (
                          <div className="service-assign-inline">
                            <select
                              aria-label={`Assign ${request.service?.name || "service request"}`}
                              value={assignmentChoices[request._id] ?? assignedToId ?? ""}
                              onChange={(event) =>
                                setAssignmentChoices((current) => ({
                                  ...current,
                                  [request._id]: event.target.value,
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
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={busy}
                              onClick={() => assignRequest(request)}
                            >
                              Assign
                            </button>
                          </div>
                        )}
                        {nextStatus && canProcess && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busy}
                            onClick={() =>
                              updateRequest(
                                request._id,
                                { status: nextStatus },
                                nextStatus === "processing"
                                  ? "Request claimed and started."
                                  : "Request marked as completed.",
                              )
                            }
                          >
                            {busy ? "Saving…" : nextStatus === "processing" ? "Start" : "Complete"}
                          </button>
                        )}
                        {request.status !== "completed" &&
                          request.status !== "cancelled" &&
                          canProcess && (
                            <button
                              type="button"
                              className="btn btn-outline danger-btn btn-sm"
                              disabled={busy}
                              onClick={() =>
                                updateRequest(
                                  request._id,
                                  { status: "cancelled" },
                                  "Request cancelled.",
                                )
                              }
                            >
                              Cancel
                            </button>
                          )}
                        {assignedToAnother && !isManagement && (
                          <small className="table-subtext">
                            Assigned to a colleague. Read-only until reassigned.
                          </small>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}