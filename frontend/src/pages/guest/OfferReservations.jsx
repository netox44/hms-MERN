import { useEffect, useState } from "react";
import { CalendarDays, ReceiptText } from "lucide-react";
import { toast } from "react-toastify";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import StatusBadge from "../../components/common/StatusBadge";
import BookingReceipt from "../../components/estate/BookingReceipt";
import { money } from "../../utils/helpers";
import { getMyOfferBookings } from "../../services/packageService";

const formatDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function OfferReservations() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getMyOfferBookings()
      .then((response) => { if (active) setBookings(Array.isArray(response?.bookings) ? response.bookings : []); })
      .catch((error) => { if (active) toast.error(error.response?.data?.message || "Could not load your offer reservations."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <>
      <PageHeader eyebrow="Your reservations" title="Offer reservations" text="Keep track of every offer you have reserved and the hotel team's latest confirmation." />
      {loading ? <Loader /> : !bookings.length ? (
        <EmptyState title="No offer reservations yet" text="Offers you reserve from the website will appear here with their dates, payment details and confirmation status." />
      ) : (
        <div className="offer-guest-bookings-grid">
          {bookings.map((booking) => (
            <article className="offer-guest-booking-card" key={booking._id}>
              <div className="offer-guest-booking-heading">
                <div><span className="eyebrow">{booking.reference}</span><h2>{booking.offerName}</h2></div>
                <StatusBadge value={booking.status} />
              </div>
              <div className="offer-guest-booking-meta">
                <span><CalendarDays size={14} /> {formatDate(booking.checkInDate)} to {formatDate(booking.checkOutDate)}</span>
                <span><ReceiptText size={14} /> {money(booking.totalAmount || 0)}</span>
              </div>
              <div className="offer-guest-booking-payment">
                <div><small>Advance</small><strong>{money(booking.advanceAmount || 0)}</strong></div>
                <div><small>Payment method</small><strong>{booking.paymentMethodLabel || "Not required"}</strong></div>
                <div><small>Advance status</small><strong>{booking.advanceAmount > 0 ? (booking.advanceStatus === "paid" ? "Verified" : "Awaiting verification") : "Not required"}</strong></div>
              </div>
              {booking.staffNote && <p className="offer-guest-booking-note"><strong>Message from the team</strong>{booking.staffNote}</p>}
              <BookingReceipt booking={booking} kind="offer" />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
