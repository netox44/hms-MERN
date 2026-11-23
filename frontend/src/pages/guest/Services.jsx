import { toast } from "react-toastify";
import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import ServicesAdmin from "../admin/Services";
import { getServices, createServiceRequest } from "../../services/serviceService";
import { Sparkles } from "lucide-react";
import { getMyReservations } from "../../services/reservationService";
import { getRequests, createRequest } from "../../services/maintenanceService";
import PageHeader from "../../components/common/PageHeader";
import EmptyState from "../../components/common/EmptyState";
import Loader from "../../components/common/Loader";
import { money } from "../../utils/helpers";
import StatusBadge from "../../components/common/StatusBadge";

const notifyError = (setter, value) => {
  setter(value);
  if (value) toast.error(value, { toastId: `grandelle-error-${String(value).trim()}` });
};
const notifySuccess = (setter, value) => {
  if (value) toast.success(value);
  if (setter) setter("");
};

export default function Services() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setErrorState] = useState("");
  const [message, setMessageState] = useState("");
  const [activeStays, setActiveStays] = useState([]);
  const [maintenanceRequests, setMaintenanceRequests] = useState([]);
  const [issueForm, setIssueForm] = useState({
    reservationId: "",
    title: "",
    description: "",
    priority: "medium",
  });
  const [issueSaving, setIssueSaving] = useState(false);

  useEffect(() => {
    if (!user?.role) return;
    (async () => {
      try {
        const serviceResponse = await getServices({ available: true });
        const rows = serviceResponse?.services ?? serviceResponse?.data ?? serviceResponse ?? [];
        setServices(Array.isArray(rows) ? rows : []);

        if (user.role === "guest") {
          const [reservationResponse, maintenanceResponse] = await Promise.all([
            getMyReservations(),
            getRequests(),
          ]);
          const stays = Array.isArray(reservationResponse?.reservations)
            ? reservationResponse.reservations
            : [];
          const checkedIn = stays.filter(
            (reservation) => reservation.status === "checked-in" && reservation.room?._id,
          );
          setActiveStays(checkedIn);
          setIssueForm((current) => ({
            ...current,
            reservationId: current.reservationId || checkedIn[0]?._id || "",
          }));
          setMaintenanceRequests(
            Array.isArray(maintenanceResponse?.requests) ? maintenanceResponse.requests : [],
          );
        }
      } catch (err) {
        notifyError(
          setErrorState,
          err.response?.data?.message || "Could not load hotel services and guest requests.",
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.role]);

  if (user?.role === "admin" || user?.role === "manager") return <ServicesAdmin />;

  const openRequest = (service) => {
    setSelected(service);
    setQuantity(1);
    setNotes("");
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    notifyError(setErrorState, "");
    notifySuccess(setMessageState, "");
    try {
      await createServiceRequest({
        service: selected._id,
        quantity: Number(quantity),
        notes: notes.trim(),
      });
      notifySuccess(setMessageState, "Service requested successfully.");
      setSelected(null);
    } catch (err) {
      notifyError(setErrorState, err.response?.data?.message || "Could not request service.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitMaintenanceIssue = async (event) => {
    event.preventDefault();
    if (
      !issueForm.reservationId ||
      issueForm.title.trim().length < 3 ||
      issueForm.description.trim().length < 10
    ) {
      notifyError(
        setErrorState,
        "Select your checked-in room and provide an issue title and description.",
      );
      return;
    }
    setIssueSaving(true);
    notifyError(setErrorState, "");
    try {
      const response = await createRequest({
        reservationId: issueForm.reservationId,
        title: issueForm.title.trim(),
        description: issueForm.description.trim(),
        priority: issueForm.priority,
      });
      if (response?.request) setMaintenanceRequests((items) => [response.request, ...items]);
      setIssueForm((current) => ({ ...current, title: "", description: "", priority: "medium" }));
      notifySuccess(setMessageState, "Your room maintenance report has been sent to the hotel team.");
    } catch (err) {
      notifyError(
        setErrorState,
        err.response?.data?.message || "Could not submit the maintenance report.",
      );
    } finally {
      setIssueSaving(false);
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        eyebrow={user?.role === "guest" ? "Guest portal" : `${user?.role || "Staff"} portal`}
        title="Hotel services"
        text={
          user?.role === "guest"
            ? "Add a little more comfort to your stay."
            : "View the services currently available to hotel guests."
        }
      />
      {error && <div className="notice error">{error}</div>}
      {message && <div className="notice">{message}</div>}
      {loading ? (
        <Loader />
      ) : !services.length ? (
        <EmptyState title="No services available" text="Please check back later." />
      ) : (
        <div className="service-catalog">
          {services.map((service) => (
            <article className="service-item" key={service._id}>
              <div className="service-icon">
                <Sparkles size={19} strokeWidth={1.5} />
              </div>
              <div>
                <span className="eyebrow">{service.category}</span>
                <h3>{service.name}</h3>
                <p>{service.description || "A thoughtful service for your stay."}</p>
              </div>
              <div className="service-action">
                <strong>{money(service.price || 0)}</strong>
                {user?.role === "guest" ? (
                  <button
                    className="btn btn-primary"
                    disabled={!service.isAvailable}
                    onClick={() => openRequest(service)}
                  >
                    {service.isAvailable ? "Request" : "Unavailable"}
                  </button>
                ) : (
                  <span
                    className={`status ${
                      service.isAvailable ? "status-active" : "status-inactive"
                    }`}
                  >
                    {service.isAvailable ? "Available" : "Unavailable"}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {user?.role === "guest" && (
        <section className="dashboard-section" style={{ marginTop: 28 }}>
          <div className="section-heading">
            <div>
              <span className="eyebrow">During your stay</span>
              <h2>Room maintenance</h2>
              <p className="muted">
                Report an issue in your checked-in room and follow its progress here.
              </p>
            </div>
          </div>

          {activeStays.length === 0 ? (
            <EmptyState
              title="No active checked-in room"
              text="You can report a room issue here after the front desk has checked you in."
            />
          ) : (
            <form className="form-card stack-form" onSubmit={submitMaintenanceIssue}>
              <div className="form-grid">
                <label>
                  Your room
                  <select
                    value={issueForm.reservationId}
                    onChange={(event) =>
                      setIssueForm({ ...issueForm, reservationId: event.target.value })
                    }
                    required
                  >
                    {activeStays.map((reservation) => (
                      <option key={reservation._id} value={reservation._id}>
                        Room {reservation.room.roomNumber} ·{" "}
                        {reservation.room.roomType?.name || "Current stay"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Priority
                  <select
                    value={issueForm.priority}
                    onChange={(event) =>
                      setIssueForm({ ...issueForm, priority: event.target.value })
                    }
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>
                <label className="full">
                  Issue title
                  <input
                    value={issueForm.title}
                    onChange={(event) => setIssueForm({ ...issueForm, title: event.target.value })}
                    minLength={3}
                    maxLength={100}
                    placeholder="Briefly describe the issue"
                    required
                  />
                </label>
                <label className="full">
                  Description
                  <textarea
                    value={issueForm.description}
                    onChange={(event) =>
                      setIssueForm({ ...issueForm, description: event.target.value })
                    }
                    rows={4}
                    minLength={10}
                    maxLength={1200}
                    placeholder="Share helpful details so the team can resolve it promptly..."
                    required
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button className="btn btn-primary" type="submit" disabled={issueSaving}>
                  {issueSaving ? "Submitting…" : "Report issue"}
                </button>
              </div>
            </form>
          )}

          {maintenanceRequests.length > 0 && (
            <div className="tasks-grid" style={{ marginTop: 18 }}>
              {maintenanceRequests.map((request) => (
                <article className="detail-card task-card" key={request._id}>
                  <div className="feedback-card-head">
                    <div>
                      <span className="eyebrow">Room {request.room?.roomNumber || "—"}</span>
                      <h3>{request.title}</h3>
                    </div>
                    <StatusBadge value={request.status} />
                  </div>
                  <p className="muted">{request.description}</p>
                  <small className="muted">
                    Reported{" "}
                    {request.createdAt
                      ? new Date(request.createdAt).toLocaleString()
                      : "recently"}
                  </small>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {selected && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}
        >
          <div className="modal">
            <div className="modal-head">
              <h3>{selected.name}</h3>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close">
                ×
              </button>
            </div>
            <form className="stack-form" onSubmit={submit}>
              <label>
                Quantity
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  required
                />
              </label>
              <label>
                Notes
                <textarea
                  rows="4"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Anything our team should know?"
                />
              </label>
              {error && <div className="notice error">{error}</div>}
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSelected(null)}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" disabled={submitting}>
                  {submitting ? "Requesting..." : "Confirm request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}