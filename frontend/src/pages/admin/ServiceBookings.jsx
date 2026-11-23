import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  BedDouble,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import {
  getServiceBookings,
  updateServiceBookingStatus,
} from "../../services/serviceBookingService";
import { money } from "../../utils/helpers";

const CATEGORY_LABELS = {
  "room-service": "Room service",
  laundry: "Laundry",
  transportation: "Transportation",
  "wake-up-call": "Wake-up call",
  dining: "Dining",
  wellness: "Wellness",
  experience: "Experience",
  facility: "Facility",
  outdoor: "Outdoor space",
  other: "Service",
};

const formatDay = (value) => {
  if (!value) return "Date not set";
  const parsed = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : parsed.toLocaleDateString(undefined, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const guestName = (booking) =>
  booking.guest?.user?.name ||
  booking.guest?.name ||
  booking.guest?.user?.email ||
  "Guest";

const STAFF_ACTIONS = {
  pending: ["approved", "rejected"],
  approved: ["completed", "cancelled"],
};

export default function ServiceBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const loadBookings = useCallback(async ({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await getServiceBookings();
      setBookings(Array.isArray(response?.bookings) ? response.bookings : []);
    } catch (requestError) {
      const message =
        requestError?.response?.data?.message ||
        "Could not load facility bookings. Check your staff account permissions and try again.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const changeStatus = async (booking, nextStatus) => {
    const actionLabels = {
      approved: "approve",
      rejected: "decline",
      completed: "mark as completed",
      cancelled: "cancel",
    };
    const action = actionLabels[nextStatus] || "update";
    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${booking.serviceName || "this booking"} for ${guestName(booking)}?`,
    );
    if (!confirmed) return;

    const note = window.prompt(
      "Add a note for the guest (optional):",
      booking.staffNote || "",
    );
    if (note === null) return;

    setBusyId(booking._id);
    try {
      const response = await updateServiceBookingStatus(booking._id, {
        status: nextStatus,
        note,
      });
      const updated = response?.booking;
      if (updated?._id) {
        setBookings((current) =>
          current.map((item) => (item._id === updated._id ? updated : item)),
        );
      } else {
        await loadBookings({ quiet: true });
      }
      toast.success(
        response?.message ||
          (nextStatus === "approved"
            ? "Facility booking approved."
            : "Facility booking updated."),
      );
    } catch (requestError) {
      toast.error(
        requestError?.response?.data?.message ||
          "Could not update this facility booking.",
      );
    } finally {
      setBusyId("");
    }
  };

  const counts = useMemo(() => {
    return bookings.reduce(
      (result, booking) => {
        result.all += 1;
        if (result[booking.status] !== undefined) result[booking.status] += 1;
        return result;
      },
      { all: 0, pending: 0, approved: 0, completed: 0, rejected: 0, cancelled: 0 },
    );
  }, [bookings]);

  const visibleBookings = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bookings.filter((booking) => {
      const matchesStatus =
        statusFilter === "all" || booking.status === statusFilter;
      if (!matchesStatus) return false;
      if (!query) return true;
      const values = [
        guestName(booking),
        booking.guest?.user?.email,
        booking.serviceName,
        booking.service?.name,
        booking.reference,
        booking.reservation?.room?.roomNumber,
      ];
      return values.some((value) =>
        String(value || "").toLowerCase().includes(query),
      );
    });
  }, [bookings, search, statusFilter]);

  if (loading) return <Loader />;

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Reservations"
        title="Facility bookings"
        text="Review guest requests for dining, experiences, gardens and other hotel facilities."
        action={
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => loadBookings({ quiet: true })}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "spin" : ""} />
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      {error && <div className="notice error">{error}</div>}

      <div className="facility-booking-stats">
        {[
          ["All requests", counts.all],
          ["Pending review", counts.pending],
          ["Approved", counts.approved],
          ["Completed", counts.completed],
        ].map(([label, count]) => (
          <div className="facility-booking-stat" key={label}>
            <span>{label}</span>
            <strong>{count}</strong>
          </div>
        ))}
      </div>

      <section className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">Guest requests</span>
            <h2>All facility reservations</h2>
          </div>
          <strong className="muted">{visibleBookings.length} shown</strong>
        </div>

        <div className="facility-booking-toolbar">
          <label className="search-field">
            <Search size={16} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search guest, service, room or reference…"
              aria-label="Search facility bookings"
            />
          </label>
          <label className="sr-only" htmlFor="facility-booking-status">
            Filter facility bookings by status
          </label>
          <select
            id="facility-booking-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="completed">Completed</option>
            <option value="rejected">Declined</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        {!visibleBookings.length ? (
          <EmptyState
            title={bookings.length ? "No matching bookings" : "No facility bookings yet"}
            text={
              bookings.length
                ? "Try another search term or status filter."
                : "New guest facility and experience reservations will appear here."
            }
          />
        ) : (
          <div className="service-booking-list">
            {visibleBookings.map((booking) => {
              const actions = STAFF_ACTIONS[booking.status] || [];
              const roomNumber = booking.reservation?.room?.roomNumber;
              const email = booking.guest?.user?.email || booking.guest?.email;
              const busy = busyId === booking._id;

              return (
                <article className="service-booking-card detail-card" key={booking._id}>
                  <div className="service-booking-card-head">
                    <div>
                      <span className="eyebrow">
                        {CATEGORY_LABELS[booking.serviceCategory] ||
                          booking.serviceCategory ||
                          "Facility"}
                      </span>
                      <h3>{booking.serviceName || booking.service?.name || "Hotel experience"}</h3>
                    </div>
                    <StatusBadge value={booking.status} />
                  </div>

                  <div className="service-booking-facts">
                    <div>
                      <span>Guest</span>
                      <strong>{guestName(booking)}</strong>
                      {email && <small>{email}</small>}
                    </div>
                    <div>
                      <span>Date</span>
                      <strong><CalendarDays size={13} /> {formatDay(booking.date)}</strong>
                    </div>
                    <div>
                      <span>Time</span>
                      <strong><Clock3 size={13} /> {booking.startTime} – {booking.endTime}</strong>
                    </div>
                    <div>
                      <span>Party</span>
                      <strong><Users size={13} /> {booking.guests || 1}</strong>
                    </div>
                    <div>
                      <span>Room</span>
                      <strong><BedDouble size={13} /> {roomNumber ? `Room ${roomNumber}` : "—"}</strong>
                    </div>
                  </div>

                  <div className="service-booking-payment">
                    <div>
                      <span>Total</span>
                      <strong>{Number(booking.totalAmount || 0) > 0 ? money(booking.totalAmount) : "On request"}</strong>
                    </div>
                    <div>
                      <span>Paid</span>
                      <strong>{money(booking.paidAmount || 0)}</strong>
                      {booking.paymentMethodLabel && <small>{booking.paymentMethodLabel}</small>}
                    </div>
                    <div>
                      <span>Payment status</span>
                      <strong><StatusBadge value={booking.paymentStatus || "unpaid"} /></strong>
                    </div>
                  </div>

                  {booking.notes && (
                    <p className="muted service-booking-note">Guest note: {booking.notes}</p>
                  )}
                  {booking.staffNote && (
                    <p className="service-booking-staff-note">Staff note: {booking.staffNote}</p>
                  )}

                  <div className="service-booking-card-foot">
                    <small>
                      Reference {booking.reference || "—"}
                      {booking.reviewedBy?.name ? ` · Reviewed by ${booking.reviewedBy.name}` : ""}
                    </small>
                    {actions.length > 0 && (
                      <div className="service-booking-card-actions">
                        {actions.includes("approved") && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => changeStatus(booking, "approved")}
                          >
                            <Check size={14} /> {busy ? "Saving…" : "Approve"}
                          </button>
                        )}
                        {actions.includes("rejected") && (
                          <button
                            type="button"
                            className="btn btn-outline danger-btn btn-sm"
                            disabled={busy}
                            onClick={() => changeStatus(booking, "rejected")}
                          >
                            <X size={14} /> Decline
                          </button>
                        )}
                        {actions.includes("completed") && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => changeStatus(booking, "completed")}
                          >
                            <CheckCircle2 size={14} /> Mark complete
                          </button>
                        )}
                        {actions.includes("cancelled") && (
                          <button
                            type="button"
                            className="btn btn-outline danger-btn btn-sm"
                            disabled={busy}
                            onClick={() => changeStatus(booking, "cancelled")}
                          >
                            <X size={14} /> Cancel
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
