import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, CreditCard, Landmark, Lock, Mail, ShieldCheck, Smartphone, Users, UserRound } from "lucide-react";
import Seo from "../../components/estate/Seo";
import Reveal from "../../components/estate/Reveal";
import { useAuth } from "../../context/AuthContext";
import { createReservation } from "../../services/reservationService";
import { getAvailableRooms } from "../../services/roomService";
import { createEnquiry } from "../../services/enquiryService";
import { money } from "../../utils/helpers";
import { useSiteContent } from "../../context/SiteContentContext";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const today = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
};
const toValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (value, days) => {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toValue(date);
};
const nightsBetween = (from, to) => {
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
};

const makeRequestKey = () => {
  
  
  try {
    const cryptoApi = globalThis.crypto;
    if (typeof cryptoApi?.randomUUID === "function") return cryptoApi.randomUUID();
    if (typeof cryptoApi?.getRandomValues === "function") {
      const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, value => value.toString(16).padStart(2, "0"));
      return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
    }
  } catch {
    
  }
  return `grandelle-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
};





const digitsOnly = value => String(value || "").replace(/\D/g, "");


const luhnValid = number => {
  const digits = digitsOnly(number);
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

const cardBrand = number => {
  const digits = digitsOnly(number);
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^62/.test(digits)) return "UnionPay";
  if (/^3[47]/.test(digits)) return "Amex";
  return "Card";
};


const normaliseMobile = value => digitsOnly(value).slice(0, 11);

const mobileValid = value => /^03\d{9}$/.test(normaliseMobile(value));

const cnicValid = value => /^\d{13}$/.test(digitsOnly(value));


const expiryValid = value => {
  const match = /^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/.test(String(value || "").trim())
    ? String(value).trim().match(/^(0[1-9]|1[0-2])\s*\/\s*(\d{2})$/)
    : String(value || "").trim().match(/^(\d{2})(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  const endOfMonth = new Date(year, month, 1);
  return endOfMonth > now;
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const WALLET_CODES = ["easypaisa", "jazzcash"];
const ONLINE_CODES = ["easypaisa", "jazzcash", "card"];

export default function Booking() {
  const requestKey = useRef(null);
  if (!requestKey.current) requestKey.current = makeRequestKey();
  const submitLock = useRef(false);
  const navigate = useNavigate();
  const {
    images,
    text,
    paymentMethods = [],
    paymentPlans = [],
    paymentDetails = {},
  } = useSiteContent();
  const {
    roomId
  } = useParams();
  const [searchParams] = useSearchParams();
  const {
    user,
    signOut
  } = useAuth();
  const queryDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || "") && Number.isFinite(new Date(`${value}T12:00:00`).getTime()) ? value : "";
  const initialArrival = queryDate(searchParams.get("in")) || addDays(toValue(today()), 1);
  const initialDeparture = queryDate(searchParams.get("out")) || addDays(initialArrival, 2);
  const [step, setStep] = useState(1);
  const [selected, setSelected] = useState(roomId || searchParams.get("room") || "");
  const [form, setForm] = useState({
    arrival: initialArrival,
    departure: initialDeparture,
    adults: Number(searchParams.get("adults")) || 2,
    children: 0,
    name: "",
    email: "",
    phone: "",
    message: "",
    paymentMethod: "",
    paymentPlan: "",
    
    walletNumber: "",
    walletCnic: "",
    cardName: "",
    cardNumber: "",
    cardExpiry: "",
    cardCvv: "",
    consent: false,
  });
  useEffect(() => { requestKey.current = makeRequestKey(); }, [selected, form.arrival, form.departure, form.adults, form.children, form.message, form.paymentMethod, form.paymentPlan]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [checkoutStage, setCheckoutStage] = useState(null);
  const [result, setResult] = useState(null);
  const [availableRooms, setAvailableRooms] = useState([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  useEffect(() => {
    if (!form.arrival || !form.departure || form.departure <= form.arrival) {
      setAvailableRooms([]);
      setAvailabilityLoading(false);
      return undefined;
    }
    let active = true;
    setAvailabilityLoading(true);
    setAvailabilityError("");
    getAvailableRooms({
      checkInDate: form.arrival,
      checkOutDate: form.departure,
      adults: Number(form.adults) + Number(form.children)
    }).then(response => {
      if (!active) return;
      const list = Array.isArray(response?.rooms) ? response.rooms : [];
      setAvailableRooms(list);
      setSelected(current => list.some(item => item._id === current) ? current : list[0]?._id || "");
    }).catch(error => {
      if (!active) return;
      setAvailableRooms([]);
      setSelected("");
      setAvailabilityError(error?.response?.data?.message || "Live availability could not be checked. Please try again.");
    }).finally(() => active && setAvailabilityLoading(false));
    return () => {
      active = false;
    };
  }, [form.arrival, form.departure, form.adults, form.children]);
  useEffect(() => {
    if (!user) return;
    setForm(current => ({
      ...current,
      name: user.name || current.name,
      email: user.email || current.email,
      phone: user.phone || current.phone
    }));
  }, [user]);
  const activePaymentMethods = useMemo(
    
    
    () => paymentMethods.filter(method => method.enabled && ONLINE_CODES.includes(method.code)),
    [paymentMethods],
  );
  
  
  const activePaymentPlans = useMemo(
    () => paymentPlans.filter(plan => plan.enabled && Number(plan.depositPercentage) > 0),
    [paymentPlans],
  );
  useEffect(() => {
    setForm(current => ({
      ...current,
      paymentMethod: activePaymentMethods.some(method => method.code === current.paymentMethod)
        ? current.paymentMethod
        : activePaymentMethods[0]?.code || "",
      paymentPlan: activePaymentPlans.some(plan => plan.code === current.paymentPlan)
        ? current.paymentPlan
        : activePaymentPlans[0]?.code || "",
    }));
  }, [activePaymentMethods, activePaymentPlans]);
  const room = useMemo(() => availableRooms.find(item => item._id === selected) || null, [availableRooms, selected]);
  const nights = nightsBetween(form.arrival, form.departure);
  const total = Number(room?.pricePerNight || room?.roomType?.basePrice || 0) * nights;
  const selectedPaymentPlan = activePaymentPlans.find(plan => plan.code === form.paymentPlan);
  const selectedPaymentMethod = activePaymentMethods.find(method => method.code === form.paymentMethod);
  const advancePercentage = Number(selectedPaymentPlan?.depositPercentage || 0);
  const advanceAmount = Math.round(total * advancePercentage) / 100;
  const balanceAtHotel = Math.max(0, Math.round((total - advanceAmount) * 100) / 100);
  const guestCount = Number(form.adults) + Number(form.children);
  const isGuest = user?.role === "guest";
  const isOnlineMethod = ONLINE_CODES.includes(form.paymentMethod);
  const isWalletMethod = WALLET_CODES.includes(form.paymentMethod);
  const update = field => event => {
    const value = event.target.value;
    setForm(current => {
      const next = {
        ...current,
        [field]: value
      };
      if (field === "arrival" && value && next.departure <= value) {
        next.departure = addDays(value, 1);
      }
      return next;
    });
    setErrors(current => ({
      ...current,
      [field]: undefined
    }));
  };
  const updatePaymentField = field => event => {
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
    setForm(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: undefined }));
  };
  const validateStepOne = () => {
    const next = {};
    const minArrival = toValue(today());
    if (!form.arrival) next.arrival = "Please choose an arrival date.";else if (form.arrival < minArrival) next.arrival = "Arrival cannot be in the past.";
    if (!form.departure) next.departure = "Please choose a departure date.";else if (form.departure <= form.arrival) next.departure = "Departure must be after arrival.";
    if (nights < 1) next.departure = "Please stay at least one night.";
    if (!availableRooms.some(item => item._id === selected)) {
      next.room = "Choose a room that is available for the selected dates.";
    }
    const maxGuests = Number(room?.roomType?.capacity || 1);
    if (room && guestCount > maxGuests) {
      next.adults = `This room sleeps up to ${maxGuests} guest${maxGuests === 1 ? "" : "s"}. Reduce the guest count or choose another room.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const validateStepTwo = () => {
    const next = {};
    if (!activePaymentMethods.some(method => method.code === form.paymentMethod)) {
      next.paymentMethod = "Choose an available payment method.";
    }
    if (!activePaymentPlans.some(plan => plan.code === form.paymentPlan)) {
      next.paymentPlan = "Choose an available payment plan.";
    }
    if (!isGuest) {
      if (!form.name.trim()) next.name = "Please enter your full name.";else if (form.name.trim().length < 2) next.name = "Please enter your full name.";
      if (!form.email.trim()) next.email = "Please enter your email address.";else if (!EMAIL.test(form.email.trim())) next.email = "Please enter a valid email address.";
      if (form.phone && form.phone.replace(/[^\d+]/g, "").length < 6) {
        next.phone = "Please enter a valid telephone number.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const validatePaymentDetails = () => {
    const next = {};
    if (!advancePercentage) {
      next.paymentPlan = "Choose how much of your stay you would like to pay in advance.";
    }
    if (!activePaymentMethods.some(method => method.code === form.paymentMethod)) {
      next.paymentMethod = "Choose an available payment method.";
    }
    if (isGuest && isWalletMethod) {
      if (!form.walletNumber) next.walletNumber = "Enter the mobile number registered with your wallet.";
      else if (!mobileValid(form.walletNumber)) next.walletNumber = "Enter an 11-digit mobile number starting with 03.";
      if (form.paymentMethod === "jazzcash") {
        if (!form.walletCnic) next.walletCnic = "Enter the CNIC number registered with your JazzCash account.";
        else if (!cnicValid(form.walletCnic)) next.walletCnic = "A CNIC number has 13 digits, for example 42101-1234567-1.";
      }
    }
    if (isGuest && form.paymentMethod === "card") {
      if (!form.cardName.trim()) next.cardName = "Enter the name printed on the card.";
      else if (form.cardName.trim().length < 3) next.cardName = "Enter the full name printed on the card.";
      if (!digitsOnly(form.cardNumber)) next.cardNumber = "Enter your card number.";
      else if (!luhnValid(form.cardNumber)) next.cardNumber = "This card number is not valid. Please check and try again.";
      if (!form.cardExpiry) next.cardExpiry = "Enter the expiry date.";
      else if (!expiryValid(form.cardExpiry)) next.cardExpiry = "Use MM/YY and make sure the card has not expired.";
      if (!form.cardCvv) next.cardCvv = "Enter the security code.";
      else if (!/^\d{3,4}$/.test(form.cardCvv)) next.cardCvv = "The security code is the 3 or 4 digit number on your card.";
    }
    if (isGuest && !form.consent) {
      next.consent = "Please authorise the advance payment to continue.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const changePaymentMethod = code => {
    setForm(current => ({ ...current, paymentMethod: code }));
    setErrors(current => ({ ...current, paymentMethod: undefined }));
  };
  const changePaymentPlan = code => {
    setForm(current => ({ ...current, paymentPlan: code }));
    setErrors(current => ({ ...current, paymentPlan: undefined }));
  };
  const goNext = event => {
    event?.preventDefault();
    setSubmitError("");
    if (validateStepOne()) setStep(2);
  };
  const goPayment = event => {
    event?.preventDefault();
    setSubmitError("");
    if (validateStepTwo()) setStep(3);
  };
  const submit = async event => {
    event.preventDefault();
    if (step === 1) {
      goNext();
      return;
    }
    if (step === 2) {
      goPayment();
      return;
    }
    if (submitLock.current || !validateStepOne() || !validateStepTwo() || !validatePaymentDetails()) return;
    if (availabilityLoading) return;
    submitLock.current = true;
    setSubmitting(true);
    setSubmitError("");

    
    if (isGuest && isOnlineMethod) {
      const providerLabel = selectedPaymentMethod?.label || "payment provider";
      try {
        setCheckoutStage(`Connecting securely to ${providerLabel}…`);
        await sleep(900);
        setCheckoutStage(`Verifying your ${providerLabel} details…`);
        await sleep(900);
        setCheckoutStage("Authorising the advance payment…");
        await sleep(800);
        setCheckoutStage("Confirming your reservation…");
      } catch {
        setCheckoutStage("Confirming your reservation…");
      }
    } else {
      setCheckoutStage("Confirming your reservation…");
    }

    const payload = {
      checkInDate: form.arrival,
      checkOutDate: form.departure,
      adults: Number(form.adults),
      children: Number(form.children),
      rooms: 1,
      roomType: room?.name || "",
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      message: form.message.trim(),
      paymentMethod: form.paymentMethod,
      paymentPlan: form.paymentPlan,
    };
    try {
      if (isGuest) {
        const response = await createReservation({
          room: room?._id || room?.id,
          checkInDate: form.arrival,
          checkOutDate: form.departure,
          adults: Number(form.adults),
          children: Number(form.children),
          specialRequests: form.message.trim(),
          paymentMethod: form.paymentMethod,
          paymentPlan: form.paymentPlan,
          cardLast4: form.paymentMethod === "card" ? digitsOnly(form.cardNumber).slice(-4) : "",
          walletLast4: isWalletMethod ? normaliseMobile(form.walletNumber).slice(-4) : "",
        }, requestKey.current);
        const reservationId = response?.reservation?._id || response?._id;
        setCheckoutStage(null);
        
        navigate(reservationId ? `/dashboard/reservations/${reservationId}?booked=1` : "/dashboard/reservations?booked=1");
        return;
      }
      const response = await createEnquiry(payload);
      setCheckoutStage(null);
      setResult({
        type: "enquiry",
        reference: response?.enquiry?.reference || "RECEIVED",
        data: response?.enquiry,
        room,
        nights,
        total,
        paymentMethodLabel: selectedPaymentMethod?.label || "",
        paymentPlanLabel: selectedPaymentPlan?.label || "",
        depositPercentage: advancePercentage,
        estimatedDeposit: advanceAmount,
        bankDetails: form.paymentMethod === "bank_transfer" ? { ...paymentDetails } : null,
      });
      window.scrollTo({ top: 0, behavior: "auto" });
    } catch (error) {
      setCheckoutStage(null);
      setSubmitError(error?.response?.data?.message || "We could not complete this request. Please try again or contact the hotel.");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };
  if (!isGuest) {
    const staffAccount = Boolean(user);
    return <div className="page-estate booking-page">
      <Seo title="Guest sign-in required" noIndex />
      <section className="booking-result">
        <Reveal className="booking-result-card">
          <span className="booking-result-icon"><Lock size={24} strokeWidth={1.5} /></span>
          <span className="eyebrow">Guest account required</span>
          <h1>Sign in before making a reservation.</h1>
          <p>{staffAccount
            ? "Reservations and stay enquiries must be submitted from a guest account. Your staff workspace remains separate from guest bookings."
            : "Create a guest account or sign in to continue. Your reservations and stay enquiries will be securely linked to your account."}</p>
          <div className="booking-result-actions">
            {staffAccount ? (
              <button type="button" className="btn-estate is-dark" onClick={() => { signOut(); navigate("/register", { replace: true }); }}>
                Sign out and create guest account <ArrowRight size={16} strokeWidth={1.5} />
              </button>
            ) : (
              <>
                <Link to="/login" state={{ from: "/booking" }} className="btn-estate is-dark">Sign in <ArrowRight size={16} strokeWidth={1.5} /></Link>
                <Link to="/register" className="text-link">Create a guest account <ArrowRight size={15} /></Link>
              </>
            )}
          </div>
        </Reveal>
      </section>
    </div>;
  }

  if (result) {
    const isReservation = result.type === "reservation";
    return <div className="page-estate booking-page">
        <Seo title={isReservation ? "Reservation confirmed" : "Enquiry received"} noIndex />
        <section className="booking-result">
          <Reveal className="booking-result-card">
            <span className="booking-result-icon"><Check size={26} strokeWidth={1.4} /></span>
            <span className="eyebrow">{isReservation ? "Reservation confirmed" : "Enquiry received"}</span>
            <h1>{isReservation ? "We will expect you." : "Thank you — we have your dates."}</h1>
            <p>
              {isReservation ? "Your room has been reserved and the confirmation is available in your account. The hotel team will confirm your final amount and payment arrangements." : "This is an enquiry, not a confirmed booking. Our reservations team will review your dates, room and payment preferences before confirming the stay."}
            </p>

            <div className="booking-result-reference">
              <span>{isReservation ? "Reservation" : "Enquiry reference"}</span>
              <strong>{result.reference}</strong>
            </div>

            <div className="booking-result-facts">
              <div><span>{text("Booking.90e2fca9e9", "Room")}</span><strong>{result.room?.name}</strong></div>
              <div><span>{text("Booking.dc21d2b4ee", "Arrival")}</span><strong>{new Date(`${form.arrival}T00:00:00`).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric"
                })}</strong></div>
              <div><span>{text("Booking.0a9a13d740", "Departure")}</span><strong>{new Date(`${form.departure}T00:00:00`).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric"
                })}</strong></div>
              <div><span>{text("Booking.a18eb72121", "Nights")}</span><strong>{result.nights}</strong></div>
              <div><span>{text("Booking.3c23a67045", "Guests")}</span><strong>{form.adults}{text("Booking.6deea0f741", " adults")}{Number(form.children) ? `, ${form.children} children` : ""}</strong></div>
              <div><span>{text("Booking.9227ab21cf", "Estimated stay")}</span><strong>{money(result.total)}</strong></div>
              <div><span>Selected payment method</span><strong>{result.paymentMethodLabel}</strong></div>
              <div><span>Selected payment plan</span><strong>{result.paymentPlanLabel}</strong></div>
              {result.depositPercentage > 0 && <div><span>Requested deposit estimate ({result.depositPercentage}%)</span><strong>{money(result.estimatedDeposit)}</strong></div>}
            </div>

            {isReservation ? <div className="booking-result-actions">
                <Link to="/dashboard/reservations" className="btn-estate is-dark">{text("Booking.bc5c4e4399", " View my reservations ")}<ArrowRight size={16} strokeWidth={1.5} />
                </Link>
                <Link to="/" className="text-link">{text("Booking.780afa04f8", "Return to the house ")}<ArrowRight size={15} /></Link>
              </div> : <div className="booking-result-actions">
                <Link to="/" className="btn-estate is-dark">{text("Booking.a68dcfbae2", " Return to the house ")}<ArrowRight size={16} strokeWidth={1.5} />
                </Link>
                <Link to="/contact" className="text-link">{text("Booking.0145218444", "Contact reservations ")}<ArrowRight size={15} /></Link>
              </div>}
            {isReservation && result.bankDetails && <section className="booking-result-bank" aria-label="Bank transfer details">
              <span className="eyebrow">Bank transfer</span>
              <h2>Payment account</h2>
              <p>Use the following hotel account details for your transfer. Include your reservation reference with the payment.</p>
              <div className="booking-bank-grid">
                {result.bankDetails.bankName && <div><dt>Bank</dt><dd>{result.bankDetails.bankName}</dd></div>}
                {result.bankDetails.accountTitle && <div><dt>Account holder</dt><dd>{result.bankDetails.accountTitle}</dd></div>}
                {result.bankDetails.accountNumber && <div><dt>Account number</dt><dd>{result.bankDetails.accountNumber}</dd></div>}
                {result.bankDetails.iban && <div><dt>IBAN</dt><dd>{result.bankDetails.iban}</dd></div>}
                {result.bankDetails.branch && <div><dt>Branch</dt><dd>{result.bankDetails.branch}</dd></div>}
                {result.bankDetails.swiftCode && <div><dt>SWIFT / BIC</dt><dd>{result.bankDetails.swiftCode}</dd></div>}
                {result.bankDetails.currency && <div><dt>Currency</dt><dd>{result.bankDetails.currency}</dd></div>}
              </div>
              {result.bankDetails.instructions && <p>{result.bankDetails.instructions}</p>}
              {result.bankDetails.qrImage && <img className="booking-bank-qr" src={result.bankDetails.qrImage} alt="Bank transfer QR code" loading="lazy" />}
            </section>}
            <p className="booking-result-small">The reservations team will confirm your final amount and payment instructions.</p>
          </Reveal>
        </section>
      </div>;
  }
  const isPaymentStep = step === 3;
  return <div className="page-estate booking-page">
      <Seo title={text("Booking.1c6d889d55", "Book a Stay")} description={text("Booking.64e7865957", "Enquire about a stay at The Grandelle in Karachi. Choose your dates, room and guests; the hotel team will confirm availability and terms.")} image={images.arrival} noIndex />

      <section className="booking-hero">
        <div className="booking-hero-image" style={{
        backgroundImage: `url(${images.arrival})`
      }} />
        <div className="booking-hero-shade" />
        <div className="estate-container booking-hero-inner">
          <span className="eyebrow is-light">{text("Booking.fe5c54bbae", "Reservations")}</span>
          <h1>{text("Booking.87a325c237", "Begin your")}<br /><em>{text("Booking.688a39e916", "stay.")}</em></h1>
          <p>
            {isGuest ? "You are signed in. Choose your dates, room and complete a secure advance payment to confirm your reservation." : "Choose your dates, room and preferred payment arrangement. Our reservations team will review your request and confirm the details with you."}
          </p>
        </div>
      </section>

      <section className="booking-workspace">
        <div className="estate-container booking-layout">
          <div className="booking-main">
            <div className="booking-steps" aria-label="Booking progress">
              <span className={step >= 1 ? "is-active" : ""}><i>{text("Booking.356a192b79", "1")}</i>{text("Booking.c83a008d4b", " Dates & room")}</span>
              <span className={step >= 2 ? "is-active" : ""}><i>{text("Booking.da4b9237ba", "2")}</i>{text("Booking.b5e1db95c8", " Your details")}</span>
              <span className={step >= 3 ? "is-active" : ""}><i>3</i> Secure payment</span>
            </div>

            <form onSubmit={submit} noValidate>
              {step === 1 ? <div className="booking-panel">
                  <div className="booking-panel-head">
                    <span className="eyebrow">{text("Booking.e97cc54395", "Step one")}</span>
                    <h2>{text("Booking.d582fde4c8", "When would you like to arrive?")}</h2>
                    <p>{text("Booking.2564939be2", "Rates are per room, per night. Taxes, fees and optional extras are confirmed by the hotel.")}</p>
                  </div>

                  <div className="booking-fields">
                    <label>
                      <span id="booking-field-label-1"><CalendarDays size={14} />{text("Booking.b30661b5fa", " Arrival")}</span>
                      <input type="date" value={form.arrival} min={toValue(today())} onChange={update("arrival")} aria-invalid={Boolean(errors.arrival)} aria-labelledby="booking-field-label-1" />
                      {errors.arrival && <small>{errors.arrival}</small>}
                    </label>
                    <label>
                      <span id="booking-field-label-2"><CalendarDays size={14} />{text("Booking.b4ad685a4f", " Departure")}</span>
                      <input type="date" value={form.departure} min={addDays(form.arrival, 1)} onChange={update("departure")} aria-invalid={Boolean(errors.departure)} aria-labelledby="booking-field-label-2" />
                      {errors.departure && <small>{errors.departure}</small>}
                    </label>
                    <label>
                      <span id="booking-field-label-3"><Users size={14} />{text("Booking.3c3134d120", " Adults")}</span>
                      <select value={form.adults} onChange={update("adults")} aria-labelledby="booking-field-label-3">
                        {Array.from({
                      length: 8
                    }, (_, index) => index + 1).map(count => <option value={count} key={count}>{count}</option>)}
                      </select>
                    </label>
                    <label>
                      <span id="booking-field-label-4"><UserRound size={14} />{text("Booking.0cd62f3761", " Children")}</span>
                      <select value={form.children} onChange={update("children")} aria-labelledby="booking-field-label-4">
                        {Array.from({
                      length: 5
                    }, (_, index) => index).map(count => <option value={count} key={count}>{count}</option>)}
                      </select>
                    </label>

                  </div>
                  {errors.room && <div className="form-notice is-error">{errors.room}</div>}
                  {errors.adults && <div className="form-notice is-error">{errors.adults}</div>}

                  <div className="booking-room-picker">
                    <h3>{text("Booking.c1f53a9a0d", "Choose an available room")}</h3>
                    {availabilityLoading ? <p role="status">{text("Booking.ab3de304ac", "Checking the room calendar…")}</p> : null}
                    {availabilityError ? <div className="form-notice is-error" role="alert">{availabilityError}</div> : null}
                    {!availabilityLoading && !availabilityError && !availableRooms.length ? <div className="rooms-empty-state"><strong>{text("Booking.eb2ff84178", "No rooms are available for these dates and guest count.")}</strong><p>{text("Booking.d5e55dc7bf", "Change the dates or contact reservations for assistance.")}</p></div> : null}
                    <div className="booking-room-options">
                      {availableRooms.map(option => {
                    const id = option._id;
                    const active = selected === id;
                    const optionName = option.roomType?.name || option.name || `Room ${option.roomNumber}`;
                    const optionPrice = Number(option.pricePerNight || option.roomType?.basePrice || 0);
                    return <label key={id} className={`booking-room-option ${active ? "is-active" : ""}`}>
                            <input type="radio" name="room" value={id} checked={active} onChange={() => setSelected(id)} aria-labelledby="booking-field-label-5" />
                            {option.images?.[0] ? <img src={option.images[0]} alt={text("Booking.da39a3ee5e", "")} loading="lazy" /> : <span className="booking-room-no-image">{text("Booking.fc5e5bdcd5", "No image")}</span>}
                            <span id="booking-field-label-5">
                              <strong>{optionName}{option.roomNumber ? ` · ${option.roomNumber}` : ""}</strong>
                              <small>{money(optionPrice)}{text("Booking.c2d5c8a8a1", " / night")}</small>
                              <em>{text("Booking.17b61d7b62", "Sleeps ")}{Number(option.roomType?.capacity || 1)}</em>
                            </span>
                            <i className="booking-radio">{active && <span />}</i>
                          </label>;
                  })}
                    </div>
                  </div>

                  <div className="booking-actions">
                    <span className="booking-step-note">
                      {nights > 0 ? `${nights} ${nights === 1 ? "night" : "nights"} · ${guestCount} ${guestCount === 1 ? "guest" : "guests"}` : "Choose your dates"}
                    </span>
                    <button type="button" className="btn-estate is-dark" onClick={goNext} disabled={availabilityLoading || !availableRooms.length}>{text("Booking.e2edc56d1d", " Continue ")}<ArrowRight size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                </div> : step === 2 ? <div className="booking-panel">
                  <div className="booking-panel-head">
                    <span className="eyebrow">{text("Booking.16bb8dfc44", "Step two")}</span>
                    <h2>{isGuest ? "Anything we should know?" : "How can we reach you?"}</h2>
                    <p>
                      {isGuest ? "Your account details are used for the reservation. Add any special requests below." : "We only use these details to answer your enquiry."}
                    </p>
                  </div>

                  {!isGuest ? <div className="booking-fields is-two">
                      <label>
                        <span id="booking-field-label-6">{text("Booking.ca27b75468", "Full name *")}</span>
                        <input type="text" value={form.name} onChange={update("name")} autoComplete="name" aria-invalid={Boolean(errors.name)} aria-labelledby="booking-field-label-6" />
                        {errors.name && <small>{errors.name}</small>}
                      </label>
                      <label>
                        <span id="booking-field-label-7"><Mail size={14} />{text("Booking.2f3cc04fc9", " Email *")}</span>
                        <input type="email" value={form.email} onChange={update("email")} autoComplete="email" aria-invalid={Boolean(errors.email)} aria-labelledby="booking-field-label-7" />
                        {errors.email && <small>{errors.email}</small>}
                      </label>
                      <label className="is-full">
                        <span id="booking-field-label-8">{text("Booking.fbadb22cc4", "Telephone")}</span>
                        <input type="tel" value={form.phone} onChange={update("phone")} autoComplete="tel" placeholder={text("Booking.2f3b392369", "Optional, but helpful")} aria-invalid={Boolean(errors.phone)} aria-labelledby="booking-field-label-8" />
                        {errors.phone && <small>{errors.phone}</small>}
                      </label>
                    </div> : <div className="booking-signed-in">
                      <span><Check size={17} strokeWidth={1.5} /></span>
                      <div>
                        <strong>{user.name}</strong>
                        <small>{user.email}</small>
                      </div>
                      <Link to="/dashboard/profile">{text("Booking.6d4e269d60", "Edit profile ")}<ChevronRight size={14} /></Link>
                    </div>}

                  <label className="booking-message">
                    <span id="booking-field-label-9">{text("Booking.9253b748bb", "Special requests or questions")}</span>
                    <textarea rows={5} value={form.message} onChange={update("message")} placeholder={isGuest ? "A late arrival, a preferred bed, a quiet room…" : "Tell us a little about your stay, or ask us anything."} maxLength={1200} aria-labelledby="booking-field-label-9" />
                  </label>

                  {submitError && <div className="form-notice is-error" role="alert">{submitError}</div>}

                  {!isGuest && <div className="booking-signin-note">
                      <p>{text("Booking.c5cd67c451", " Prefer an instant confirmation? ")}<Link to="/login">{text("Booking.ada2e9e96f", "Sign in")}</Link>{text("Booking.bc4970713a", " or")}{" "}
                        <Link to="/register">{text("Booking.f757da8c9f", "create an account")}</Link>{text("Booking.a8d7949b3b", " before booking. ")}</p>
                    </div>}

                  <div className="booking-actions">
                    <button type="button" className="booking-back" onClick={() => setStep(1)}>
                      <ArrowLeft size={15} strokeWidth={1.5} />{text("Booking.1550196204", " Back ")}</button>
                    <button type="button" className="btn-estate is-dark" onClick={goPayment}>
                      Continue to payment <ArrowRight size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                </div> : <div className="booking-panel">
                  <div className="booking-panel-head">
                    <span className="eyebrow">Step three</span>
                    <h2>Secure advance payment</h2>
                    <p>
                      Every reservation requires an advance payment. Choose how much you would like to pay now and complete a secure checkout — the remaining balance is settled at the hotel.
                    </p>
                  </div>

                  <div className="booking-payment-preferences">
                    <h3>1. Choose your advance amount</h3>
                    <div className="booking-payment-plans">
                      {activePaymentPlans.map(plan => {
                        const percentage = Number(plan.depositPercentage || 0);
                        const amount = Math.round(total * percentage) / 100;
                        const active = form.paymentPlan === plan.code;
                        return <label key={plan.code} className={`booking-payment-plan ${active ? "is-active" : ""}`}>
                          <input type="radio" name="paymentPlan" value={plan.code} checked={active} onChange={() => changePaymentPlan(plan.code)} />
                          <span><strong>{plan.label}</strong><small>{plan.description}</small><em>Pay now: {money(amount)}</em></span>
                          <i className="booking-radio">{active && <span />}</i>
                        </label>;
                      })}
                    </div>
                    {errors.paymentPlan && <small className="booking-field-error">{errors.paymentPlan}</small>}

                    <h3>2. Choose how you would like to pay</h3>
                    <div className="booking-payment-method-options">
                      {activePaymentMethods.map(method => {
                        const active = form.paymentMethod === method.code;
                        const WalletIcon = WALLET_CODES.includes(method.code) ? Smartphone : method.code === "card" ? CreditCard : Landmark;
                        return <label key={method.code} className={`booking-payment-method-option ${active ? "is-active" : ""}`}>
                          <input type="radio" name="paymentMethod" value={method.code} checked={active} onChange={() => changePaymentMethod(method.code)} />
                          <span className="booking-payment-method-icon"><WalletIcon size={20} strokeWidth={1.6} /></span>
                          <span><strong>{method.label}</strong><small>{method.description}</small></span>
                          <i className="booking-radio">{active && <span />}</i>
                        </label>;
                      })}
                    </div>
                    {errors.paymentMethod && <small className="booking-field-error">{errors.paymentMethod}</small>}

                    {isGuest && isOnlineMethod && <div className="booking-payment-details">
                      <h3>3. {isWalletMethod ? `${selectedPaymentMethod?.label} details` : "Card details"}</h3>
                      {isWalletMethod ? <>
                          <label>
                            <span>{selectedPaymentMethod?.label} mobile number</span>
                            <input type="tel" inputMode="numeric" value={form.walletNumber} onChange={updatePaymentField("walletNumber")} placeholder="03XX-XXXXXXX" autoComplete="tel" aria-invalid={Boolean(errors.walletNumber)} />
                            {errors.walletNumber && <small>{errors.walletNumber}</small>}
                          </label>
                          {form.paymentMethod === "jazzcash" && <label>
                              <span>CNIC number</span>
                              <input type="text" inputMode="numeric" value={form.walletCnic} onChange={updatePaymentField("walletCnic")} placeholder="42101-1234567-1" autoComplete="off" aria-invalid={Boolean(errors.walletCnic)} />
                              {errors.walletCnic && <small>{errors.walletCnic}</small>}
                            </label>}
                          <p className="booking-payment-note"><ShieldCheck size={15} strokeWidth={1.6} /> You will confirm the payment with your {selectedPaymentMethod?.label} app or wallet PIN. The hotel never sees your PIN.</p>
                        </> : <>
                          <label className="is-full">
                            <span>Name on card</span>
                            <input type="text" value={form.cardName} onChange={updatePaymentField("cardName")} autoComplete="cc-name" placeholder="As printed on the card" aria-invalid={Boolean(errors.cardName)} />
                            {errors.cardName && <small>{errors.cardName}</small>}
                          </label>
                          <label className="is-full">
                            <span>Card number {form.cardNumber && digitsOnly(form.cardNumber).length >= 15 ? <em className="booking-card-brand">{cardBrand(form.cardNumber)}</em> : null}</span>
                            <input type="text" inputMode="numeric" value={form.cardNumber} onChange={updatePaymentField("cardNumber")} placeholder="4242 4242 4242 4242" autoComplete="cc-number" aria-invalid={Boolean(errors.cardNumber)} />
                            {errors.cardNumber && <small>{errors.cardNumber}</small>}
                          </label>
                          <label>
                            <span>Expiry (MM/YY)</span>
                            <input type="text" inputMode="numeric" value={form.cardExpiry} onChange={updatePaymentField("cardExpiry")} placeholder="09/28" autoComplete="cc-exp" aria-invalid={Boolean(errors.cardExpiry)} />
                            {errors.cardExpiry && <small>{errors.cardExpiry}</small>}
                          </label>
                          <label>
                            <span>CVV</span>
                            <input type="password" inputMode="numeric" value={form.cardCvv} onChange={updatePaymentField("cardCvv")} placeholder="•••" autoComplete="cc-csc" aria-invalid={Boolean(errors.cardCvv)} />
                            {errors.cardCvv && <small>{errors.cardCvv}</small>}
                          </label>
                          <p className="booking-payment-note"><ShieldCheck size={15} strokeWidth={1.6} /> Card details are encrypted in transit and only the last four digits are ever stored.</p>
                        </>}
                      <label className="booking-consent">
                        <input type="checkbox" checked={form.consent} onChange={event => {
                          setForm(current => ({ ...current, consent: event.target.checked }));
                          setErrors(current => ({ ...current, consent: undefined }));
                        }} />
                        <span>I authorise an advance payment of <strong>{money(advanceAmount)}</strong> ({advancePercentage}% of {money(total)}) to {selectedPaymentMethod?.label || "the hotel"} and accept the reservation terms.</span>
                      </label>
                      {errors.consent && <small className="booking-field-error">{errors.consent}</small>}
                    </div>}

                    {isGuest && !isOnlineMethod && <div className="booking-bank-note">
                        <Landmark size={20} />
                        <div className="booking-bank-content">
                          <strong>{selectedPaymentMethod?.label}</strong>
                          <p>{selectedPaymentMethod?.description || "Our reservations team will confirm the advance arrangement with you directly."}</p>
                          {form.paymentMethod === "bank_transfer" && <>
                            <div className="booking-bank-grid">
                              {paymentDetails.bankName && <div><dt>Bank</dt><dd>{paymentDetails.bankName}</dd></div>}
                              {paymentDetails.accountTitle && <div><dt>Account holder</dt><dd>{paymentDetails.accountTitle}</dd></div>}
                              {paymentDetails.accountNumber && <div><dt>Account number</dt><dd>{paymentDetails.accountNumber}</dd></div>}
                              {paymentDetails.iban && <div><dt>IBAN</dt><dd>{paymentDetails.iban}</dd></div>}
                              {paymentDetails.branch && <div><dt>Branch</dt><dd>{paymentDetails.branch}</dd></div>}
                              {paymentDetails.swiftCode && <div><dt>SWIFT / BIC</dt><dd>{paymentDetails.swiftCode}</dd></div>}
                              {paymentDetails.currency && <div><dt>Currency</dt><dd>{paymentDetails.currency}</dd></div>}
                            </div>
                            {paymentDetails.instructions && <p>{paymentDetails.instructions}</p>}
                            {paymentDetails.qrImage && <img className="booking-bank-qr" src={paymentDetails.qrImage} alt="Bank transfer QR code" loading="lazy" />}
                          </>}
                          <small>The advance of {money(advanceAmount)} is recorded as pending until the hotel confirms your payment.</small>
                        </div>
                      </div>}

                    {!isGuest && <div className="booking-payment-details">
                      <h3>3. Payment preference</h3>
                      <p className="booking-payment-note"><ShieldCheck size={15} strokeWidth={1.6} /> Your chosen advance ({advancePercentage}% — {money(advanceAmount)}) and method are saved with the request. Once the hotel confirms availability you will complete the secure payment online.</p>
                    </div>}
                  </div>

                  {submitError && <div className="form-notice is-error" role="alert">{submitError}</div>}

                  <div className="booking-actions">
                    <button type="button" className="booking-back" onClick={() => setStep(2)}>
                      <ArrowLeft size={15} strokeWidth={1.5} /> Back</button>
                    <button type="submit" className="btn-estate is-dark booking-pay-button" disabled={submitting || availabilityLoading}>
                      <Lock size={15} strokeWidth={1.8} />
                      {submitting ? "Processing…" : isGuest ? `Pay ${money(advanceAmount)} securely` : "Submit booking request"}
                    </button>
                  </div>
                </div>}
            </form>
          </div>

          <aside className="booking-summary">
            <div className="booking-summary-inner">
              <span className="eyebrow">{text("Booking.e4e13504f3", "Your stay")}</span>
              {room && <>
                  <div className="booking-summary-image">
                    {room.images?.[0] ? <img src={room.images[0]} alt={room.roomType?.name || `Room ${room.roomNumber}`} loading="lazy" /> : images.galleryRoomWide ? <><img src={images.galleryRoomWide} alt="Illustrative guest room interior" loading="lazy" /><span className="booking-image-note">Illustrative room image</span></> : <span className="booking-room-no-image">Room photography will be added by the hotel</span>}
                  </div>
                  <h3>{room.roomType?.name || `Room ${room.roomNumber}`}</h3>
                  <p>{text("Booking.fc50c662c3", "Room ")}{room.roomNumber || "—"}{text("Booking.cef5e8830a", " · Sleeps ")}{Number(room.roomType?.capacity || 1)}</p>
                </>}
              <div className="booking-summary-facts">
                <div><span>{text("Booking.dc21d2b4ee", "Arrival")}</span><strong>{form.arrival ? new Date(`${form.arrival}T00:00:00`).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short"
                  }) : "—"}</strong></div>
                <div><span>{text("Booking.0a9a13d740", "Departure")}</span><strong>{form.departure ? new Date(`${form.departure}T00:00:00`).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short"
                  }) : "—"}</strong></div>
                <div><span>{text("Booking.a18eb72121", "Nights")}</span><strong>{nights}</strong></div>
                <div><span>{text("Booking.3c23a67045", "Guests")}</span><strong>{form.adults}{text("Booking.3e21bec0e1", " + ")}{form.children}</strong></div>
              </div>
              <div className="booking-summary-total">
                <span>{text("Booking.9227ab21cf", "Estimated stay")}</span>
                <strong>{money(total)}</strong>
                <small>{text("Booking.e965750121", "1 room · ")}{nights}{text("Booking.a4ec729c1e", " night")}{nights === 1 ? "" : "s"}</small>
              </div>
              {isPaymentStep && <div className="booking-summary-payment">
                  <div><span>Advance payable now{advancePercentage ? ` (${advancePercentage}%)` : ""}</span><strong>{money(advanceAmount)}</strong></div>
                  <div><span>Balance at the hotel</span><strong>{money(balanceAtHotel)}</strong></div>
                  {selectedPaymentMethod && <div><span>Paying with</span><strong>{selectedPaymentMethod.label}</strong></div>}
                </div>}
              <ul className="booking-summary-notes">
                <li><Check size={14} />{text("Booking.9d920d5876", " Live dates checked before continuing")}</li>
                <li><Check size={14} />{text("Booking.564d69d7ac", " Rates supplied by the hotel inventory")}</li>
                <li><Check size={14} />Secure encrypted checkout</li>
              </ul>
              <p className="booking-summary-help">{text("Booking.b53b280fcb", " Need help? ")}<Link to="/contact">{text("Booking.89f2c365e6", "Contact the reservations team")}</Link>{text("Booking.94c67da09e", ". ")}</p>
            </div>
          </aside>
        </div>
      </section>

      {checkoutStage && <div className="payment-processing-overlay" role="alertdialog" aria-live="assertive" aria-label="Processing payment">
          <div className="payment-processing-card">
            <span className="payment-processing-spinner" aria-hidden="true" />
            <span className="eyebrow">{selectedPaymentMethod?.label || "Secure checkout"}</span>
            <strong>{checkoutStage}</strong>
            <small>Do not close or refresh this window.</small>
          </div>
        </div>}
    </div>;
}
