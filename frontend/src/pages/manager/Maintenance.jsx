import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { getRooms } from "../../services/roomService";
import { getUsers } from "../../services/userService";
import {
  getRequests,
  createRequest,
  updateRequest,
} from "../../services/maintenanceService";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

const emptyForm = {
  room: "",
  title: "",
  description: "",
  priority: "medium",
  assignedTo: "",
};

export default function Maintenance() {
  const [requests, setRequests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setErrorState] = useState("");
  const [message, setMessageState] = useState("");

  const loadData = async () => {
    setLoading(true);
    notifyError(setErrorState, "");
    try {
      const [requestResult, roomResult, userResult] = await Promise.all([
        getRequests(),
        getRooms(),
        getUsers(),
      ]);

      const requestRows = Array.isArray(requestResult)
        ? requestResult
        : requestResult?.requests || requestResult?.data?.requests || requestResult?.data || [];
      const roomRows = Array.isArray(roomResult)
        ? roomResult
        : roomResult?.rooms || roomResult?.data?.rooms || roomResult?.data || [];
      const userRows = Array.isArray(userResult)
        ? userResult
        : userResult?.users || userResult?.data?.users || userResult?.data || [];

      setRequests(Array.isArray(requestRows) ? requestRows : []);
      setRooms(Array.isArray(roomRows) ? roomRows : []);
      setUsers(
        Array.isArray(userRows)
          ? userRows.filter((user) => user.role === "housekeeping" && user.isActive !== false)
          : [],
      );
    } catch (err) {
      console.error("Maintenance load error:", err);
      notifyError(
        setErrorState,
        err?.response?.data?.message || err?.message || "Unable to load maintenance data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleEdit = (request) => {
    setEditingId(request._id);
    setForm({
      room: request.room?._id || request.room || "",
      title: request.title || "",
      description: request.description || "",
      priority: request.priority || "medium",
      assignedTo: request.assignedTo?._id || request.assignedTo || "",
    });
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    document.getElementById("maintenance-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");

    if (!form.room || !form.title.trim() || !form.description.trim()) {
      notifyError(setErrorState, "Room, title and description are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
      };

      if (editingId) {
        await updateRequest(editingId, payload);
        notifySuccess(setMessageState, "Maintenance request updated successfully.");
      } else {
        await createRequest(payload);
        notifySuccess(setMessageState, "Maintenance request created successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      console.error("Maintenance save error:", err);
      notifyError(
        setErrorState,
        err?.response?.data?.message || err?.message || "Unable to save maintenance request.",
      );
    } finally {
      setSaving(false);
    }
  };



  return (
    <div className="page-container operations-page">
      <PageHeader
        eyebrow="Operations"
        title="Maintenance"
        text="Assign room issues to housekeeping. Work status updates automatically when the assigned housekeeper starts and completes the task. Management can cancel an open request."
        action={
          <button type="button" className="btn btn-outline" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} /> {loading ? "Loading..." : "Refresh"}
          </button>
        }
      />

      {error && <div className="notice error">{error}</div>}
      {message && <div className="notice">{message}</div>}

      <div className="two-col room-type-admin-layout">
        <form id="maintenance-form" className="form-card" onSubmit={handleSubmit}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{editingId ? "Edit" : "New"}</span>
              <h2>{editingId ? "Edit request" : "Report an issue"}</h2>
            </div>
            {editingId && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>
            )}
          </div>

          <div className="form-grid">
            <label className="full">
              Room
              <select name="room" value={form.room} onChange={handleChange} required>
                <option value="">Select room</option>
                {rooms.map((room) => (
                  <option key={room._id} value={room._id}>
                    Room {room.roomNumber}
                  </option>
                ))}
              </select>
            </label>

            <label className="full">
              Title
              <input
                name="title"
                value={form.title}
                onChange={handleChange}
                required
                placeholder="e.g. AC not cooling"
              />
            </label>

            <label>
              Priority
              <select name="priority" value={form.priority} onChange={handleChange}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>

            <label>
              Assign Housekeeper
              <select name="assignedTo" value={form.assignedTo} onChange={handleChange}>
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user._id} value={user._id}>
                    {user.name || user.email || "Housekeeper"}
                  </option>
                ))}
              </select>
              <small className="field-help">The assigned housekeeper updates the status from their task list.</small>
            </label>

            <label className="full">
              Description
              <textarea
                name="description"
                rows="5"
                value={form.description}
                onChange={handleChange}
                required
                placeholder="Describe the issue clearly..."
              />
            </label>
          </div>

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Update request" : "Create request"}
          </button>
        </form>

        <section className="room-type-list-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">Operational queue</span>
              <h2>
                {requests.length} maintenance {requests.length === 1 ? "request" : "requests"}
              </h2>
            </div>
          </div>

          {loading ? (
            <Loader label="Loading maintenance requests..." />
          ) : requests.length === 0 ? (
            <EmptyState title="No maintenance requests" text="Reported issues will appear here." />
          ) : (
            <div className="card-list">
              {requests.map((request) => (
                <article className="detail-card task-card" key={request._id}>
                  <div className="feedback-card-head">
                    <div>
                      <span className="eyebrow">Room {request.room?.roomNumber || "—"}</span>
                      <h3>{request.title}</h3>
                    </div>
                    <div className="task-card-badges">
                      <StatusBadge value={request.priority || "medium"} />
                      <StatusBadge value={request.status} />
                    </div>
                  </div>

                  <p className="muted">{request.description}</p>

                  <div className="task-responsibility-row">
                    <span>
                      Assigned to: <strong>{request.assignedTo?.name || "Unassigned"}</strong>
                    </span>
                    {request.reportedBy?.name && (
                      <span>
                        Reported by: <strong>{request.reportedBy.name}</strong>
                      </span>
                    )}
                  </div>

                  <div className="table-actions task-card-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => handleEdit(request)}
                    >
                      Edit
                    </button>
                    {!['resolved', 'cancelled'].includes(request.status) && (
                      <button
                        type="button"
                        className="btn btn-outline danger-btn btn-sm"
                        onClick={() => {
                          if (window.confirm("Cancel this maintenance request? The record will be kept.")) {
                            updateRequest(request._id, { status: "cancelled" })
                              .then(() => { notifySuccess(setMessageState, "Maintenance request cancelled."); loadData(); })
                              .catch((err) => notifyError(setErrorState, err?.response?.data?.message || "Unable to cancel request."));
                          }
                        }}
                      >
                        Cancel request
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}