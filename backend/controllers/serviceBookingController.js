const mongoose = require("mongoose");
const ServiceBooking = require("../models/ServiceBooking");
const Service = require("../models/Service");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");

const HOSTEL_TIME_ZONE = "Asia/Karachi";
const ONLINE_METHODS = ["easypaisa", "jazzcash", "card"];
const METHOD_LABELS = {
  easypaisa: "Easypaisa",
  jazzcash: "JazzCash",
  card: "Debit / credit card",
};
const STAFF_ROLES = ["admin", "manager", "receptionist"];

const localDateValue = (value) => {
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: HOSTEL_TIME_ZONE }).format(parsed);
};

const minutesOf = (time) => {
  const [hours, minutes] = String(time || "").split(":").map(Number);
  return hours * 60 + minutes;
};

const overlaps = (startA, endA, startB, endB) =>
  minutesOf(startA) < minutesOf(endB) && minutesOf(endA) > minutesOf(startB);

const isRealDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(new Date(`${value}T12:00:00`).getTime());

const makeReference = () =>
  `SB-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

const populateBooking = (query) =>
  query
    .populate({ path: "guest", populate: { path: "user", select: "name email phone role" } })
    .populate({
      path: "reservation",
      populate: {
        path: "room",
        select: "roomNumber floor",
        populate: { path: "roomType", select: "name" },
      },
    })
    .populate("service")
    .populate("reviewedBy", "name email role");

const eligibleReservations = async (guestId) => {
  const today = localDateValue(new Date());
  
  
  
  
  const stays = await Reservation.find({
    guest: guestId,
    status: { $ne: "cancelled" },
    checkOutDate: { $gte: new Date(`${today}T00:00:00`) },
  })
    .populate({ path: "room", select: "roomNumber floor", populate: { path: "roomType", select: "name" } })
    .sort({ checkInDate: 1 });

  return stays.map((stay) => ({
    _id: stay._id,
    checkInDate: stay.checkInDate,
    checkOutDate: stay.checkOutDate,
    checkIn: localDateValue(stay.checkInDate),
    checkOut: localDateValue(stay.checkOutDate),
    status: stay.status,
    roomNumber: stay.room?.roomNumber || "",
    roomType: stay.room?.roomType?.name || "Room",
  }));
};





const getEligibility = async (req, res) => {
  try {
    const guest = await Guest.findOne({ user: req.user._id });
    if (!guest) {
      return res.status(404).json({ success: false, message: "Guest profile not found." });
    }

    const stays = await eligibleReservations(guest._id);
    return res.json({
      success: true,
      eligible: stays.length > 0,
      stays,
    });
  } catch (error) {
    console.error("Service booking eligibility error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Could not check your room reservation.",
    });
  }
};





const createServiceBooking = async (req, res) => {
  try {
    const { service: serviceId, reservationId, date, startTime, endTime, guests, notes, paymentMethod } = req.body;

    if (!mongoose.isValidObjectId(serviceId)) {
      return res.status(400).json({ success: false, message: "Choose a hotel facility or experience." });
    }

    const guest = await Guest.findOne({ user: req.user._id });
    if (!guest) {
      return res.status(404).json({ success: false, message: "Guest profile not found." });
    }

    const stays = await eligibleReservations(guest._id);
    if (!stays.length) {
      return res.status(403).json({
        success: false,
        message: "Facilities and experiences can be reserved once you have a room booking.",
      });
    }

    const stay = reservationId
      ? stays.find((item) => String(item._id) === String(reservationId))
      : stays[0];
    if (!stay) {
      return res.status(403).json({
        success: false,
        message: "Choose one of your confirmed room stays.",
      });
    }

    const service = await Service.findById(serviceId);
    if (!service || !service.isAvailable) {
      return res.status(404).json({ success: false, message: "This listing is not available." });
    }

    const bookingDate = String(date || "");
    if (!isRealDate(bookingDate)) {
      return res.status(400).json({ success: false, message: "Choose a valid booking date." });
    }
    if (bookingDate < stay.checkIn || bookingDate > stay.checkOut) {
      return res.status(400).json({
        success: false,
        message: `Choose a date between ${stay.checkIn} and ${stay.checkOut} (your stay dates).`,
      });
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime || "")) {
      return res.status(400).json({ success: false, message: "Choose a valid start and end time." });
    }
    if (minutesOf(endTime) <= minutesOf(startTime)) {
      return res.status(400).json({ success: false, message: "The end time must be after the start time." });
    }

    const headcount = Number(guests ?? 1);
    if (!Number.isInteger(headcount) || headcount < 1 || headcount > 50) {
      return res.status(400).json({ success: false, message: "Guests must be a whole number between 1 and 50." });
    }

    
    const dayBookings = await ServiceBooking.find({
      date: bookingDate,
      status: { $in: ["pending", "approved"] },
      $or: [{ service: service._id }, { guest: guest._id }],
    }).select("service guest startTime endTime");

    const slotTaken = dayBookings.some((booking) =>
      booking.service.toString() === service._id.toString() &&
      overlaps(startTime, endTime, booking.startTime, booking.endTime),
    );
    if (slotTaken) {
      return res.status(409).json({
        success: false,
        message: "That time slot has just been reserved. Please choose another time.",
      });
    }

    const guestBusy = dayBookings.some(
      (booking) =>
        booking.guest.toString() === guest._id.toString() &&
        overlaps(startTime, endTime, booking.startTime, booking.endTime),
    );
    if (guestBusy) {
      return res.status(409).json({
        success: false,
        message: "You already have another booking during that time.",
      });
    }

    const totalAmount = Math.max(0, Number(service.price || 0));

    let method = "";
    let methodLabel = "";
    let paymentStatus = "unpaid";
    let paidAmount = 0;
    let paymentReference = "";

    if (totalAmount > 0) {
      if (!ONLINE_METHODS.includes(paymentMethod)) {
        return res.status(400).json({
          success: false,
          message: "Choose Easypaisa, JazzCash or card to confirm this booking.",
        });
      }
      method = paymentMethod;
      methodLabel = METHOD_LABELS[paymentMethod];
      paymentStatus = "paid";
      paidAmount = totalAmount;
      paymentReference = `SIM-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
    }

    const booking = await ServiceBooking.create({
      guest: guest._id,
      reservation: stay._id,
      service: service._id,
      serviceName: service.name,
      serviceCategory: service.category,
      date: bookingDate,
      startTime,
      endTime,
      guests: headcount,
      notes: String(notes || "").trim().slice(0, 500),
      totalAmount,
      paymentMethod: method,
      paymentMethodLabel: methodLabel,
      paidAmount,
      paymentStatus,
      paymentReference,
      reference: makeReference(),
      status: "pending",
    });

    const populated = await populateBooking(ServiceBooking.findById(booking._id));

    await notifyUsersByRoles({
      roles: STAFF_ROLES,
      title: "New facility booking",
      message: `${req.user.name || "A guest"} requested ${service.name} on ${bookingDate} from ${startTime} to ${endTime}. Approve or decline it from Facility Bookings.`,
      type: "service",
      relatedId: booking._id,
    });

    if (guest.user) {
      await createNotification({
        user: guest.user,
        title: "Booking request received",
        message: `${service.name} on ${bookingDate}, ${startTime}–${endTime}. The hotel team will review it shortly. Reference ${booking.reference}.`,
        type: "service",
        relatedId: booking._id,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Booking request sent. The hotel team will confirm it shortly.",
      booking: populated,
    });
  } catch (error) {
    console.error("Create service booking error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not create this booking.",
    });
  }
};





