const mongoose = require("mongoose");
const OfferBooking = require("../models/OfferBooking");
const HotelPackage = require("../models/HotelPackage");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");
const { resolvePaymentPreferences } = require("../utils/paymentPreferences");
const { writeActivityLog } = require("../utils/writeActivityLog");

const TIME_ZONE = "Asia/Karachi";
const STAFF_ROLES = ["admin", "manager"];
const ACTIVE_BOOKING_STATUSES = ["pending", "confirmed"];

const localDate = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);
};

const parseDate = (value) => {
  const text = String(value || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) || localDate(date) !== text ? null : date;
};

const addDays = (value, days) => {
  const date = new Date(`${value}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const makeReference = () =>
  `OF-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

const getGuest = async (userId) => Guest.findOne({ user: userId });

const getEligibleStays = async (guestId) => {
  const today = localDate(new Date());
  const reservations = await Reservation.find({
    guest: guestId,
    status: { $in: ["confirmed", "checked-in"] },
    checkOutDate: { $gte: new Date(`${today}T00:00:00.000Z`) },
  })
    .populate({
      path: "room",
      select: "roomNumber floor",
      populate: { path: "roomType", select: "name" },
    })
    .sort({ checkInDate: 1 });

  return reservations.map((stay) => ({
    _id: stay._id,
    checkIn: localDate(stay.checkInDate),
    checkOut: localDate(stay.checkOutDate),
    status: stay.status,
    roomNumber: stay.room?.roomNumber || "",
    roomType: stay.room?.roomType?.name || "Room",
  }));
};

const populateBooking = (query) =>
  query
    .populate({ path: "guest", populate: { path: "user", select: "name email phone role" } })
    .populate({ path: "user", select: "name email phone role" })
    .populate("offer", "name slug imageUrl price priceBasis discountPercent")
    .populate({
      path: "roomReservation",
      select: "checkInDate checkOutDate status room",
      populate: { path: "room", select: "roomNumber", populate: { path: "roomType", select: "name" } },
    })
    .populate("reviewedBy", "name email role")
    .populate("paymentVerifiedBy", "name email role");

const getOfferEligibility = async (req, res) => {
  try {
    const { offerId } = req.params;
    if (!mongoose.isValidObjectId(offerId)) {
      return res.status(400).json({ success: false, message: "Choose a valid offer." });
    }

    const offer = await HotelPackage.findOne({ _id: offerId, isActive: true }).lean();
    if (!offer) return res.status(404).json({ success: false, message: "This offer is no longer available." });

    const guest = await getGuest(req.user._id);
    if (!guest) return res.status(404).json({ success: false, message: "Guest profile not found." });

    const requiresStay = offer.audienceAccess === "room-guests";
    const today = localDate(new Date());
    const earliestOfferDate = offer.validFrom
      ? [today, localDate(offer.validFrom)].sort().slice(-1)[0]
      : today;
    const latestOfferStart = offer.validTo ? localDate(offer.validTo) : "9999-12-31";
    const stays = requiresStay
      ? (await getEligibleStays(guest._id)).filter((stay) =>
          stay.checkOut > earliestOfferDate && stay.checkIn <= latestOfferStart,
        )
      : [];
    return res.json({
      success: true,
      eligible: !requiresStay || stays.length > 0,
      requiresStay,
      stays,
      message: requiresStay && !stays.length
        ? "This offer is reserved for guests with a confirmed upcoming or active room reservation during the offer period."
        : "You can reserve this offer.",
    });
  } catch (error) {
    console.error("Offer booking eligibility error:", error.message);
    return res.status(500).json({ success: false, message: "Could not check offer availability." });
  }
};

const createOfferBooking = async (req, res) => {
  try {
    const { offerId, reservationId, checkInDate, checkOutDate, guests, notes } = req.body || {};
    if (!mongoose.isValidObjectId(offerId)) {
      return res.status(400).json({ success: false, message: "Choose a valid offer." });
    }

    const offer = await HotelPackage.findOne({ _id: offerId, isActive: true });
    if (!offer) return res.status(404).json({ success: false, message: "This offer is no longer available." });

    const today = localDate(new Date());
    const checkIn = parseDate(checkInDate);
    const checkOut = parseDate(checkOutDate);
    if (!checkIn || !checkOut) {
      return res.status(400).json({ success: false, message: "Choose valid arrival and departure dates." });
    }
    const start = localDate(checkIn);
    const end = localDate(checkOut);
    if (start < today || end <= start) {
      return res.status(400).json({ success: false, message: "Choose today or a later arrival date and a departure after arrival." });
    }
    if (offer.validFrom && start < localDate(offer.validFrom)) {
      return res.status(400).json({ success: false, message: `This offer is available from ${localDate(offer.validFrom)}.` });
    }
    if (offer.validTo && start > localDate(offer.validTo)) {
      return res.status(400).json({ success: false, message: `This offer ended on ${localDate(offer.validTo)}.` });
    }
    if (offer.validTo && end > addDays(localDate(offer.validTo), 1)) {
      return res.status(400).json({ success: false, message: "The selected stay must finish within the offer validity period." });
    }

    const partySize = Number(guests);
    if (!Number.isInteger(partySize) || partySize < 1 || partySize > 50) {
      return res.status(400).json({ success: false, message: "Guests must be a whole number between 1 and 50." });
    }
    const nights = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000);
    if (!Number.isInteger(nights) || nights < 1 || nights > 90) {
      return res.status(400).json({ success: false, message: "The selected stay must be between 1 and 90 nights." });
    }

    const guest = await getGuest(req.user._id);
    if (!guest) return res.status(404).json({ success: false, message: "Guest profile not found." });

    let linkedReservation = null;
    if (offer.audienceAccess === "room-guests") {
      if (!mongoose.isValidObjectId(reservationId)) {
        return res.status(403).json({ success: false, message: "Choose one of your eligible room reservations to use this offer." });
      }
      const eligibleStay = await Reservation.findOne({
        _id: reservationId,
        guest: guest._id,
        status: { $in: ["confirmed", "checked-in"] },
      }).select("_id checkInDate checkOutDate");
      const stayStart = eligibleStay ? localDate(eligibleStay.checkInDate) : "";
      const stayEnd = eligibleStay ? localDate(eligibleStay.checkOutDate) : "";
      if (!eligibleStay || stayStart > start || stayEnd < end) {
        return res.status(403).json({ success: false, message: "This offer can only be reserved for dates covered by one of your confirmed room stays." });
      }
      linkedReservation = eligibleStay;
    } else if (reservationId) {
      if (!mongoose.isValidObjectId(reservationId)) {
        return res.status(400).json({ success: false, message: "The selected room reservation is invalid." });
      }
      linkedReservation = await Reservation.findOne({ _id: reservationId, guest: guest._id }).select("_id");
      if (!linkedReservation) {
        return res.status(400).json({ success: false, message: "The selected room reservation does not belong to this account." });
      }
    }

    const discount = Number(offer.discountPercent || 0);
    const unitPrice = Math.round(Number(offer.price || 0) * (1 - discount / 100) * 100) / 100;
    const multiplier = offer.priceBasis === "per-person" ? partySize : offer.priceBasis === "per-night" ? nights : 1;
    const totalAmount = Math.round(unitPrice * multiplier * 100) / 100;

    let paymentPreferences = {
      paymentMethodPreference: "",
      paymentMethodLabel: "",
      paymentPlan: "",
      paymentPlanLabel: "",
      depositPercentage: 0,
      requestedDeposit: 0,
    };
    let advanceRecord = {
      advanceStatus: "none",
      advanceAmount: 0,
      advanceReference: "",
      advanceCardLast4: "",
      advanceWalletLast4: "",
      advancePaidAt: null,
      paymentStatus: "unpaid",
    };

    if (totalAmount > 0) {
      paymentPreferences = await resolvePaymentPreferences({
        paymentMethod: req.body.paymentMethod,
        paymentPlan: req.body.paymentPlan,
        totalAmount,
      });
      const advancePercentage = Number(paymentPreferences.depositPercentage || 0);
      const paymentMethod = paymentPreferences.paymentMethodPreference;
      const lastFour = (value) => /^\d{4}$/.test(String(value || "")) ? String(value) : "";
      const cardLast4 = lastFour(req.body.cardLast4);
      const walletLast4 = lastFour(req.body.walletLast4);
      if (paymentMethod === "card" && !cardLast4) {
        return res.status(400).json({ success: false, message: "Complete the card details before placing the offer reservation." });
      }
      if (["easypaisa", "jazzcash"].includes(paymentMethod) && !walletLast4) {
        return res.status(400).json({ success: false, message: "Complete the wallet details before placing the offer reservation." });
      }
      if (req.body.consent !== true) {
        return res.status(400).json({ success: false, message: "Please authorise the advance payment to continue." });
      }
      // No live payment gateway is connected in this project. Record the selected
      // method and requested advance as pending; never fabricate a payment receipt.
      advanceRecord = {
        advanceStatus: advancePercentage > 0 ? "pending" : "none",
        advanceAmount: paymentPreferences.requestedDeposit,
        advanceReference: "",
        advanceCardLast4: paymentMethod === "card" ? cardLast4 : "",
        advanceWalletLast4: ["easypaisa", "jazzcash"].includes(paymentMethod) ? walletLast4 : "",
        advancePaidAt: null,
        paymentStatus: "unpaid",
      };
    }

    const booking = await OfferBooking.create({
      reference: makeReference(),
      guest: guest._id,
      user: req.user._id,
      offer: offer._id,
      offerName: offer.name,
      offerSlug: offer.slug,
      roomReservation: linkedReservation?._id || null,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      guests: partySize,
      nights,
      priceBasis: offer.priceBasis,
      unitPrice,
      discountPercent: discount,
      totalAmount,
      paymentMethod: paymentPreferences.paymentMethodPreference,
      paymentMethodLabel: paymentPreferences.paymentMethodLabel,
      paymentPlan: paymentPreferences.paymentPlan,
      paymentPlanLabel: paymentPreferences.paymentPlanLabel,
      depositPercentage: paymentPreferences.depositPercentage,
      requestedDeposit: paymentPreferences.requestedDeposit,
      ...advanceRecord,
      notes: String(notes || "").trim().slice(0, 1200),
      status: "pending",
    });

    await writeActivityLog({
      actor: req.user._id,
      actorName: req.user.name || "Guest",
      actorEmail: req.user.email || "",
      actorRole: req.user.role || "guest",
      action: "offer-reservation.created",
      entityType: "offer-reservation",
      entityId: booking._id,
      entityLabel: `${offer.name} · ${booking.reference}`,
      entityStatus: booking.status,
      subjectUser: req.user._id,
      subjectName: req.user.name || "",
      subjectEmail: req.user.email || "",
      subjectRole: "guest",
      method: "POST",
      route: "/api/offer-bookings",
      statusCode: 201,
      changedFields: ["offerId", "checkInDate", "checkOutDate", "guests", "paymentMethod", "paymentPlan"],
      summary: `${req.user.name || "Guest"} reserved ${offer.name} (${booking.reference})`.slice(0, 240),
    });

    const populated = await populateBooking(OfferBooking.findById(booking._id));
    await notifyUsersByRoles({
      roles: STAFF_ROLES,
      title: "New offer reservation",
      message: `${req.user.name || "A guest"} reserved ${offer.name} for ${start} to ${end}. Review it in Offer Reservations. Reference ${booking.reference}.`,
      type: "booking",
      relatedId: booking._id,
    });
    await createNotification({
      user: req.user._id,
      title: "Offer reservation received",
      message: `${offer.name} is awaiting the hotel team's confirmation. Reference ${booking.reference}.`,
      type: "booking",
      relatedId: booking._id,
    });

    return res.status(201).json({
      success: true,
      message: "Your offer reservation has been received. The hotel team will confirm it shortly.",
      booking: populated,
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "This offer reservation already exists." });
    if (error.status === 400) return res.status(400).json({ success: false, message: error.message });
    console.error("Create offer booking error:", error);
    return res.status(500).json({ success: false, message: "Could not create this offer reservation." });
  }
};

const getMyOfferBookings = async (req, res) => {
  try {
    const guest = await getGuest(req.user._id);
    if (!guest) return res.status(404).json({ success: false, message: "Guest profile not found." });
    const bookings = await populateBooking(OfferBooking.find({ guest: guest._id }).sort({ createdAt: -1 }));
    return res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    console.error("Get my offer reservations error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load your offer reservations." });
  }
};

