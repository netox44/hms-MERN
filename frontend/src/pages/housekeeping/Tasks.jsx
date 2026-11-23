import { toast } from "react-toastify";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  RefreshCw,
  Sparkles,
  Wrench,
} from "lucide-react";
import { getTasks, updateTask } from "../../services/housekeepingService";
import { getRequests, createRequest } from "../../services/maintenanceService";
import { useAuth } from "../../context/AuthContext";
import Loader from "../../components/common/Loader";
import PageHeader from "../../components/common/PageHeader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import StatCard from "../../components/common/StatCard";
import Modal from "../../components/common/Modal";

const notifyError = (value) => {
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const format = (value) =>
  String(value || "")
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
const emptyIssue = { title: "", description: "", priority: "medium" };

export default function HousekeepingTasks() {
  const { user } = useAuth();
  const isManager = ["admin", "manager"].includes(String(user?.role || "").toLowerCase());
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState("");
  const [savingIssue, setSavingIssue] = useState(false);
  const [error, setError] = useState("");
  const [issueTask, setIssueTask] = useState(null);
  const [issueForm, setIssueForm] = useState(emptyIssue);
  const [statusFilter, setStatusFilter] = useState("all");

  const load = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setLoading(true);
      setError("");
      const [taskResponse, issueResponse] = await Promise.all([getTasks(), getRequests()]);
      setTasks(Array.isArray(taskResponse?.tasks) ? taskResponse.tasks : []);
      setIssues(Array.isArray(issueResponse?.requests) ? issueResponse.requests : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load housekeeping work.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const counts = useMemo(
    () => ({
      all: tasks.length,
      pending: tasks.filter((t) => t.status === "pending").length,
      inProgress: tasks.filter((t) => t.status === "in-progress").length,
      completed: tasks.filter((t) => t.status === "completed").length,
      active: tasks.filter((t) => t.status !== "completed").length,
    }),
    [tasks],
  );

  const visibleTasks = useMemo(
    () =>
      statusFilter === "all"
        ? tasks
        : tasks.filter((task) => task.status === statusFilter),
    [tasks, statusFilter],
  );

  const changeStatus = async (task, status) => {
    try {
      setUpdating(task._id);
      setError("");
      const response = await updateTask(task._id, { status });
      const updated = response?.task || response;
      setTasks((items) => items.map((item) => (item._id === task._id ? updated : item)));
      toast.success(status === "completed" ? "Task completed." : "Task started.");
      if (task.taskType === "maintenance") await load();
    } catch (err) {
      notifyError(err?.response?.data?.message || "Unable to update the task.");
    } finally {
      setUpdating("");
    }
  };

  const openIssueForm = (task) => {
    setIssueTask(task);
    setIssueForm(emptyIssue);
    setError("");
  };

  const submitIssue = async (event) => {
    event.preventDefault();
    if (!issueTask?.room?._id || !issueForm.title.trim() || !issueForm.description.trim()) {
      setError("Add an issue title and description before submitting.");
      return;
    }
    try {
      setSavingIssue(true);
      setError("");
      const response = await createRequest({
        room: issueTask.room._id,
        title: issueForm.title.trim(),
        description: issueForm.description.trim(),
        priority: issueForm.priority,
      });
      const created = response?.request;
      if (created) setIssues((items) => [created, ...items]);
      toast.success("Maintenance issue reported to management.");
      setIssueTask(null);
      setIssueForm(emptyIssue);
    } catch (err) {
      setError(err?.response?.data?.message || "The maintenance issue could not be reported.");
    } finally {
      setSavingIssue(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Housekeeping"
        title={isManager ? "Housekeeping & Maintenance Tasks" : "Team Tasks"}
        text={
          isManager
            ? `Review operational assignments and maintenance reports. ${counts.active} task${
                counts.active === 1 ? " is" : "s are"
              } currently active.`
            : `Your assigned tasks and available team-wide work. ${counts.active} task${
                counts.active === 1 ? " is" : "s are"
              } currently active.`
        }
        action={
          <button
            className="btn btn-outline"
            type="button"
            onClick={() => load()}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {error && !issueTask && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}

      {!loading && (
        <div className="stats-grid">
          <StatCard icon={<ClipboardCheck />} label="Active queue" value={counts.active} />
          <StatCard icon={<Clock3 />} label="Pending" value={counts.pending} />
          <StatCard icon={<Sparkles />} label="In progress" value={counts.inProgress} />
          <StatCard icon={<CheckCircle2 />} label="Completed" value={counts.completed} />
        </div>
      )}

      {!loading && tasks.length > 0 && (
        <div className="cms-tabs" role="tablist" aria-label="Filter housekeeping tasks">
          {[
            ["all", `All (${counts.all})`],
            ["pending", `Pending (${counts.pending})`],
            ["in-progress", `In progress (${counts.inProgress})`],
            ["completed", `Completed (${counts.completed})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={statusFilter === key}
              onClick={() => setStatusFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <Loader label="Loading your tasks..." />
      ) : visibleTasks.length === 0 ? (
        <EmptyState
          title={
            tasks.length
              ? `No ${statusFilter.replace("-", " ")} tasks`
              : isManager
                ? "No operational tasks yet"
                : "No tasks assigned"
          }
          text={
            tasks.length
              ? "Switch to another status tab to see the rest of your queue."
              : isManager
                ? "Housekeeping and maintenance assignments created by the team will appear here for review."
                : "When a manager assigns housekeeping or maintenance work to you, it will appear here and in your notifications."
          }
        />
      ) : (
        <div className="tasks-grid">
          {visibleTasks.map((task) => {
            const isMaintenance = task.taskType === "maintenance";
            const assignedToId = task.assignedTo?._id || task.assignedTo;
            const isSharedCompletedTask = task.assignmentScope === "all" && task.status === "completed";
            const assignedToAnother = !isManager && !isSharedCompletedTask
              && Boolean(assignedToId && String(assignedToId) !== String(user?._id));
            const canProcess = isManager || !assignedToAnother;
            const canReportIssue =
              !isManager &&
              !assignedToAnother &&
              task.status === "in-progress" &&
              !isMaintenance &&
              task.room?._id;
            return (
              <article className="detail-card task-card" key={task._id}>
                <div className="feedback-card-head">
                  <div>
                    <span className="eyebrow">
                      {isMaintenance ? "Maintenance" : `Room ${task.room?.roomNumber || "—"}`}
                    </span>
                    <h2>{isMaintenance ? "Maintenance" : format(task.taskType)}</h2>
                  </div>
                  <div className="task-card-badges">
                    <StatusBadge value={task.priority || "medium"} />
                    <StatusBadge value={task.status} />
                  </div>
                </div>

                <p className="muted">{task.notes || "No additional instructions."}</p>

                <div className="detail-facts-grid">
                  <div>
                    <span>Scheduled</span>
                    <strong>
                      {task.scheduledDate
                        ? new Date(task.scheduledDate).toLocaleDateString()
                        : "—"}
                    </strong>
                  </div>
                  <div>
                    <span>Assigned to</span>
                    <strong>{task.assignmentScope === "all" && task.status === "pending" && !task.assignedTo
                      ? "All Housekeepers"
                      : task.assignmentScope === "all" && task.status === "completed"
                        ? "Team task"
                        : task.assignedTo?.name || "Unassigned"}</strong>
                  </div>
                </div>

                <div className="task-responsibility-row">
                  {task.assignedBy?.name && (
                    <span>Assigned by: <strong>{task.assignedBy.name}</strong></span>
                  )}
                  {task.startedBy?.name && (
                    <span>
                      Started by: <strong>{task.startedBy.name}</strong> ·{" "}
                      {task.startedAt ? new Date(task.startedAt).toLocaleString() : "—"}
                    </span>
                  )}
                  {task.completedBy?.name && (
                    <span>
                      Completed by: <strong>{task.completedBy.name}</strong> ·{" "}
                      {task.completedAt ? new Date(task.completedAt).toLocaleString() : "—"}
                    </span>
                  )}
                  {task.assignmentScope === "all" && task.status === "pending" && !task.assignedTo && (
                    <span>Available to the team. The first housekeeper to start this task will take ownership.</span>
                  )}
                </div>

                {(canProcess || canReportIssue) && (
                  <div className="table-actions task-card-actions">
                    {canProcess && task.status === "pending" && (
                      <button
                        className="btn btn-primary"
                        type="button"
                        disabled={updating === task._id}
                        onClick={() => changeStatus(task, "in-progress")}
                      >
                        {updating === task._id
                          ? "Updating…"
                          : isMaintenance
                            ? "Start maintenance"
                            : "Claim & start task"}
                      </button>
                    )}
                    {canProcess && task.status === "in-progress" && (
                      <button
                        className="btn btn-primary"
                        type="button"
                        disabled={updating === task._id}
                        onClick={() => changeStatus(task, "completed")}
                      >
                        {updating === task._id
                          ? "Updating…"
                          : isMaintenance
                            ? "Mark resolved"
                            : "Mark completed"}
                      </button>
                    )}
                    {canReportIssue && (
                      <button
                        className="btn btn-outline"
                        type="button"
                        onClick={() => openIssueForm(task)}
                      >
                        <Wrench size={15} /> Report room issue
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!isManager && issues.length > 0 && (
        <section className="dashboard-section" style={{ marginTop: 26 }}>
          <div className="section-heading">
            <div>
              <span className="eyebrow">Maintenance follow-up</span>
              <h2>Team maintenance coordination</h2>
            </div>
          </div>
          <div className="tasks-grid">
            {issues.map((issue) => (
              <article className="detail-card task-card" key={issue._id}>
                <div className="feedback-card-head">
                  <div>
                    <span className="eyebrow">Room {issue.room?.roomNumber || "—"}</span>
                    <h3>{issue.title}</h3>
                  </div>
                  <div className="task-card-badges">
                    <StatusBadge value={issue.priority || "medium"} />
                    <StatusBadge value={issue.status} />
                  </div>
                </div>
                <p className="muted">{issue.description}</p>
                <div className="task-responsibility-row">
                  <span>
                    Reported by {issue.reportedBy?.name || "Staff member"} ·{" "}
                    {issue.createdAt ? new Date(issue.createdAt).toLocaleString() : "recently"}
                  </span>
                  <span>
                    Assigned to: {issue.assignedTo?.name || "Awaiting assignment"}
                    {issue.assignedBy?.name ? ` · Assigned by ${issue.assignedBy.name}` : ""}
                  </span>
                  {issue.resolvedBy?.name && (
                    <span>
                      Resolved by {issue.resolvedBy.name} ·{" "}
                      {issue.resolvedAt ? new Date(issue.resolvedAt).toLocaleString() : "—"}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <Modal
        open={Boolean(issueTask)}
        title="Report a room issue"
        onClose={() => !savingIssue && setIssueTask(null)}
      >
        <form className="stack-form" onSubmit={submitIssue} noValidate>
          <p className="muted">
            Room {issueTask?.room?.roomNumber || "—"}. The report will be sent to management for
            review and assignment.
          </p>
          <label>
            Issue title
            <input
              value={issueForm.title}
              onChange={(event) => setIssueForm({ ...issueForm, title: event.target.value })}
              maxLength={100}
              required
            />
          </label>
          <label>
            Description
            <textarea
              value={issueForm.description}
              onChange={(event) =>
                setIssueForm({ ...issueForm, description: event.target.value })
              }
              rows={4}
              maxLength={1200}
              required
            />
          </label>
          <label>
            Priority
            <select
              value={issueForm.priority}
              onChange={(event) => setIssueForm({ ...issueForm, priority: event.target.value })}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setIssueTask(null)}
              disabled={savingIssue}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={savingIssue}>
              {savingIssue ? "Submitting..." : "Submit report"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}