import { useMemo, useRef, useState } from "react";
import { CalendarDays, Clock3, Loader2, Users, X } from "lucide-react";
import { toast } from "react-toastify";
import { useSiteContent } from "../../context/SiteContentContext";
import { createServiceBooking } from "../../services/serviceBookingService";
import { money } from "../../utils/helpers";

const ONLINE_CODES = ["easypaisa", "jazzcash", "card"];
const WALLET_CODES = ["easypaisa", "jazzcash"];
const FALLBACK_METHODS = [
  { code: "easypaisa", label: "Easypaisa", description: "Pay from your Easypaisa wallet." },
  { code: "jazzcash", label: "JazzCash", description: "Pay from your JazzCash wallet." },
  { code: "card", label: "Debit / credit card", description: "Secure card checkout." },
];

const digitsOnly = (value) => String(value || "").replace(/\D/g, "");
const normaliseMobile = (value) => digitsOnly(value).slice(0, 11);
const mobileValid = (value) => /^03\d{9}$/.test(normaliseMobile(value));

const cardBrand = (value) => {
  const digits = digitsOnly(value);
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^62/.test(digits)) return "UnionPay";
  if (/^3[47]/.test(digits)) return "Amex";
  return "Card";
};


const luhnValid = (value) => {
  const digits = digitsOnly(value);
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
};