const getOfferBookings = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && ["pending", "confirmed", "declined", "completed", "cancelled"].includes(status)) {
      filter.status = status;
    }
    const bookings = await populateBooking(OfferBooking.find(filter).sort({ createdAt: -1 }));
    return res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    console.error("Get offer reservations error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load offer reservations." });
  }
};

const updateOfferBookingStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid offer reservation reference." });
    }
    const allowed = new Set(["confirmed", "declined", "completed", "cancelled"]);
    const status = String(req.body.status || "").trim();
    if (!allowed.has(status)) {
      return res.status(400).json({ success: false, message: "Choose a valid reservation status." });
    }
    const booking = await OfferBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: "Offer reservation not found." });

    if (status === "confirmed" && booking.advanceAmount > 0 && booking.advanceStatus !== "paid") {
      return res.status(409).json({ success: false, message: "Mark the full payment as received before confirming this offer reservation." });
    }
    if (status === "completed" && booking.paymentStatus !== "paid") {
      return res.status(409).json({ success: false, message: "Mark the full payment as received before completing this offer reservation." });
    }

    const permitted = booking.status === "pending"
      ? ["confirmed", "declined", "cancelled"]
      : booking.status === "confirmed"
        ? ["completed", "cancelled"]
        : [];
    if (!permitted.includes(status)) {
      return res.status(409).json({ success: false, message: `A ${booking.status} reservation cannot be changed to ${status}.` });
    }

    booking.status = status;
    booking.staffNote = String(req.body.staffNote || "").trim().slice(0, 1200);
    booking.reviewedBy = req.user._id;
    booking.reviewedAt = new Date();
    await booking.save();

    await writeActivityLog({
      actor: req.user._id,
      actorName: req.user.name || "Unknown user",
      actorEmail: req.user.email || "",
      actorRole: req.user.role,
      action: `offer-reservation.${status}`,
      entityType: "offer-reservation",
      entityId: booking._id,
      entityLabel: `${booking.offerName} · ${booking.reference}`,
      entityStatus: status,
      subjectUser: booking.user,
      subjectRole: "guest",
      method: "PUT",
      route: `/api/offer-bookings/${booking._id}/status`,
      statusCode: 200,
      changedFields: ["status", "staffNote"],
      summary: `${req.user.name || "Staff"} (${req.user.role}) ${status} offer reservation ${booking.reference}`.slice(0, 240),
    });

    await createNotification({
      user: booking.user,
      title: `Offer reservation ${status}`,
      message: `${booking.offerName} (${booking.reference}) is now ${status}.${booking.staffNote ? ` Team note: ${booking.staffNote}` : ""}`,
      type: "booking",
      relatedId: booking._id,
    });

    const populated = await populateBooking(OfferBooking.findById(booking._id));
    return res.json({ success: true, message: `Offer reservation ${status}.`, booking: populated });
  } catch (error) {
    console.error("Update offer reservation error:", error.message);
    return res.status(500).json({ success: false, message: "Could not update this offer reservation." });
  }
};