const getMyServiceBookings = async (req, res) => {
  try {
    const guest = await Guest.findOne({ user: req.user._id });
    if (!guest) {
      return res.status(404).json({ success: false, message: "Guest profile not found." });
    }

    const bookings = await populateBooking(
      ServiceBooking.find({ guest: guest._id }).sort({ date: 1, startTime: 1 }),
    );

    return res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    console.error("Get my service bookings error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load your bookings." });
  }
};





const getServiceBookings = async (req, res) => {
  try {
    const filter = {};
    const status = String(req.query.status || "");
    if (["pending", "approved", "rejected", "cancelled", "completed"].includes(status)) {
      filter.status = status;
    }

    const bookings = await populateBooking(
      ServiceBooking.find(filter).sort({ createdAt: -1 }),
    );

    return res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    console.error("Get service bookings error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load facility bookings." });
  }
};





const updateServiceBookingStatus = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID." });
    }

    const status = String(req.body.status || "");
    if (!["approved", "rejected", "cancelled", "completed"].includes(status)) {
      return res.status(400).json({ success: false, message: "Choose a valid booking status." });
    }

    const booking = await ServiceBooking.findById(req.params.id).populate({
      path: "guest",
      populate: { path: "user", select: "name email" },
    });
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    if (["rejected", "cancelled", "completed"].includes(booking.status) && status !== "completed") {
      return res.status(400).json({
        success: false,
        message: "This booking can no longer be changed.",
      });
    }

    booking.status = status;
    booking.staffNote = String(req.body.note || "").trim().slice(0, 500);
    booking.reviewedBy = req.user._id;
    booking.reviewedAt = new Date();
    await booking.save();

    const populated = await populateBooking(ServiceBooking.findById(booking._id));

    if (booking.guest?.user?._id) {
      const messages = {
        approved: `Your ${booking.serviceName} booking on ${booking.date} (${booking.startTime}–${booking.endTime}) is confirmed.`,
        rejected: `Your ${booking.serviceName} booking on ${booking.date} was not approved.${booking.staffNote ? ` Note: ${booking.staffNote}` : ""}`,
        cancelled: `Your ${booking.serviceName} booking on ${booking.date} was cancelled by the hotel.${booking.staffNote ? ` Note: ${booking.staffNote}` : ""}`,
        completed: `Your ${booking.serviceName} booking on ${booking.date} is marked as completed.`,
      };
      await createNotification({
        user: booking.guest.user._id,
        title:
          status === "approved"
            ? "Booking confirmed"
            : status === "completed"
              ? "Booking completed"
              : "Booking update",
        message: messages[status],
        type: "service",
        relatedId: booking._id,
      });
    }

    return res.json({
      success: true,
      message:
        status === "approved"
          ? "Booking approved and the guest has been notified."
          : status === "rejected"
            ? "Booking declined and the guest has been notified."
            : "Booking updated.",
      booking: populated,
    });
  } catch (error) {
    console.error("Update service booking error:", error);
    return res.status(500).json({ success: false, message: "Could not update this booking." });
  }
};