const expiryValid = (value) => {
  const text = String(value || "").trim();
  const match = text.match(/^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/) || text.match(/^(\d{2})(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  return new Date(year, month, 1) > new Date();
};

const todayValue = () => {
  const now = new Date();
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(now);
};

const formatDay = (value) => {
  if (!value) return "";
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

export default function ServiceBookingModal({ service, stays = [], onClose, onBooked }) {
  const { paymentMethods = [] } = useSiteContent();
  const [form, setForm] = useState(() => {
    const today = todayValue();
    const stay =
      stays.find((item) => today >= item.checkIn && today <= item.checkOut) || stays[0];
    return {
      reservationId: stay?._id || "",
      date:
        stay && today < stay.checkIn
          ? stay.checkIn
          : stay && today > stay.checkOut
            ? stay.checkOut
            : today,
      startTime: "10:00",
      endTime: "12:00",
      guests: 2,
      notes: "",
      paymentMethod: "",
      walletNumber: "",
      cardName: "",
      cardNumber: "",
      cardExpiry: "",
      cardCvv: "",
    };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [paymentErrors, setPaymentErrors] = useState({});
  const paymentsRef = useRef(null);
  const detailsRef = useRef(null);

  const methods = useMemo(() => {
    const configured = paymentMethods.filter(
      (method) => method.enabled && ONLINE_CODES.includes(method.code),
    );
    return configured.length
      ? configured.map((method) => ({
          code: method.code,
          label: method.label || method.code,
          description: method.description || "",
        }))
      : FALLBACK_METHODS;
  }, [paymentMethods]);

  const selectedStay = stays.find((item) => String(item._id) === String(form.reservationId)) || stays[0];
  const total = Math.max(0, Number(service?.price || 0));
  const method = form.paymentMethod;
  const selectedMethod = methods.find((option) => option.code === method);

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
    if (name === "paymentMethod") setPaymentErrors({});
  };

  const updatePaymentField = (field) => (event) => {
    let value = event.target.value;
    if (field === "walletNumber") value = normaliseMobile(value);
    if (field === "cardCvv") value = digitsOnly(value).slice(0, 4);
    if (field === "cardExpiry") {
      const raw = digitsOnly(value).slice(0, 4);
      value = raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw;
    }
    if (field === "cardNumber") {
      const raw = digitsOnly(value).slice(0, 19);
      value = raw.replace(/(.{4})/g, "$1 ").trim();
    }
    setForm((current) => ({ ...current, [field]: value }));
    setPaymentErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validatePayment = () => {
    const next = {};
    if (!method) {
      next.paymentMethod = "Select a payment method to confirm this booking.";
    } else if (WALLET_CODES.includes(method)) {
      if (!form.walletNumber) {
        next.walletNumber = `Enter the mobile number registered with ${selectedMethod?.label || "your wallet"}.`;
      } else if (!mobileValid(form.walletNumber)) {
        next.walletNumber = "Enter an 11-digit mobile number starting with 03.";
      }
    } else if (method === "card") {
      if (!form.cardName.trim()) next.cardName = "Enter the name printed on the card.";
      else if (form.cardName.trim().length < 3) next.cardName = "Enter the full name printed on the card.";
      if (!digitsOnly(form.cardNumber)) next.cardNumber = "Enter your card number.";
      else if (!luhnValid(form.cardNumber)) next.cardNumber = "This card number is not valid. Please check and try again.";
      if (!form.cardExpiry) next.cardExpiry = "Enter the expiry date.";
      else if (!expiryValid(form.cardExpiry)) next.cardExpiry = "Use MM/YY and make sure the card has not expired.";
      if (!form.cardCvv) next.cardCvv = "Enter the security code.";
      else if (!/^\d{3,4}$/.test(form.cardCvv)) next.cardCvv = "The security code is the 3 or 4 digit number on your card.";
    }
    setPaymentErrors(next);
    return next;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.date || !form.startTime || !form.endTime) {
      setError("Choose a date and a start and end time.");
      return;
    }
    if (form.endTime <= form.startTime) {
      setError("The end time must be after the start time.");
      return;
    }
    if (total > 0) {
      const next = validatePayment();
      if (Object.keys(next).length) {
        const target = next.paymentMethod ? paymentsRef.current : detailsRef.current;
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.querySelector("input:not([type=radio])")?.focus({ preventScroll: true });
        return;
      }
    }
    setPaymentErrors({});

    setSaving(true);
    try {
      const response = await createServiceBooking({
        service: service._id,
        reservationId: form.reservationId,
        date: form.date,
        startTime: form.startTime,
        endTime: form.endTime,
        guests: Number(form.guests),
        notes: form.notes.trim(),
        paymentMethod: total > 0 ? method : "",
      });
      toast.success(response?.message || "Booking request sent.");
      onBooked?.(response?.booking);
      onClose?.();
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
          "The booking could not be sent. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop service-booking-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}
    >
      <div className="modal service-booking-modal" role="dialog" aria-modal="true" aria-label={`Reserve ${service?.name}`}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">Reserve your place</span>
            <h3>{service?.name}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close booking form">
            <X size={17} />
          </button>
        </div>

        <form className="stack-form" onSubmit={submit}>
          {stays.length > 1 && (
            <label>
              Room stay
              <select name="reservationId" value={form.reservationId} onChange={change}>
                {stays.map((stay) => (
                  <option key={stay._id} value={stay._id}>
                    {stay.roomType} · Room {stay.roomNumber} · {formatDay(stay.checkIn)} to{" "}
                    {formatDay(stay.checkOut)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="service-booking-grid">
            <label>
              Date
              <input
                type="date"
                name="date"
                value={form.date}
                min={selectedStay?.checkIn}
                max={selectedStay?.checkOut}
                onChange={change}
                required
              />
            </label>
            <label>
              Guests
              <input
                type="number"
                name="guests"
                min="1"
                max="50"
                value={form.guests}
                onChange={change}
                required
              />
            </label>
            <label>
              From
              <input
                type="time"
                name="startTime"
                value={form.startTime}
                onChange={change}
                required
              />
            </label>
            <label>
              To
              <input
                type="time"
                name="endTime"
                value={form.endTime}
                onChange={change}
                required
              />
            </label>
          </div>

          <p className="service-booking-stay-note">
            <CalendarDays size={14} /> Available during your stay
            {selectedStay
              ? ` (${formatDay(selectedStay.checkIn)} – ${formatDay(selectedStay.checkOut)})`
              : ""}
          </p>

          <div className="service-booking-summary">
            <div>
              <span>Published fee</span>
              <strong>{total > 0 ? money(total) : "On request"}</strong>
            </div>
            <div>
              <span>Arrival slot</span>
              <strong>
                <Clock3 size={13} /> {form.startTime} – {form.endTime}
              </strong>
            </div>
            <div>
              <span>Party size</span>
              <strong>
                <Users size={13} /> {form.guests}
              </strong>
            </div>
          </div>

          {total > 0 && (
            <fieldset
              ref={paymentsRef}
              className={`service-booking-payments ${paymentErrors.paymentMethod ? "is-invalid" : ""}`}
              aria-invalid={paymentErrors.paymentMethod ? "true" : "false"}
            >
              <legend>
                Payment method <span className="is-required" aria-hidden="true">*</span>
              </legend>
              <div
                className="service-booking-methods"
                role="radiogroup"
                aria-required="true"
                aria-label="Payment method"
                aria-describedby={paymentErrors.paymentMethod ? "service-payment-error" : undefined}
              >
                {methods.map((option) => (
                  <label
                    key={option.code}
                    className={`service-booking-method ${
                      method === option.code ? "is-selected" : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.code}
                      checked={method === option.code}
                      onChange={change}
                    />
                    <strong>{option.label}</strong>
                    {option.description && <small>{option.description}</small>}
                  </label>
                ))}
              </div>
              {paymentErrors.paymentMethod && (
                <p className="service-booking-field-error" id="service-payment-error" role="alert">
                  {paymentErrors.paymentMethod}
                </p>
              )}

              {WALLET_CODES.includes(method) && (
                <div className="service-booking-details" ref={detailsRef}>
                  <label className="is-full">
                    <span>{selectedMethod?.label || "Wallet"} mobile number</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={form.walletNumber}
                      onChange={updatePaymentField("walletNumber")}
                      placeholder="03XX-XXXXXXX"
                      autoComplete="tel"
                      aria-invalid={Boolean(paymentErrors.walletNumber)}
                    />
                    {paymentErrors.walletNumber ? (
                      <small className="service-booking-input-error">{paymentErrors.walletNumber}</small>
                    ) : (
                      <small className="service-booking-input-hint">
                        Use the number registered with your {selectedMethod?.label || "wallet"} account.
                      </small>
                    )}
                  </label>
                </div>
              )}

              {method === "card" && (
                <div className="service-booking-details" ref={detailsRef}>
                  <label className="is-full">
                    <span>Name on card</span>
                    <input
                      type="text"
                      value={form.cardName}
                      onChange={updatePaymentField("cardName")}
                      placeholder="As printed on the card"
                      autoComplete="cc-name"
                      aria-invalid={Boolean(paymentErrors.cardName)}
                    />
                    {paymentErrors.cardName && (
                      <small className="service-booking-input-error">{paymentErrors.cardName}</small>
                    )}
                  </label>
                  <label className="is-full">
                    <span>
                      Card number
                      {digitsOnly(form.cardNumber).length >= 4 && (
                        <em className="service-booking-card-brand">{cardBrand(form.cardNumber)}</em>
                      )}
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.cardNumber}
                      onChange={updatePaymentField("cardNumber")}
                      placeholder="4242 4242 4242 4242"
                      autoComplete="cc-number"
                      aria-invalid={Boolean(paymentErrors.cardNumber)}
                    />
                    {paymentErrors.cardNumber && (
                      <small className="service-booking-input-error">{paymentErrors.cardNumber}</small>
                    )}
                  </label>
                  <label>
                    <span>Expiry (MM/YY)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.cardExpiry}
                      onChange={updatePaymentField("cardExpiry")}
                      placeholder="09/28"
                      autoComplete="cc-exp"
                      aria-invalid={Boolean(paymentErrors.cardExpiry)}
                    />
                    {paymentErrors.cardExpiry && (
                      <small className="service-booking-input-error">{paymentErrors.cardExpiry}</small>
                    )}
                  </label>
                  <label>
                    <span>CVV</span>
                    <input
                      type="password"
                      inputMode="numeric"
                      value={form.cardCvv}
                      onChange={updatePaymentField("cardCvv")}
                      placeholder="•••"
                      autoComplete="cc-csc"
                      aria-invalid={Boolean(paymentErrors.cardCvv)}
                    />
                    {paymentErrors.cardCvv && (
                      <small className="service-booking-input-error">{paymentErrors.cardCvv}</small>
                    )}
                  </label>
                  <p className="service-booking-detail-note is-full">
                    Card details are encrypted in transit and only the last four digits are stored.
                  </p>
                </div>
              )}

              {method && (
                <p className="service-booking-detail-note">
                  {WALLET_CODES.includes(method)
                    ? `You will confirm the payment in your ${selectedMethod?.label || "wallet"} app. The hotel never sees your PIN.`
                    : "You will receive a payment confirmation once the card is authorised."}
                </p>
              )}
            </fieldset>
          )}

          <label>
            Notes for the team
            <textarea
              name="notes"
              rows="3"
              maxLength={500}
              value={form.notes}
              onChange={change}
              placeholder="Anything we should arrange for your visit?"
            />
          </label>

          {error && <div className="notice error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? <Loader2 size={15} className="spin" /> : null}
              {saving ? "Sending request…" : total > 0 ? `Pay ${money(total)} & reserve` : "Send request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