const updateOfferBookingPayment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid offer reservation reference." });
    }

    const booking = await OfferBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: "Offer reservation not found." });

    if (!ACTIVE_BOOKING_STATUSES.includes(booking.status)) {
      return res.status(409).json({ success: false, message: "Payment can only be recorded for an active offer reservation." });
    }
    if (req.body?.fullPaymentDone !== true) {
      return res.status(400).json({ success: false, message: "Tick Full Payment Done to record that the full amount has been received." });
    }
    if (booking.paymentStatus === "paid") {
      return res.status(409).json({ success: false, message: "Full payment has already been recorded for this offer reservation." });
    }

    const verifiedAt = new Date();
    booking.paymentStatus = "paid";
    if (booking.advanceAmount > 0) {
      booking.advanceStatus = "paid";
      booking.advancePaidAt = verifiedAt;
    }
    booking.advanceReference = "";
    booking.paymentVerifiedBy = req.user._id;
    booking.paymentVerifiedAt = verifiedAt;
    await booking.save();

    await writeActivityLog({
      actor: req.user._id,
      actorName: req.user.name || "Unknown user",
      actorEmail: req.user.email || "",
      actorRole: req.user.role,
      action: "offer-reservation.payment.full-paid",
      entityType: "offer-reservation",
      entityId: booking._id,
      entityLabel: `${booking.offerName} · ${booking.reference}`,
      entityStatus: booking.paymentStatus,
      subjectUser: booking.user,
      subjectRole: "guest",
      method: "PUT",
      route: `/api/offer-bookings/${booking._id}/payment`,
      statusCode: 200,
      changedFields: ["paymentStatus", "advanceStatus", "advancePaidAt", "paymentVerifiedBy", "paymentVerifiedAt"],
      summary: `${req.user.name || "Staff"} (${req.user.role}) marked full payment as received for offer reservation ${booking.reference}`.slice(0, 240),
    });

    await createNotification({
      user: booking.user,
      title: "Offer full payment recorded",
      message: `The hotel team has marked the full payment as received for ${booking.offerName} (${booking.reference}).`,
      type: "payment",
      relatedId: booking._id,
    });

    const populated = await populateBooking(OfferBooking.findById(booking._id));
    return res.json({
      success: true,
      message: "Full payment marked as received.",
      booking: populated,
    });
  } catch (error) {
    console.error("Record offer full payment error:", error.message);
    return res.status(500).json({ success: false, message: "Could not update offer payment status." });
  }
};

module.exports = {
  getOfferEligibility,
  createOfferBooking,
  getMyOfferBookings,
  getOfferBookings,
  updateOfferBookingStatus,
  updateOfferBookingPayment,
};
