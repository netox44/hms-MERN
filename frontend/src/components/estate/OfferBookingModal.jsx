import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Users,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import { useSiteContent } from "../../context/SiteContentContext";
import { createOfferBooking } from "../../services/packageService";
import { money } from "../../utils/helpers";

const WALLET_CODES = ["easypaisa", "jazzcash"];
const ONLINE_CODES = ["easypaisa", "jazzcash", "card"];
const digitsOnly = (value) => String(value || "").replace(/\D/g, "");
const normaliseMobile = (value) => digitsOnly(value).slice(0, 11);
const mobileValid = (value) => /^03\d{9}$/.test(normaliseMobile(value));
const cnicValid = (value) => /^\d{13}$/.test(digitsOnly(value));

const todayValue = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

const addDays = (value, amount) => {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
};

const formatDay = (value) => {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00.000Z`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
};

const luhnValid = (value) => {
  const digits = digitsOnly(value);
  if (digits.length < 12) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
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
  const match = String(value || "").trim().match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!match) return false;
  return new Date(2000 + Number(match[2]), Number(match[1]), 1) > new Date();
};

const cardBrand = (value) => {
  const digits = digitsOnly(value);
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^62/.test(digits)) return "UnionPay";
  if (/^3[47]/.test(digits)) return "Amex";
  return "Card";
};

const initialDates = (offer, stay) => {
  const today = todayValue();
  const validFrom = offer?.validFrom ? new Date(offer.validFrom).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }) : "";
  const start = stay
    ? [today, stay.checkIn, validFrom].filter(Boolean).sort().slice(-1)[0]
    : [addDays(today, 1), validFrom].filter(Boolean).sort().slice(-1)[0];
  const stayEnd = stay?.checkOut || "";
  const offerEnd = offer?.validTo
    ? addDays(new Date(offer.validTo).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }), 1)
    : "";
  const endLimits = [stayEnd, offerEnd].filter(Boolean).sort();
  const endLimit = endLimits[0] || "";
  let end = addDays(start, 1);
  if (endLimit && end > endLimit) end = endLimit;
  return { checkInDate: start, checkOutDate: end };
};

export default function OfferBookingModal({ offer, stays = [], onClose, onBooked }) {
  const { paymentMethods = [], paymentPlans = [] } = useSiteContent();
  const requiresStay = offer?.audienceAccess === "room-guests";
  const firstStay = stays[0] || null;
  const dates = initialDates(offer, firstStay);
  const [form, setForm] = useState(() => ({
    reservationId: firstStay?._id || "",
    ...dates,
    guests: 2,
    notes: "",
    paymentMethod: "",
    paymentPlan: "",
    walletNumber: "",
    walletCnic: "",
    cardName: "",
    cardNumber: "",
    cardExpiry: "",
    cardCvv: "",
    consent: false,
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState({});
  const paymentRef = useRef(null);

  const activeMethods = useMemo(
    () => paymentMethods.filter((method) => method.enabled && ONLINE_CODES.includes(method.code)),
    [paymentMethods],
  );
  const activePlans = useMemo(
    () => paymentPlans.filter((plan) => plan.enabled && Number(plan.depositPercentage) > 0),
    [paymentPlans],
  );

  useEffect(() => {
    setForm((current) => ({
      ...current,
      paymentMethod: activeMethods.some((method) => method.code === current.paymentMethod)
        ? current.paymentMethod
        : activeMethods[0]?.code || "",
      paymentPlan: activePlans.some((plan) => plan.code === current.paymentPlan)
        ? current.paymentPlan
        : activePlans[0]?.code || "",
    }));
  }, [activeMethods, activePlans]);

  const selectedStay = stays.find((stay) => String(stay._id) === String(form.reservationId)) || firstStay;
  const validFromDate = offer?.validFrom
    ? new Date(offer.validFrom).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" })
    : "";
  const validToDate = offer?.validTo
    ? new Date(offer.validTo).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" })
    : "";
  const arrivalMin = [todayValue(), requiresStay ? selectedStay?.checkIn : "", validFromDate]
    .filter(Boolean).sort().slice(-1)[0];
  const arrivalMax = [
    requiresStay && selectedStay ? addDays(selectedStay.checkOut, -1) : "",
    validToDate,
  ].filter(Boolean).sort()[0] || undefined;
  const departureMax = [
    requiresStay && selectedStay ? selectedStay.checkOut : "",
    validToDate ? addDays(validToDate, 1) : "",
  ].filter(Boolean).sort()[0] || undefined;
  const nights = Math.max(1, Math.round(
    (Date.parse(`${form.checkOutDate}T00:00:00Z`) - Date.parse(`${form.checkInDate}T00:00:00Z`)) / 86400000,
  ));
  const unitPrice = Math.round(
    Number(offer?.price || 0) * (1 - Number(offer?.discountPercent || 0) / 100) * 100,
  ) / 100;
  const multiplier = offer?.priceBasis === "per-person" ? Number(form.guests || 0) : offer?.priceBasis === "per-night" ? nights : 1;
  const total = Math.max(0, Math.round(unitPrice * multiplier * 100) / 100);
  const selectedMethod = activeMethods.find((method) => method.code === form.paymentMethod);
  const selectedPlan = activePlans.find((plan) => plan.code === form.paymentPlan);
  const advancePercentage = Number(selectedPlan?.depositPercentage || 0);
  const advanceAmount = Math.round(total * advancePercentage) / 100;
  const walletMethod = WALLET_CODES.includes(form.paymentMethod);
  const cardMethod = form.paymentMethod === "card";

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => {
      const next = { ...current, [name]: value };
      if (name === "checkInDate" && value && next.checkOutDate <= value) {
        next.checkOutDate = addDays(value, 1);
      }
      return next;
    });
    setError("");
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const changeStay = (event) => {
    const stay = stays.find((item) => String(item._id) === String(event.target.value));
    if (!stay) return;
    const nextDates = initialDates(offer, stay);
    setForm((current) => ({ ...current, reservationId: stay._id, ...nextDates }));
    setError("");
  };

  const updatePaymentField = (field) => (event) => {
    let value = event.target.value;
    if (field === "walletNumber") value = normaliseMobile(value);
    if (field === "walletCnic") value = digitsOnly(value).slice(0, 13);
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
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    const today = todayValue();
    if (!form.checkInDate) next.checkInDate = "Choose an arrival date.";
    else if (form.checkInDate < today) next.checkInDate = "Arrival cannot be in the past.";
    if (!form.checkOutDate || form.checkOutDate <= form.checkInDate) next.checkOutDate = "Departure must be after arrival.";
    if (!Number.isInteger(Number(form.guests)) || Number(form.guests) < 1 || Number(form.guests) > 50) {
      next.guests = "Enter a party size from 1 to 50.";
    }
    if (requiresStay) {
      if (!selectedStay) next.reservationId = "Choose an eligible room reservation.";
      else if (form.checkInDate < selectedStay.checkIn || form.checkOutDate > selectedStay.checkOut) {
        next.checkInDate = "Your offer dates must fall within the selected room stay.";
      }
    }
    if (offer?.validFrom) {
      const validFrom = new Date(offer.validFrom).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
      if (form.checkInDate < validFrom) next.checkInDate = `This offer is available from ${formatDay(validFrom)}.`;
    }
    if (offer?.validTo) {
      const validTo = new Date(offer.validTo).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });
      if (form.checkInDate > validTo) next.checkInDate = `This offer ended on ${formatDay(validTo)}.`;
    }

    if (total > 0) {
      if (!activePlans.some((plan) => plan.code === form.paymentPlan)) next.paymentPlan = "Choose an available advance payment plan.";
      if (!activeMethods.some((method) => method.code === form.paymentMethod)) next.paymentMethod = "Choose an available payment method.";
      if (!advancePercentage) next.paymentPlan = "Choose an advance amount to continue.";
      if (walletMethod) {
        if (!form.walletNumber) next.walletNumber = "Enter your wallet mobile number.";
        else if (!mobileValid(form.walletNumber)) next.walletNumber = "Enter an 11-digit mobile number starting with 03.";
        if (form.paymentMethod === "jazzcash") {
          if (!form.walletCnic) next.walletCnic = "Enter the CNIC registered with your JazzCash account.";
          else if (!cnicValid(form.walletCnic)) next.walletCnic = "Enter all 13 CNIC digits.";
        }
      }
      if (cardMethod) {
        if (!form.cardName.trim() || form.cardName.trim().length < 3) next.cardName = "Enter the name printed on the card.";
        if (!form.cardNumber || !luhnValid(form.cardNumber)) next.cardNumber = "Enter a valid card number.";
        if (!form.cardExpiry || !expiryValid(form.cardExpiry)) next.cardExpiry = "Enter a valid, unexpired MM/YY date.";
        if (!/^\d{3,4}$/.test(form.cardCvv)) next.cardCvv = "Enter the 3 or 4 digit security code.";
      }
      if (!form.consent) next.consent = "Authorise the advance payment to continue.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!validate()) {
      paymentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSaving(true);
    try {
      const response = await createOfferBooking({
        offerId: offer._id,
        reservationId: requiresStay ? form.reservationId : undefined,
        checkInDate: form.checkInDate,
        checkOutDate: form.checkOutDate,
        guests: Number(form.guests),
        notes: form.notes.trim(),
        paymentMethod: total > 0 ? form.paymentMethod : "",
        paymentPlan: total > 0 ? form.paymentPlan : "",
        cardLast4: cardMethod ? digitsOnly(form.cardNumber).slice(-4) : "",
        walletLast4: walletMethod ? digitsOnly(form.walletNumber).slice(-4) : "",
        consent: total > 0 ? form.consent : false,
      });
      toast.success(response?.message || "Offer reservation received.");
      onBooked?.(response?.booking);
      onClose?.();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || "The offer reservation could not be completed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop service-booking-backdrop offer-booking-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose?.()}
    >
      <section className="modal service-booking-modal offer-booking-modal" role="dialog" aria-modal="true" aria-labelledby="offer-booking-title">
        <div className="modal-head">
          <div>
            <span className="eyebrow">Reserve this offer</span>
            <h3 id="offer-booking-title">{offer?.name}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close offer reservation" disabled={saving}>
            <X size={17} />
          </button>
        </div>

        <form className="stack-form" onSubmit={submit} noValidate>
          {requiresStay && stays.length > 1 && (
            <label>
              Room reservation
              <select name="reservationId" value={form.reservationId} onChange={changeStay}>
                {stays.map((stay) => (
                  <option key={stay._id} value={stay._id}>
                    {stay.roomType} · Room {stay.roomNumber} · {formatDay(stay.checkIn)} to {formatDay(stay.checkOut)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="service-booking-grid">
            <label>
              Arrival
              <input
                type="date"
                name="checkInDate"
                value={form.checkInDate}
                min={arrivalMin}
                max={arrivalMax}
                onChange={change}
                required
                aria-invalid={Boolean(errors.checkInDate)}
              />
              {errors.checkInDate && <small className="service-booking-input-error">{errors.checkInDate}</small>}
            </label>
            <label>
              Departure
              <input
                type="date"
                name="checkOutDate"
                value={form.checkOutDate}
                min={form.checkInDate ? addDays(form.checkInDate, 1) : todayValue()}
                max={departureMax}
                onChange={change}
                required
                aria-invalid={Boolean(errors.checkOutDate)}
              />
              {errors.checkOutDate && <small className="service-booking-input-error">{errors.checkOutDate}</small>}
            </label>
            <label>
              Guests
              <input type="number" name="guests" min="1" max="50" value={form.guests} onChange={change} required aria-invalid={Boolean(errors.guests)} />
              {errors.guests && <small className="service-booking-input-error">{errors.guests}</small>}
            </label>
            <label>
              Nights
              <input type="number" value={nights} readOnly aria-label="Number of nights" />
            </label>
          </div>

          <p className="service-booking-stay-note">
            <CalendarDays size={14} />
            {requiresStay && selectedStay
              ? `Available to room guests during ${formatDay(selectedStay.checkIn)} to ${formatDay(selectedStay.checkOut)}`
              : "Available to all signed-in guests during the published offer period"}
          </p>

          <div className="service-booking-summary offer-booking-summary">
            <div>
              <span>Offer price</span>
              <strong>{money(total)}</strong>
            </div>
            <div>
              <span>Price basis</span>
              <strong>{offer?.priceBasis === "per-person" ? "Per person" : offer?.priceBasis === "per-night" ? `${nights} night${nights === 1 ? "" : "s"}` : "Per stay"}</strong>
            </div>
            <div>
              <span>Party size</span>
              <strong><Users size={13} /> {form.guests}</strong>
            </div>
          </div>

          {total > 0 && (
            <fieldset ref={paymentRef} className="offer-payment-panel">
              <legend>Advance payment</legend>
              <div className="offer-payment-section">
                <h4>Choose an advance amount</h4>
                <div className="offer-payment-options">
                  {activePlans.map((plan) => {
                    const amount = Math.round(total * Number(plan.depositPercentage || 0)) / 100;
                    const active = form.paymentPlan === plan.code;
                    return (
                      <label key={plan.code} className={`offer-payment-option ${active ? "is-selected" : ""}`}>
                        <input type="radio" name="paymentPlan" value={plan.code} checked={active} onChange={change} />
                        <span><strong>{plan.label}</strong><small>{plan.description}</small><em>Pay now: {money(amount)}</em></span>
                      </label>
                    );
                  })}
                </div>
                {errors.paymentPlan && <small className="service-booking-input-error">{errors.paymentPlan}</small>}
              </div>

              <div className="offer-payment-section">
                <h4>Choose a payment method</h4>
                <div className="offer-payment-options">
                  {activeMethods.map((method) => {
                    const Icon = WALLET_CODES.includes(method.code) ? Smartphone : CreditCard;
                    const active = form.paymentMethod === method.code;
                    return (
                      <label key={method.code} className={`offer-payment-option ${active ? "is-selected" : ""}`}>
                        <input type="radio" name="paymentMethod" value={method.code} checked={active} onChange={change} />
                        <Icon size={18} aria-hidden="true" />
                        <span><strong>{method.label}</strong><small>{method.description}</small></span>
                      </label>
                    );
                  })}
                </div>
                {errors.paymentMethod && <small className="service-booking-input-error">{errors.paymentMethod}</small>}
              </div>

              {walletMethod && (
                <div className="offer-payment-details">
                  <label>
                    {selectedMethod?.label} mobile number
                    <input type="tel" inputMode="numeric" value={form.walletNumber} onChange={updatePaymentField("walletNumber")} placeholder="03XX-XXXXXXX" autoComplete="tel" aria-invalid={Boolean(errors.walletNumber)} />
                    {errors.walletNumber && <small className="service-booking-input-error">{errors.walletNumber}</small>}
                  </label>
                  {form.paymentMethod === "jazzcash" && (
                    <label>
                      CNIC number
                      <input type="text" inputMode="numeric" value={form.walletCnic} onChange={updatePaymentField("walletCnic")} placeholder="4210112345671" autoComplete="off" aria-invalid={Boolean(errors.walletCnic)} />
                      {errors.walletCnic && <small className="service-booking-input-error">{errors.walletCnic}</small>}
                    </label>
                  )}
                </div>
              )}

              {cardMethod && (
                <div className="offer-payment-details">
                  <label className="is-full">
                    Name on card
                    <input type="text" value={form.cardName} onChange={updatePaymentField("cardName")} placeholder="As printed on the card" autoComplete="cc-name" aria-invalid={Boolean(errors.cardName)} />
                    {errors.cardName && <small className="service-booking-input-error">{errors.cardName}</small>}
                  </label>
                  <label className="is-full">
                    Card number {digitsOnly(form.cardNumber).length >= 4 && <em className="service-booking-card-brand">{cardBrand(form.cardNumber)}</em>}
                    <input type="text" inputMode="numeric" value={form.cardNumber} onChange={updatePaymentField("cardNumber")} placeholder="4242 4242 4242 4242" autoComplete="cc-number" aria-invalid={Boolean(errors.cardNumber)} />
                    {errors.cardNumber && <small className="service-booking-input-error">{errors.cardNumber}</small>}
                  </label>
                  <label>
                    Expiry (MM/YY)
                    <input type="text" inputMode="numeric" value={form.cardExpiry} onChange={updatePaymentField("cardExpiry")} placeholder="09/28" autoComplete="cc-exp" aria-invalid={Boolean(errors.cardExpiry)} />
                    {errors.cardExpiry && <small className="service-booking-input-error">{errors.cardExpiry}</small>}
                  </label>
                  <label>
                    Security code
                    <input type="password" inputMode="numeric" value={form.cardCvv} onChange={updatePaymentField("cardCvv")} placeholder="•••" autoComplete="cc-csc" aria-invalid={Boolean(errors.cardCvv)} />
                    {errors.cardCvv && <small className="service-booking-input-error">{errors.cardCvv}</small>}
                  </label>
                </div>
              )}

              <p className="offer-payment-note"><ShieldCheck size={15} /> The selected method and requested advance are attached to your reservation for staff verification. This website does not yet process live wallet or card payments. Full card details, wallet number, CNIC and security codes stay in this browser form and are never sent to the hotel server.</p>
              <label className="offer-payment-consent">
                <input type="checkbox" checked={form.consent} onChange={(event) => setForm((current) => ({ ...current, consent: event.target.checked }))} />
                <span>I acknowledge the requested advance of <strong>{money(advanceAmount)}</strong> ({advancePercentage}%) and agree that the hotel team will verify payment before marking it received.</span>
              </label>
              {errors.consent && <small className="service-booking-input-error">{errors.consent}</small>}
            </fieldset>
          )}

          <label>
            Notes for the team
            <textarea name="notes" rows="3" maxLength={1200} value={form.notes} onChange={change} placeholder="Share any details that may help us prepare your reservation." />
          </label>

          {error && <p className="form-notice is-error" role="alert">{error}</p>}
          <div className="offer-booking-actions">
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving || (requiresStay && !selectedStay)}>
              {saving ? "Submitting…" : "Reserve this offer"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