const cancelMyServiceBooking = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID." });
    }
    const guest = await Guest.findOne({ user: req.user._id });
    if (!guest) {
      return res.status(404).json({ success: false, message: "Guest profile not found." });
    }

    const booking = await ServiceBooking.findOne({ _id: req.params.id, guest: guest._id });
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    if (!["pending", "approved"].includes(booking.status)) {
      return res.status(400).json({ success: false, message: "This booking can no longer be cancelled." });
    }

    booking.status = "cancelled";
    booking.staffNote = "Cancelled by the guest.";
    await booking.save();

    await notifyUsersByRoles({
      roles: STAFF_ROLES,
      title: "Facility booking cancelled",
      message: `${req.user.name || "A guest"} cancelled ${booking.serviceName} on ${booking.date} (${booking.startTime}–${booking.endTime}).`,
      type: "service",
      relatedId: booking._id,
    });

    return res.json({ success: true, message: "Booking cancelled." });
  } catch (error) {
    console.error("Cancel service booking error:", error.message);
    return res.status(500).json({ success: false, message: "Could not cancel this booking." });
  }
};

module.exports = {
  getEligibility,
  createServiceBooking,
  getMyServiceBookings,
  getServiceBookings,
  updateServiceBookingStatus,
  cancelMyServiceBooking,
};
