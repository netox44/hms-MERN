import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { CalendarDays, Clock3, MapPin, RotateCcw, Users } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import BookingReceipt from "../../components/estate/BookingReceipt";
import {
  cancelServiceBooking,
  getMyServiceBookings,
} from "../../services/serviceBookingService";
import { money } from "../../utils/helpers";

const formatDay = (value) => {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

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

export default function ServiceBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getMyServiceBookings();
      setBookings(Array.isArray(response?.bookings) ? response.bookings : []);
    } catch (requestError) {
      setBookings([]);
      setError(
        requestError?.response?.data?.message || "Could not load your facility bookings.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const cancel = async (booking) => {
    if (!window.confirm(`Cancel your ${booking.serviceName} booking on ${formatDay(booking.date)}?`)) {
      return;
    }
    setBusyId(booking._id);
    try {
      await cancelServiceBooking(booking._id);
      toast.success("Booking cancelled.");
      await load();
    } catch (requestError) {
      toast.error(requestError?.response?.data?.message || "Could not cancel this booking.");
    } finally {
      setBusyId("");
    }
  };

  const upcoming = bookings.filter((item) => !["cancelled", "rejected", "completed"].includes(item.status));
  const history = bookings.filter((item) => ["cancelled", "rejected", "completed"].includes(item.status));

  const renderCard = (booking) => (
    <article className="service-booking-card detail-card" key={booking._id}>
      <div className="service-booking-card-head">
        <div>
          <span className="eyebrow">
            {CATEGORY_LABELS[booking.serviceCategory] || booking.serviceCategory || "Experience"}
          </span>
          <h3>{booking.serviceName || booking.service?.name || "Hotel experience"}</h3>
        </div>
        <StatusBadge value={booking.status} />
      </div>

      <div className="service-booking-facts">
        <div>
          <span>Date</span>
          <strong>
            <CalendarDays size={13} /> {formatDay(booking.date)}
          </strong>
        </div>
        <div>
          <span>Time</span>
          <strong>
            <Clock3 size={13} /> {booking.startTime} – {booking.endTime}
          </strong>
        </div>
        <div>
          <span>Guests</span>
          <strong>
            <Users size={13} /> {booking.guests}
          </strong>
        </div>
        <div>
          <span>Room</span>
          <strong>
            <MapPin size={13} /> {booking.reservation?.room?.roomNumber
              ? `Room ${booking.reservation.room.roomNumber}`
              : "Your stay"}
          </strong>
        </div>
      </div>

      <div className="service-booking-payment">
        <div>
          <span>Total</span>
          <strong>{Number(booking.totalAmount || 0) > 0 ? money(booking.totalAmount) : "On request"}</strong>
        </div>
        <div>
          <span>Payment</span>
          <strong>
            {Number(booking.paidAmount || 0) > 0
              ? `${money(booking.paidAmount)} paid`
              : "Pay at the hotel"}
          </strong>
          {booking.paymentMethodLabel && <small>{booking.paymentMethodLabel}</small>}
          {booking.paymentReference && <small>{booking.paymentReference}</small>}
        </div>
        <div>
          <span>Payment status</span>
          <strong>
            <StatusBadge value={booking.paymentStatus} />
          </strong>
        </div>
      </div>

      {booking.notes && <p className="muted service-booking-note">Your note: {booking.notes}</p>}
      {booking.staffNote && (
        <p className="service-booking-staff-note">Hotel note: {booking.staffNote}</p>
      )}

      <div className="service-booking-card-foot">
        <small>Reference {booking.reference}</small>
        <div className="service-booking-card-actions">
          <BookingReceipt booking={booking} kind="experience" />
          {["pending", "approved"].includes(booking.status) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={busyId === booking._id}
              onClick={() => cancel(booking)}
            >
              <RotateCcw size={14} /> {busyId === booking._id ? "Cancelling…" : "Cancel booking"}
            </button>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="Guest portal"
        title="Experiences & facility bookings"
        text="Reserve dining, outdoor spaces and facilities during your stay, then follow approval and payment here."
        action={
          <Link to="/experiences" className="btn btn-primary">
            Explore experiences
          </Link>
        }
      />

      {error && <div className="notice error">{error}</div>}

      {loading ? (
        <Loader />
      ) : !bookings.length ? (
        <EmptyState
          title="No facility bookings yet"
          text="Once you have a room booking, open Dining, Experiences or Gardens and choose Reserve on a listing."
        />
      ) : (
        <>
          <section className="dashboard-section">
            <div className="section-heading">
              <div>
                <span className="eyebrow">Upcoming</span>
                <h2>Current booking requests</h2>
              </div>
            </div>
            {upcoming.length ? (
              <div className="service-booking-list">{upcoming.map(renderCard)}</div>
            ) : (
              <EmptyState title="Nothing upcoming" text="All facility bookings are closed or completed." />
            )}
          </section>

          {history.length > 0 && (
            <section className="dashboard-section">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">Past & closed</span>
                  <h2>Booking history</h2>
                </div>
              </div>
              <div className="service-booking-list">{history.map(renderCard)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
