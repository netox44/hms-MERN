import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, Eye, X } from "lucide-react";
import { toast } from "react-toastify";
import { money } from "../../utils/helpers";
import { downloadBookingReceiptPdf, getBookingReceiptDetails } from "../../utils/receiptPdf";

const isReceiptAvailable = (booking, kind) => {
  const allowed = kind === "offer" ? ["confirmed", "completed"] : ["approved", "completed"];
  return allowed.includes(String(booking?.status || "").toLowerCase());
};

const Field = ({ label, value }) => (
  <div className="guest-receipt-field">
    <span>{label}</span>
    <strong>{value || "-"}</strong>
  </div>
);

export default function BookingReceipt({ booking, kind = "experience" }) {
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const available = isReceiptAvailable(booking, kind);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!available) return null;

  const details = getBookingReceiptDetails(booking, kind);
  const guest = booking?.user || booking?.guest?.user || {};
  const room = kind === "offer" ? booking?.roomReservation?.room : booking?.reservation?.room;
  const total = Number(booking?.totalAmount || 0);
  const paid = kind === "offer"
    ? booking?.paymentStatus === "paid"
      ? total
      : booking?.advanceStatus === "paid" ? Number(booking?.advanceAmount || 0) : 0
    : Number(booking?.paidAmount || 0);
  const balance = Math.max(0, total - paid);

  const download = () => {
    try {
      setDownloading(true);
      downloadBookingReceiptPdf(booking, kind);
    } catch (error) {
      console.error("Receipt PDF download failed:", error);
      toast.error("The receipt PDF could not be created. Please try again.");
    } finally {
      window.setTimeout(() => setDownloading(false), 350);
    }
  };

  const reservationRows = kind === "offer"
    ? [
        ["Offer", booking?.offerName || "Hotel offer"],
        ["Stay dates", `${new Date(booking?.checkInDate).toLocaleDateString()} - ${new Date(booking?.checkOutDate).toLocaleDateString()}`],
        ["Guests", booking?.guests || 1],
        ["Nights", booking?.nights || "-"],
        ["Room", room?.roomNumber ? `Room ${room.roomNumber}` : "Not assigned"],
      ]
    : [
        ["Experience", booking?.serviceName || booking?.service?.name || "Hotel experience"],
        ["Date", booking?.date ? new Date(`${booking.date}T12:00:00`).toLocaleDateString() : "-"],
        ["Time", `${booking?.startTime || "-"} - ${booking?.endTime || "-"}`],
        ["Guests", booking?.guests || 1],
        ["Room", room?.roomNumber ? `Room ${room.roomNumber}` : "Not assigned"],
      ];

  return (
    <>
      <div className="guest-booking-receipt-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>
          <Eye size={14} /> View receipt
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={download} disabled={downloading}>
          <Download size={14} /> {downloading ? "Preparing PDF..." : "Download PDF"}
        </button>
      </div>

      {open && createPortal(
        <div className="guest-receipt-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}>
          <section className="guest-receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="guest-receipt-title">
            <header className="guest-receipt-dialog-head">
              <div>
                <span className="guest-receipt-brand">THE GRANDELLE</span>
                <h2 id="guest-receipt-title">Reservation receipt</h2>
                <p>Your approved reservation details and payment summary</p>
              </div>
              <button type="button" className="guest-receipt-close" aria-label="Close receipt" onClick={() => setOpen(false)}>
                <X size={18} />
              </button>
            </header>

            <div className="guest-receipt-content">
              <div className="guest-receipt-confirmation">
                <span className="guest-receipt-confirmation-icon"><Check size={16} /></span>
                <div>
                  <strong>{details.statusLabel}</strong>
                  <small>{details.typeLabel} · {booking.reference}</small>
                </div>
                <span className="guest-receipt-issued">Issued {details.issuedAt}</span>
              </div>

              <section className="guest-receipt-section">
                <div className="guest-receipt-section-title">Guest details</div>
                <div className="guest-receipt-fields">
                  <Field label="Guest name" value={guest.name || "Registered guest"} />
                  <Field label="Email" value={guest.email} />
                  <Field label="Phone" value={guest.phone} />
                </div>
              </section>

              <section className="guest-receipt-section">
                <div className="guest-receipt-section-title">Reservation details</div>
                <div className="guest-receipt-fields">
                  {reservationRows.map(([label, value]) => <Field key={label} label={label} value={value} />)}
                </div>
              </section>

              <section className="guest-receipt-section">
                <div className="guest-receipt-section-title">Payment summary</div>
                <div className="guest-receipt-payment-total">
                  <span>Reservation total</span>
                  <strong>{money(total)}</strong>
                </div>
                <div className="guest-receipt-fields guest-receipt-payment-fields">
                  <Field label="Amount received" value={money(paid)} />
                  <Field label="Balance due" value={money(balance)} />
                  <Field label="Payment method" value={booking.paymentMethodLabel || "Not specified"} />
                  <Field label="Payment status" value={total <= 0 ? "No payment required" : kind === "offer" ? (booking.paymentStatus === "paid" ? "Paid in full" : booking.advanceStatus === "paid" ? "Advance verified" : Number(booking.advanceAmount || 0) > 0 ? "Awaiting verification" : "Due at the hotel") : booking.paymentStatus || "Unpaid"} />
                  {kind === "offer" && <Field label="Advance amount" value={Number(booking.advanceAmount || 0) > 0 ? money(booking.advanceAmount) : "Not required"} />}
                  {kind === "offer" && <Field label="Payment plan" value={booking.paymentPlanLabel || "-"} />}
                  {kind === "offer" && booking.paymentVerifiedAt && <Field label="Payment verified on" value={new Date(booking.paymentVerifiedAt).toLocaleString()} />}
                  {kind === "offer" && booking.paymentVerifiedBy?.name && <Field label="Payment verified by" value={booking.paymentVerifiedBy.name} />}
                </div>
              </section>

              {(booking.notes || booking.staffNote) && (
                <section className="guest-receipt-section guest-receipt-notes">
                  <div className="guest-receipt-section-title">Additional notes</div>
                  {booking.notes && <p><span>Your note</span>{booking.notes}</p>}
                  {booking.staffNote && <p><span>Hotel note</span>{booking.staffNote}</p>}
                </section>
              )}

              <div className="guest-receipt-reference">
                <span>Keep this reference for any enquiry</span>
                <strong>{booking.reference}</strong>
              </div>
            </div>

            <footer className="guest-receipt-dialog-foot">
              <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Close</button>
              <button type="button" className="btn btn-primary" onClick={download} disabled={downloading}>
                <Download size={15} /> {downloading ? "Preparing PDF..." : "Download PDF receipt"}
              </button>
            </footer>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}
