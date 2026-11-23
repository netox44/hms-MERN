import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, CheckCheck, Clock3, X } from "lucide-react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import { money } from "../../utils/helpers";
import { getOfferBookings, updateOfferBookingPayment, updateOfferBookingStatus } from "../../services/packageService";

const FILTERS = ["all", "pending", "confirmed", "completed", "declined", "cancelled"];
const ACTIVE_STATUSES = ["pending", "confirmed"];
const formatDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—";
const guestUser = (booking) => booking.guest?.user || booking.user || {};

export default function OfferBookings() {
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [notes, setNotes] = useState({});
  const [verifyingPayment, setVerifyingPayment] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await getOfferBookings();
      setBookings(Array.isArray(response?.bookings) ? response.bookings : []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load offer reservations.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const counts = useMemo(() => FILTERS.reduce((result, status) => {
    result[status] = status === "all" ? bookings.length : bookings.filter((item) => item.status === status).length;
    return result;
  }, {}), [bookings]);

  const visible = filter === "all" ? bookings : bookings.filter((item) => item.status === filter);

  const markFullPaymentReceived = async (booking) => {
    if (booking.paymentStatus === "paid" || !ACTIVE_STATUSES.includes(booking.status)) return;

    setVerifyingPayment(booking._id);
    try {
      const response = await updateOfferBookingPayment(booking._id, { fullPaymentDone: true });
      setBookings((current) => current.map((item) => item._id === booking._id ? response.booking : item));
      toast.success(response?.message || "Full payment marked as received.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update the payment status.");
    } finally {
      setVerifyingPayment(null);
    }
  };

  const update = async (booking, status) => {
    setUpdating(booking._id);
    try {
      const response = await updateOfferBookingStatus(booking._id, {
        status,
        staffNote: notes[booking._id] || "",
      });
      toast.success(response?.message || `Offer reservation ${status}.`);
      setBookings((current) => current.map((item) => item._id === booking._id ? response.booking : item));
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update this offer reservation.");
    } finally {
      setUpdating(null);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Commercial management" title="Offer reservations" text="Review guest bookings for published offers, confirm or decline requests, and record the final fulfilment status." />
      <section className="offer-bookings-panel">
        <div className="offer-bookings-filters" role="tablist" aria-label="Filter offer reservations">
          {FILTERS.map((status) => (
            <button key={status} type="button" role="tab" aria-selected={filter === status} className={filter === status ? "is-active" : ""} onClick={() => setFilter(status)}>
              {status === "all" ? "All reservations" : status[0].toUpperCase() + status.slice(1)} <span>{counts[status] || 0}</span>
            </button>
          ))}
        </div>

        {loading ? <Loader /> : !visible.length ? (
          <EmptyState title={filter === "all" ? "No offer reservations yet" : `No ${filter} reservations`} text="Guest offer reservations will appear here as soon as they are submitted from the website." />
        ) : (
          <div className="table-wrap offer-bookings-table-wrap">
            <table className="offer-bookings-table">
              <thead><tr><th>Offer and guest</th><th>Stay dates</th><th>Payment</th><th>Status</th><th>Team note and action</th></tr></thead>
              <tbody>
                {visible.map((booking) => {
                  const guest = guestUser(booking);
                  const canConfirm = booking.status === "pending";
                  const canComplete = booking.status === "confirmed";
                  const fullPaymentReceived = booking.paymentStatus === "paid";
                  const paymentBusy = verifyingPayment === booking._id;
                  const paymentCanBeMarked = ACTIVE_STATUSES.includes(booking.status) && !fullPaymentReceived;

                  return (
                    <tr key={booking._id}>
                      <td>
                        <strong>{booking.offerName}</strong>
                        <small className="table-subtext">{booking.reference}</small>
                        <span className="offer-booking-guest">{guest.name || "Guest"}</span>
                        <small className="table-subtext">{guest.email || ""}</small>
                        {booking.roomReservation?.room && <small className="table-subtext">Room {booking.roomReservation.room.roomNumber} · room guest offer</small>}
                      </td>
                      <td>
                        <span className="offer-booking-date"><CalendarDays size={13} /> {formatDate(booking.checkInDate)}</span>
                        <small className="table-subtext">to {formatDate(booking.checkOutDate)}</small>
                        <small className="table-subtext">{booking.guests} guests · {booking.nights} nights</small>
                      </td>
                      <td>
                        <strong>{money(booking.totalAmount || 0)}</strong>
                        <small className="table-subtext">{booking.paymentMethodLabel || "No advance required"}</small>
                        <small className="table-subtext">{booking.paymentPlanLabel || ""}</small>
                        <small className="table-subtext">Advance: {money(booking.advanceAmount || 0)} · {booking.advanceStatus || "none"}</small>

                        <div className={`offer-payment-confirmation${fullPaymentReceived ? " is-paid" : ""}`}>
                          {paymentCanBeMarked ? (
                            <label className={`offer-payment-checkbox${paymentBusy ? " is-busy" : ""}`}>
                              <input
                                type="checkbox"
                                checked={fullPaymentReceived}
                                disabled={paymentBusy || fullPaymentReceived}
                                onChange={(event) => {
                                  if (event.target.checked) markFullPaymentReceived(booking);
                                }}
                                aria-label={`Mark full payment received for ${booking.reference}`}
                              />
                              <span className="offer-payment-checkbox-indicator" aria-hidden="true">
                                {paymentBusy ? <span className="offer-payment-checkbox-spinner" /> : <Check size={13} strokeWidth={3} />}
                              </span>
                              <span className="offer-payment-checkbox-copy">
                                <strong>{paymentBusy ? "Recording payment…" : "Full Payment Done"}</strong>
                                <small>Tick once the full amount has been received</small>
                              </span>
                            </label>
                          ) : fullPaymentReceived ? (
                            <div className="offer-payment-received" role="status">
                              <span className="offer-payment-received-icon"><Check size={13} strokeWidth={3} /></span>
                              <span>
                                <strong>Full Payment Done</strong>
                                <small>Recorded by {booking.paymentVerifiedBy?.name || "hotel staff"}</small>
                              </span>
                            </div>
                          ) : (
                            <small className="offer-payment-unpaid">Full payment not recorded</small>
                          )}
                        </div>
                      </td>
                      <td><StatusBadge value={booking.status} /></td>
                      <td className="offer-booking-management-cell">
                        {booking.notes && <p className="offer-booking-guest-note">Guest note: {booking.notes}</p>}
                        {booking.staffNote && <p className="offer-booking-guest-note">Latest team note: {booking.staffNote}</p>}
                        {booking.status === "pending" || booking.status === "confirmed" ? (
                          <>
                            <textarea rows="2" maxLength={1200} value={notes[booking._id] ?? booking.staffNote ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [booking._id]: event.target.value }))} placeholder="Add a note for the guest (optional)" aria-label={`Team note for ${booking.reference}`} />
                            <div className="table-actions offer-booking-actions-cell">
                              {canConfirm && <button type="button" className="btn btn-primary" disabled={updating === booking._id || (booking.advanceAmount > 0 && booking.advanceStatus !== "paid")} onClick={() => update(booking, "confirmed")}><Check size={14} /> Confirm</button>}
                              {canConfirm && booking.advanceAmount > 0 && booking.advanceStatus !== "paid" && <small className="table-subtext">Mark full payment done before confirmation</small>}
                              {canConfirm && <button type="button" className="btn btn-outline" disabled={updating === booking._id} onClick={() => update(booking, "declined")}><X size={14} /> Decline</button>}
                              {canComplete && <button type="button" className="btn btn-primary" disabled={updating === booking._id || !fullPaymentReceived} onClick={() => update(booking, "completed")}><CheckCheck size={14} /> Complete</button>}
                              {canComplete && !fullPaymentReceived && <small className="table-subtext offer-completion-hint">Mark full payment done to enable completion.</small>}
                              <button type="button" className="btn btn-outline" disabled={updating === booking._id} onClick={() => update(booking, "cancelled")}>Cancel</button>
                            </div>
                          </>
                        ) : (
                          <small className="table-subtext">{booking.reviewedBy?.name ? `Updated by ${booking.reviewedBy.name}` : "No further action required"}</small>
                        )}
                        {updating === booking._id && <small className="table-subtext"><Clock3 size={12} /> Updating…</small>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
