import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { Check, Printer, ReceiptText, ShieldCheck } from "lucide-react";
import { getReservationById, modifyReservation } from "../../services/reservationService";
import Loader from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import { date, money } from "../../utils/helpers";

const toDateInput = (value) => {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
};

const todayInput = () => {
  const today = new Date();
  const local = new Date(today.getTime() - today.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export default function ReservationDetails() {
  const { id } = useParams();
  const location = useLocation();
  const justBooked = new URLSearchParams(location.search).get("booked") === "1";
  const [reservation, setReservation] = useState(null);
  const [stayNotes, setStayNotes] = useState({ checkIn: "", checkOut: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    checkInDate: "",
    checkOutDate: "",
    adults: 1,
    children: 0,
    specialRequests: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getReservationById(id);
      const item = response?.reservation || response?.data || response;
      setReservation(item);
      setStayNotes({
        checkIn: String(response?.stayNotes?.checkIn || "").trim(),
        checkOut: String(response?.stayNotes?.checkOut || "").trim(),
      });
      setForm({
        checkInDate: toDateInput(item.checkInDate),
        checkOutDate: toDateInput(item.checkOutDate),
        adults: Number(item.adults || 1),
        children: Number(item.children || 0),
        specialRequests: item.specialRequests || "",
      });
    } catch (err) {
      setError(err.response?.data?.message || "Could not load this reservation.");
      setReservation(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (justBooked) window.scrollTo({ top: 0, behavior: "auto" });
  }, [justBooked]);

  const advanceAmount = Number(reservation?.advanceAmount || 0);
  const advancePaid = reservation?.advanceStatus === "paid" && advanceAmount > 0;
  const advancePending = reservation?.advanceStatus === "pending" && advanceAmount > 0;
  const totalAmount = Number(reservation?.totalAmount || 0);
  const balanceAtHotel = Math.max(0, Math.round((totalAmount - advanceAmount) * 100) / 100);
  const advanceMasked = reservation?.advanceCardLast4
    ? `Card •••• ${reservation.advanceCardLast4}`
    : reservation?.advanceWalletLast4
      ? `Wallet •••• ${reservation.advanceWalletLast4}`
      : "";

  const canModify = reservation
    && !["checked-in", "checked-out", "cancelled"].includes(reservation.status)
    && reservation.paymentStatus !== "paid";

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.checkInDate || !form.checkOutDate || form.checkOutDate <= form.checkInDate) {
      setError("Choose a valid arrival and departure date. Departure must be after arrival.");
      return;
    }
    const adults = Number(form.adults);
    const children = Number(form.children);
    if (!Number.isInteger(adults) || adults < 1 || !Number.isInteger(children) || children < 0) {
      setError("Enter a valid number of adults and children.");
      return;
    }
    try {
      setSaving(true);
      const response = await modifyReservation(id, {
        ...form,
        adults,
        children,
      });
      const updated = response?.reservation || response?.data || response;
      setReservation(updated);
      setForm({
        checkInDate: toDateInput(updated.checkInDate),
        checkOutDate: toDateInput(updated.checkOutDate),
        adults: Number(updated.adults || 1),
        children: Number(updated.children || 0),
        specialRequests: updated.specialRequests || "",
      });
      toast.success(response?.message || "Reservation updated successfully.");
    } catch (err) {
      const message = err.response?.data?.message || "Unable to update this reservation.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;
  if (!reservation) {
    return (
      <div className="detail-card">
        <EmptyState title="Reservation not found" text={error || "This reservation may have been removed."} />
        <div className="table-actions">
          <Link to="/dashboard/reservations" className="btn btn-outline">Back to reservations</Link>
        </div>
      </div>
    );
  }

  const today = todayInput();
  const reference = String(reservation._id || "").slice(-8).toUpperCase();
  return (
    <div className="page-container">
      {justBooked && (
        <section className="detail-card booking-receipt" aria-label="Booking receipt">
          <div className="booking-receipt-head">
            <span className="booking-receipt-icon"><Check size={26} strokeWidth={2} /></span>
            <div>
              <span className="eyebrow">Reservation confirmed</span>
              <h1>Thank you — your room is reserved.</h1>
              <p>
                {advancePaid
                  ? <>Your advance payment of <strong>{money(advanceAmount)}</strong> was received successfully{advanceMasked ? ` (${advanceMasked})` : ""}. The confirmation below is your booking receipt.</>
                  : advancePending
                    ? <>Your advance payment of <strong>{money(advanceAmount)}</strong> is recorded as pending. The hotel will confirm your payment and send the receipt details.</>
                    : "Your reservation has been confirmed. The confirmation below is your booking receipt."}
              </p>
            </div>
          </div>

          <div className="booking-receipt-reference">
            <span><ReceiptText size={15} /> Booking reference</span>
            <strong>{reference}</strong>
          </div>

          <div className="detail-facts-grid">
            <div><span>Room</span><strong>{reservation.room?.roomType?.name || "Room"} {reservation.room?.roomNumber ? `· ${reservation.room.roomNumber}` : ""}</strong></div>
            <div><span>Arrival</span><strong>{date(reservation.checkInDate)}</strong></div>
            <div><span>Departure</span><strong>{date(reservation.checkOutDate)}</strong></div>
            <div><span>Guests</span><strong>{reservation.adults || 1} adults, {reservation.children || 0} children</strong></div>
            <div><span>Total stay</span><strong>{money(totalAmount)}</strong></div>
            <div><span>Paid now</span><strong>{advancePaid || advancePending ? money(advanceAmount) : money(0)}</strong></div>
            <div><span>Balance at hotel</span><strong>{money(balanceAtHotel)}</strong></div>
            <div><span>Payment method</span><strong>{reservation.advanceMethodLabel || reservation.paymentMethodLabel || "To be confirmed"}</strong></div>
          </div>

          {advancePaid && reservation.advanceReference && (
            <div className="booking-receipt-transaction">
              <div><span>Transaction ID</span><strong>{reservation.advanceReference}</strong></div>
              {advanceMasked && <div><span>Payment instrument</span><strong>{advanceMasked}</strong></div>}
              {reservation.advancePaidAt && <div><span>Paid at</span><strong>{new Date(reservation.advancePaidAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</strong></div>}
            </div>
          )}

          <p className="booking-receipt-secure"><ShieldCheck size={15} /> Payments are processed over an encrypted connection. Keep this receipt for your records.</p>

          <div className="table-actions">
            <button type="button" className="btn btn-outline" onClick={() => window.print()}>
              <Printer size={15} /> Print receipt
            </button>
            <Link to="/dashboard/reservations" className="btn btn-primary">View my reservations</Link>
          </div>
        </section>
      )}

      <PageHeader
        eyebrow="Guest portal"
        title="Reservation details"
        text="Review your stay, payment progress and any special requests."
        action={<Link to="/dashboard/reservations" className="btn btn-outline">All reservations</Link>}
      />

      <div className="detail-card">
        <div>
          <span className="eyebrow">Reservation reference</span>
          <h1>Room {reservation.room?.roomNumber || "—"} · {date(reservation.checkInDate)}</h1>
          <StatusBadge value={reservation.status} />
        </div>
        <div className="detail-facts-grid">
          <div><span>Room category</span><strong>{reservation.room?.roomType?.name || "—"}</strong></div>
          <div><span>Check in</span><strong>{date(reservation.checkInDate)}</strong></div>
          <div><span>Check out</span><strong>{date(reservation.checkOutDate)}</strong></div>
          <div><span>Guests</span><strong>{reservation.adults || 1} adults, {reservation.children || 0} children</strong></div>
          <div><span>Payment status</span><strong><StatusBadge value={reservation.paymentStatus || "unpaid"} /></strong></div>
          {advanceAmount > 0 && <div><span>Advance {reservation.advanceStatus === "paid" ? "paid" : "requested"}</span><strong>{money(advanceAmount)}</strong></div>}
          {advanceAmount > 0 && <div><span>Balance at hotel</span><strong>{money(balanceAtHotel)}</strong></div>}
          <div><span>Selected payment method</span><strong>{reservation.paymentMethodLabel || "To be confirmed"}</strong></div>
          <div><span>Selected payment plan</span><strong>{reservation.paymentPlanLabel || "To be confirmed"}</strong></div>
          {Number(reservation.depositPercentage) > 0 && <div><span>Deposit share ({reservation.depositPercentage}%)</span><strong>{money(reservation.requestedDeposit)}</strong></div>}
          <div><span>Total</span><strong>{money(totalAmount)}</strong></div>
        </div>
        <div className="reservation-requests">
          <span className="eyebrow">Special requests</span>
          <p>{reservation.specialRequests || "No special requests were added."}</p>
        </div>
        <p className="muted">Your advance payment and method are saved with this reservation. The final payable amount and full payment history are shown on your bill.</p>
      </div>

      {(stayNotes.checkIn || stayNotes.checkOut) && (
        <div className="detail-card">
          <div>
            <span className="eyebrow">From the front desk</span>
            <h2>Notes for your stay</h2>
          </div>
          {stayNotes.checkIn && <p><strong>Check-in:</strong> {stayNotes.checkIn}</p>}
          {stayNotes.checkOut && <p><strong>Check-out:</strong> {stayNotes.checkOut}</p>}
        </div>
      )}

      <section className="form-card reservation-edit-card">
        <div>
          <span className="eyebrow">Stay management</span>
          <h2>Modify your reservation</h2>
          <p className="muted">Changes are checked against live room availability and the room's guest capacity. The total is recalculated using the current nightly rate.</p>
          {justBooked && <p className="notice">Your booking is confirmed and your advance payment is recorded — no further action is needed. Use this form only if you want to change dates or guests later.</p>}
        </div>
        {!canModify ? (
          <p className="notice">This reservation cannot be changed online. For completed, cancelled, checked-in or fully paid stays, contact the front desk for assistance.</p>
        ) : (
          <form className="form-grid" onSubmit={onSubmit}>
            {error && <p className="notice error form-span-2">{error}</p>}
            <label className="form-field">
              <span>Check-in date</span>
              <input type="date" name="checkInDate" min={today} value={form.checkInDate} onChange={onChange} required />
            </label>
            <label className="form-field">
              <span>Check-out date</span>
              <input type="date" name="checkOutDate" min={form.checkInDate || today} value={form.checkOutDate} onChange={onChange} required />
            </label>
            <label className="form-field">
              <span>Adults</span>
              <input type="number" name="adults" min="1" max="20" value={form.adults} onChange={onChange} required />
            </label>
            <label className="form-field">
              <span>Children</span>
              <input type="number" name="children" min="0" max="19" value={form.children} onChange={onChange} required />
            </label>
            <label className="form-field form-span-2">
              <span>Special requests</span>
              <textarea name="specialRequests" rows="3" maxLength="1200" value={form.specialRequests} onChange={onChange} placeholder="Optional requests for your stay" />
            </label>
            <div className="full">
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? "Saving changes…" : "Save reservation changes"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
