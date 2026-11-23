import { toast } from "react-toastify";
import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Loader from "../../components/common/Loader";
import PageHeader from "../../components/common/PageHeader";
import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";
import EmptyState from "../../components/common/EmptyState";
import { getTasks, createTask, updateTask, deleteTask } from "../../services/housekeepingService";
import { getRooms } from "../../services/roomService";
import { getUsers } from "../../services/userService";
import { getServiceRequests, updateServiceRequest } from "../../services/serviceService";
import { getRequests, createRequest, updateRequest } from "../../services/maintenanceService";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

const initialForm = {
  room: "",
  assignedTo: "__all__",
  taskType: "cleaning",
  scheduledDate: "",
  priority: "medium",
  notes: "",
};

function Operations() {
  const [tasks, setTasks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setErrorState] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formData, setFormData] = useState(initialForm);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");

  const loadData = async () => {
    try {
      setLoading(true);
      notifyError(setErrorState, "");
      const [tasksResponse, roomsResponse, usersResponse] = await Promise.all([
        getTasks(),
        getRooms(),
        getUsers(),
      ]);

      const taskList = Array.isArray(tasksResponse)
        ? tasksResponse
        : Array.isArray(tasksResponse?.tasks)
          ? tasksResponse.tasks
          : [];
      setTasks(taskList);

      let roomList = [];
      if (Array.isArray(roomsResponse)) roomList = roomsResponse;
      else if (Array.isArray(roomsResponse?.rooms)) roomList = roomsResponse.rooms;
      else if (Array.isArray(roomsResponse?.data)) roomList = roomsResponse.data;
      else if (Array.isArray(roomsResponse?.data?.rooms)) roomList = roomsResponse.data.rooms;
      setRooms(roomList);

      let userList = [];
      if (Array.isArray(usersResponse)) userList = usersResponse;
      else if (Array.isArray(usersResponse?.users)) userList = usersResponse.users;
      else if (Array.isArray(usersResponse?.data)) userList = usersResponse.data;
      else if (Array.isArray(usersResponse?.data?.users)) userList = usersResponse.data.users;
      setUsers(userList);
    } catch (err) {
      notifyError(
        setErrorState,
        err?.response?.data?.message || err?.message || "Failed to load housekeeping data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const housekeepers = useMemo(
    () => users.filter((user) => user.role === "housekeeping" && user.isActive !== false),
    [users],
  );

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const statusMatch = statusFilter === "all" || task.status === statusFilter;
        const priorityMatch = priorityFilter === "all" || task.priority === priorityFilter;
        return statusMatch && priorityMatch;
      }),
    [tasks, statusFilter, priorityFilter],
  );

  const stats = useMemo(
    () => ({
      total: tasks.length,
      pending: tasks.filter((t) => t.status === "pending").length,
      inProgress: tasks.filter((t) => t.status === "in-progress").length,
      completed: tasks.filter((t) => t.status === "completed").length,
      highPriority: tasks.filter((t) => t.priority === "high").length,
    }),
    [tasks],
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const openCreateForm = () => {
    setEditingTask(null);
    setFormData({ ...initialForm, scheduledDate: new Date().toISOString().split("T")[0] });
    notifyError(setErrorState, "");
    setSuccess("");
    setShowForm(true);
  };

  const openEditForm = (task) => {
    setEditingTask(task);
    setFormData({
      room: task.room?._id || task.room || "",
      assignedTo: task.assignmentScope === "all" && !task.assignedTo
        ? "__all__"
        : task.assignedTo?._id || task.assignedTo || "",
      taskType: task.taskType || "cleaning",
      scheduledDate: task.scheduledDate
        ? new Date(task.scheduledDate).toISOString().split("T")[0]
        : "",
      priority: task.priority || "medium",
      status: task.status || "pending",
      notes: task.notes || "",
    });
    notifyError(setErrorState, "");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    setEditingTask(null);
    setFormData(initialForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    notifyError(setErrorState, "");
    setSuccess("");
    if (!formData.room) return notifyError(setErrorState, "Please select a room.");
    if (!formData.scheduledDate) return notifyError(setErrorState, "Please select a scheduled date.");

    try {
      setSaving(true);
      const payload = {
        room: formData.room,
        assignedTo: formData.assignedTo || "",
        taskType: formData.taskType,
        scheduledDate: formData.scheduledDate,
        priority: formData.priority,
        notes: formData.notes,
        ...(editingTask ? { status: formData.status } : {}),
      };
      if (editingTask) {
        const response = await updateTask(editingTask._id, payload);
        const updatedTask = response?.task || response;
        setTasks((prev) => prev.map((t) => (t._id === editingTask._id ? updatedTask : t)));
        setSuccess("Housekeeping task updated successfully.");
      } else {
        const response = await createTask(payload);
        const newTask = response?.task || response;
        setTasks((prev) => [...prev, newTask]);
        setSuccess("Housekeeping task created successfully.");
      }
      setShowForm(false);
      setEditingTask(null);
      setFormData(initialForm);
    } catch (err) {
      notifyError(
        setErrorState,
        err?.response?.data?.message || err?.message || "Failed to save housekeeping task.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    try {
      notifyError(setErrorState, "");
      setSuccess("");
      await deleteTask(id);
      setTasks((prev) => prev.filter((t) => t._id !== id));
      setSuccess("Housekeeping task deleted successfully.");
    } catch (err) {
      notifyError(setErrorState, err?.response?.data?.message || err?.message || "Failed to delete task.");
    }
  };

  const handleStatusChange = async (task, newStatus) => {
    try {
      notifyError(setErrorState, "");
      setSuccess("");
      const response = await updateTask(task._id, { status: newStatus });
      const updatedTask = response?.task || response;
      setTasks((prev) => prev.map((item) => (item._id === task._id ? updatedTask : item)));
      setSuccess(`Task marked as ${formatLabel(newStatus)}.`);
    } catch (err) {
      notifyError(setErrorState, err?.response?.data?.message || "Failed to update task.");
    }
  };

  const formatLabel = (val) =>
    val
      ? val
          .split("-")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ")
      : "—";
  const formatDate = (val) =>
    val
      ? new Date(val).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "2-digit",
        })
      : "—";

  const getRoomNumber = (room) => {
    if (!room) return "—";
    if (typeof room === "object") return room.roomNumber ? `Room ${room.roomNumber}` : "—";
    const found = rooms.find((item) => item._id === room);
    return found ? `Room ${found.roomNumber}` : "—";
  };

  const getHousekeeperName = (task) => {
    if (task.assignmentScope === "all" && !task.assignedTo && task.status === "pending") return "All Housekeepers";
    if (!task.assignedTo) return "Unassigned";
    const assignedTo = task.assignedTo;
    if (typeof assignedTo === "object") return assignedTo.name || "Unassigned";
    const found = users.find((item) => item._id === assignedTo);
    return found?.name || "Unassigned";
  };

  if (loading) return <Loader label="Loading housekeeping..." />;

  return (
    <div className="page-container operations-page housekeeping-manager-page">
      <PageHeader
        eyebrow="Manager Portal"
        title="Housekeeping"
        text="Manage room cleaning, inspections and housekeeping tasks."
        action={
          <button type="button" className="btn btn-primary" onClick={openCreateForm}>
            <Plus size={16} /> Add Task
          </button>
        }
      />

      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="notice" role="status">
          {success}
        </div>
      )}

      <div className="stats-grid">
        <StatCard icon={<ClipboardList />} label="Total Tasks" value={stats.total} />
        <StatCard icon={<Clock3 />} label="Pending" value={stats.pending} />
        <StatCard icon={<Sparkles />} label="In Progress" value={stats.inProgress} />
        <StatCard icon={<CheckCircle2 />} label="Completed" value={stats.completed} />
        <StatCard icon={<AlertTriangle />} label="High Priority" value={stats.highPriority} />
      </div>

      <div className="filters-row">
        <label>
          Status
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </label>
        <label>
          Priority
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="all">All Priority</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        {(statusFilter !== "all" || priorityFilter !== "all") && (
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setStatusFilter("all");
              setPriorityFilter("all");
            }}
          >
            Clear filters
          </button>
        )}
        <button type="button" className="btn btn-outline" onClick={loadData}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {showForm && (
        <section className="housekeeping-form-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">
                {editingTask ? "Edit assignment" : "New assignment"}
              </span>
              <h2>{editingTask ? "Edit Housekeeping Task" : "Create New Task"}</h2>
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={closeForm}>
              Cancel
            </button>
          </div>
          <form className="housekeeping-task-form" onSubmit={handleSubmit}>
            <div className="housekeeping-form-grid">
              <label>
                Room *
                <select name="room" value={formData.room} onChange={handleChange} required>
                  <option value="">Select Room</option>
                  {rooms.map((room) => (
                    <option key={room._id} value={room._id}>
                      Room {room.roomNumber}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Assign Housekeeper
                <select name="assignedTo" value={formData.assignedTo} onChange={handleChange}>
                  <option value="__all__">All Housekeepers</option>
                  <option value="">Unassigned</option>
                  {housekeepers.map((user) => (
                    <option key={user._id} value={user._id}>
                      {user.name}
                    </option>
                  ))}
                </select>
                <small className="field-help">Team tasks remain available until one housekeeper starts them.</small>
              </label>

              <label>
                Task Type
                <select name="taskType" value={formData.taskType} onChange={handleChange}>
                  <option value="cleaning">Cleaning</option>
                  <option value="deep-cleaning">Deep Cleaning</option>
                  <option value="inspection">Inspection</option>
                  <option value="other">Other</option>
                </select>
              </label>

              <label>
                Scheduled Date *
                <input
                  type="date"
                  name="scheduledDate"
                  value={formData.scheduledDate}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Priority
                <select name="priority" value={formData.priority} onChange={handleChange}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>

              {editingTask && <label>
                Status
                <select name="status" value={formData.status} onChange={handleChange}>
                  <option value="pending">Pending</option>
                  <option value="in-progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </label>}

              <label className="full">
                Notes
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="4"
                  placeholder="Add housekeeping instructions..."
                />
              </label>
            </div>

            <div className="housekeeping-form-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeForm}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving || rooms.length === 0}
              >
                {saving ? "Saving..." : editingTask ? "Update Task" : "Create Task"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Queue</span>
            <h2>Housekeeping Tasks</h2>
          </div>
          <span className="muted">
            {filteredTasks.length} {filteredTasks.length === 1 ? "task" : "tasks"} found
          </span>
        </div>

        {filteredTasks.length === 0 ? (
          <EmptyState
            title="No housekeeping tasks"
            text="Create a task or clear active filters to review housekeeping work."
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Task Type</th>
                  <th>Housekeeper</th>
                  <th>Scheduled</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => (
                  <tr key={task._id}>
                    <td>
                      <strong>{getRoomNumber(task.room)}</strong>
                    </td>
                    <td>{formatLabel(task.taskType)}</td>
                    <td>{getHousekeeperName(task)}{task.assignmentScope === "all" && task.status === "completed" && task.completedBy?.name ? <small className="table-subtext">Completed by {task.completedBy.name}</small> : null}</td>
                    <td>{formatDate(task.scheduledDate)}</td>
                    <td>
                      <StatusBadge value={task.priority} />
                    </td>
                    <td>
                      <StatusBadge value={task.status} />
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openEditForm(task)}
                        >
                          Edit
                        </button>
                        {task.status === "completed" ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleStatusChange(task, "pending")}
                          >
                            Reopen
                          </button>
                        ) : task.assignedTo ? (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() =>
                              handleStatusChange(
                                task,
                                task.status === "pending" ? "in-progress" : "completed",
                              )
                            }
                          >
                            {task.status === "pending" ? "Start" : "Complete"}
                          </button>
                        ) : (
                          <span className="table-subtext">Awaiting housekeeper</span>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline danger-btn btn-sm"
                          onClick={() => handleDelete(task._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default Operations;

export function Housekeeping() {
  return <Operations />;
}

export function Maintenance() {
  const [requests, setRequests] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [housekeepers, setHousekeepers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setErrorState] = useState("");
  const [message, setMessageState] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    room: "",
    title: "",
    description: "",
    priority: "medium",
    assignedTo: "",
  });

  const load = async () => {
    setLoading(true);
    notifyError(setErrorState, "");
    try {
      const [requestResponse, roomResponse, userResponse] = await Promise.all([getRequests(), getRooms(), getUsers()]);
      const requestRows = requestResponse?.requests ?? requestResponse?.data ?? requestResponse ?? [];
      const roomRows = roomResponse?.rooms ?? roomResponse?.data ?? roomResponse ?? [];
      const userRows = userResponse?.users ?? userResponse?.data?.users ?? userResponse?.data ?? userResponse ?? [];
      setRequests(Array.isArray(requestRows) ? requestRows : []);
      setRooms(Array.isArray(roomRows) ? roomRows : []);
      setHousekeepers(Array.isArray(userRows) ? userRows.filter((user) => user.role === "housekeeping" && user.isActive !== false) : []);
    } catch (err) {
      notifyError(
        setErrorState,
        err.response?.data?.message || "Failed to load maintenance requests.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const change = (event) =>
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const reset = () => {
    setEditingId(null);
    setForm({ room: "", title: "", description: "", priority: "medium", assignedTo: "" });
  };

  const edit = (request) => {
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
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.room || !form.title.trim() || !form.description.trim()) {
      return notifyError(setErrorState, "Room, title and description are required.");
    }
    setSaving(true);
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    try {
      const payload = { ...form, title: form.title.trim(), description: form.description.trim() };
      if (editingId) await updateRequest(editingId, payload);
      else await createRequest(payload);
      notifySuccess(
        setMessageState,
        editingId ? "Maintenance request updated." : "Maintenance request created.",
      );
      reset();
      await load();
    } catch (err) {
      notifyError(
        setErrorState,
        err.response?.data?.message || "Could not save maintenance request.",
      );
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (id, status) => {
    if (status === "cancelled" && !window.confirm("Cancel this maintenance request? The action will remain in the record.")) return;
    notifyError(setErrorState, "");
    try {
      await updateRequest(id, { status });
      notifySuccess(setMessageState, "Maintenance request cancelled.");
      await load();
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Could not cancel request.");
    }
  };


  return (
    <div className="page-container operations-page">
      <PageHeader
        eyebrow="Operations"
        title="Maintenance"
        text="Assign room issues to housekeeping. Work status is updated automatically when the assigned housekeeper starts and completes the task; management can cancel an open request."
        action={
          <button className="btn btn-outline" type="button" onClick={load} disabled={loading}>
            Refresh
          </button>
        }
      />
      {error && <div className="notice error">{error}</div>}
      {message && <div className="notice">{message}</div>}
      <div className="two-col">
        <form className="form-card" onSubmit={submit}>
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{editingId ? "Edit" : "New"}</span>
              <h2>{editingId ? "Edit request" : "Report an issue"}</h2>
            </div>
            {editingId && (
              <button type="button" className="btn btn-outline btn-sm" onClick={reset}>
                Cancel
              </button>
            )}
          </div>
          <div className="form-grid">
            <label className="full">
              Room
              <select name="room" value={form.room} onChange={change} required>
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
              <input name="title" value={form.title} onChange={change} required />
            </label>
            <label>
              Priority
              <select name="priority" value={form.priority} onChange={change}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
            <label>
              Assign Housekeeper
              <select name="assignedTo" value={form.assignedTo} onChange={change}>
                <option value="">Unassigned</option>
                {housekeepers.map((housekeeper) => (
                  <option key={housekeeper._id} value={housekeeper._id}>{housekeeper.name}</option>
                ))}
              </select>
              <small className="field-help">The assigned housekeeper updates the work status from their task list.</small>
            </label>
            <label className="full">
              Description
              <textarea
                name="description"
                rows="5"
                value={form.description}
                onChange={change}
                required
              />
            </label>
          </div>
          <button className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : editingId ? "Update request" : "Create request"}
          </button>
        </form>
        <section className="room-type-list-panel">
          {loading ? (
            <Loader />
          ) : !requests.length ? (
            <EmptyState title="No maintenance requests" text="Reported issues will appear here." />
          ) : (
            <div className="card-list">
              {requests.map((request) => (
                <article className="detail-card" key={request._id}>
                  <div className="feedback-card-head">
                    <div>
                      <span className="eyebrow">Room {request.room?.roomNumber || "—"}</span>
                      <h3>{request.title}</h3>
                      <p className="muted">{request.description}</p>
                    </div>
                    <StatusBadge value={request.status} />
                  </div>
                  <div className="enquiry-card-actions">
                    <StatusBadge value={request.priority || "medium"} />
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => edit(request)}
                      >
                        Edit
                      </button>
                      {!['resolved', 'cancelled'].includes(request.status) && (
                        <button
                          type="button"
                          className="btn btn-outline danger-btn btn-sm"
                          onClick={() => setStatus(request._id, "cancelled")}
                        >
                          Cancel request
                        </button>
                      )}
                    </div>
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

export function ServiceRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setErrorState] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState("all");

  const load = async () => {
    setLoading(true);
    notifyError(setErrorState, "");
    try {
      const response = await getServiceRequests();
      const rows = response?.requests ?? response?.data ?? response ?? [];
      setRequests(Array.isArray(rows) ? rows : []);
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Failed to load service requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeStatus = async (id, status) => {
    setBusyId(id);
    notifyError(setErrorState, "");
    try {
      await updateServiceRequest(id, { status });
      await load();
    } catch (err) {
      notifyError(
        setErrorState,
        err.response?.data?.message || "Could not update service request.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const visible = filter === "all" ? requests : requests.filter((item) => item.status === filter);

  return (
    <div className="page-container operations-page">
      <PageHeader
        eyebrow="Operations"
        title="Service Requests"
        text="Process guest requests and keep their stay running smoothly."
        action={
          <button type="button" className="btn btn-outline" onClick={load} disabled={loading}>
            Refresh
          </button>
        }
      />
      {error && <div className="notice error">{error}</div>}
      <div className="cms-tabs">
        {["all", "pending", "processing", "completed", "cancelled"].map((status) => (
          <button
            key={status}
            type="button"
            aria-selected={filter === status}
            onClick={() => setFilter(status)}
          >
            {status === "all" ? "All" : status.replace("-", " ")}
          </button>
        ))}
      </div>
      {loading ? (
        <Loader />
      ) : !visible.length ? (
        <EmptyState
          title="No service requests"
          text="Guest requests matching this filter will appear here."
        />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Guest</th>
                <th>Room</th>
                <th>Service</th>
                <th>Qty</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((request) => {
                const guest = request.guest?.user || request.guest;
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
                      <small className="table-subtext">{guest?.email || ""}</small>
                    </td>
                    <td>{request.room?.roomNumber || "—"}</td>
                    <td>{request.service?.name || "—"}</td>
                    <td>{request.quantity || 1}</td>
                    <td>
                      {typeof request.totalAmount === "number"
                        ? `PKR ${request.totalAmount.toLocaleString()}`
                        : "—"}
                    </td>
                    <td>
                      <StatusBadge value={request.status} />
                    </td>
                    <td>
                      <div className="table-actions">
                        {nextStatus && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busyId === request._id}
                            onClick={() => changeStatus(request._id, nextStatus)}
                          >
                            {busyId === request._id
                              ? "Saving..."
                              : nextStatus === "processing"
                                ? "Start"
                                : "Complete"}
                          </button>
                        )}
                        {request.status !== "cancelled" && request.status !== "completed" && (
                          <button
                            type="button"
                            className="btn btn-outline danger-btn btn-sm"
                            disabled={busyId === request._id}
                            onClick={() => changeStatus(request._id, "cancelled")}
                          >
                            Cancel
                          </button>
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