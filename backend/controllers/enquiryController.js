const mongoose = require("mongoose");
const BookingEnquiry = require("../models/BookingEnquiry");
const User = require("../models/User");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");
const { sendEmail } = require("../services/emailService");
const { resolvePaymentPreferences } = require("../utils/paymentPreferences");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);

const makeReference = () => {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const random = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `AU-${stamp}${random}`;
};

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const createEnquiry = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: "Please sign in with a guest account to submit a stay enquiry." });
    if (req.user.role !== "guest") return res.status(403).json({ success: false, message: "Only guest accounts can submit stay enquiries." });
    const body = req.body || {};
    
    
    const name = clean(req.user.name, 80);
    const email = clean(req.user.email, 120).toLowerCase();
    const phone = clean(req.user.phone || body.phone, 40);
    const roomType = clean(body.roomType, 80);
    const message = clean(body.message, 1200);
    const paymentPreferences = await resolvePaymentPreferences({
      paymentMethod: body.paymentMethod,
      paymentPlan: body.paymentPlan,
    });
    const adults = Math.min(20, Math.max(1, Number(body.adults) || 2));
    const children = Math.min(20, Math.max(0, Number(body.children) || 0));
    const rooms = Math.min(10, Math.max(1, Number(body.rooms) || 1));

    const errors = {};
    if (name.length < 2) errors.name = "Please enter your full name.";
    if (!EMAIL_PATTERN.test(email))
      errors.email = "Please enter a valid email address.";
    if (phone && phone.replace(/[^\d+]/g, "").length < 6)
      errors.phone = "Please enter a valid telephone number.";

    const checkInDate = new Date(body.checkInDate);
    const checkOutDate = new Date(body.checkOutDate);

    if (Number.isNaN(checkInDate.getTime()))
      errors.checkInDate = "Please choose a valid arrival date.";
    if (Number.isNaN(checkOutDate.getTime()))
      errors.checkOutDate = "Please choose a valid departure date.";
    if (
      !errors.checkInDate &&
      !errors.checkOutDate &&
      checkOutDate <= checkInDate
    ) {
      errors.checkOutDate = "Departure must be after arrival.";
    }

    if (Object.keys(errors).length) {
      return res.status(400).json({ success: false, errors });
    }

    
    const recentDuplicate = await BookingEnquiry.findOne({
      user: req.user._id,
      email,
      checkInDate,
      checkOutDate,
      roomType,
      createdAt: { $gte: new Date(Date.now() - 2 * 60 * 1000) },
    }).lean();

    if (recentDuplicate) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        reference: recentDuplicate.reference,
        message:
          "We already have your enquiry and will be in touch shortly.",
      });
    }

    const enquiry = await BookingEnquiry.create({
      reference: makeReference(),
      user: req.user._id,
      name,
      email,
      phone,
      roomType,
      checkInDate,
      checkOutDate,
      adults,
      children,
      rooms,
      message,
      ...paymentPreferences,
    });

    const summary = `New stay enquiry ${enquiry.reference} — ${name}, ${roomType || "any room"}, ${checkInDate.toLocaleDateString("en-GB")} to ${checkOutDate.toLocaleDateString("en-GB")}, ${adults} adult(s), ${children} child(ren), ${rooms} room(s). Payment preference: ${enquiry.paymentMethodLabel}; plan: ${enquiry.paymentPlanLabel}.`;

    try {
      await notifyUsersByRoles({
        roles: ["admin", "manager", "receptionist"],
        title: "New Stay Enquiry",
        message: summary,
        type: "booking",
        relatedId: enquiry._id,
      });
    } catch (notificationError) {
      console.error(
        "Enquiry notification error:",
        notificationError.message,
      );
    }

    const receiver = process.env.CONTACT_RECEIVER_EMAIL;
    if (receiver) {
      void sendEmail({
        to: receiver,
        subject: `The Grandelle — stay enquiry ${enquiry.reference}`,
        text: `${summary}\n\nEmail: ${email}\nPhone: ${phone || "—"}\n\n${message}`,
        html: `<h2>New stay enquiry</h2><p><b>Reference:</b> ${escapeHtml(enquiry.reference)}</p><p><b>Name:</b> ${escapeHtml(name)}</p><p><b>Email:</b> ${escapeHtml(email)}</p><p><b>Phone:</b> ${escapeHtml(phone || "—")}</p><p><b>Room:</b> ${escapeHtml(roomType || "Any")}</p><p><b>Arrival:</b> ${checkInDate.toDateString()}<br><b>Departure:</b> ${checkOutDate.toDateString()}</p><p><b>Guests:</b> ${adults} adult(s), ${children} child(ren) · ${rooms} room(s)</p><p><b>Payment preference:</b> ${escapeHtml(enquiry.paymentMethodLabel)} · ${escapeHtml(enquiry.paymentPlanLabel)} (${enquiry.depositPercentage}% requested deposit)</p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
      }).catch(() => {});
    }

    return res.status(201).json({
      success: true,
      message:
        "Your enquiry has been received. Our reservations team will reply within one business day.",
      enquiry: {
        reference: enquiry.reference,
        checkInDate: enquiry.checkInDate,
        checkOutDate: enquiry.checkOutDate,
        adults: enquiry.adults,
        children: enquiry.children,
        rooms: enquiry.rooms,
        roomType: enquiry.roomType,
        paymentMethodLabel: enquiry.paymentMethodLabel,
        paymentPlanLabel: enquiry.paymentPlanLabel,
        depositPercentage: enquiry.depositPercentage,
      },
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error("Create enquiry error:", error.message);
    return res.status(500).json({
      success: false,
      message:
        "We could not send your enquiry just now. Please try again or call the house directly.",
    });
  }
};

const getEnquiries = async (req, res) => {
  try {
    const query = {};
    if (req.query.status && ["new", "contacted", "confirmed", "closed"].includes(String(req.query.status))) {
      query.status = String(req.query.status);
    }
    const includeArchived = req.query.includeArchived === "true" && ["admin", "manager"].includes(req.user?.role);
    query.archivedAt = includeArchived ? { $ne: null } : null;
    const enquiries = await BookingEnquiry.find(query)
      .populate("user", "name email role")
      .populate("assignedTo", "name email role")
      .populate("assignedBy", "name email role")
      .populate("lastHandledBy", "name email role")
      .populate("confirmedBy", "name email role")
      .populate("closedBy", "name email role")
      .populate("archivedBy", "name email role")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();
    return res.json({ success: true, count: enquiries.length, enquiries });
  } catch (error) {
    console.error("Stay enquiry query failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load enquiries." });
  }
};

const updateEnquiry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid enquiry ID." });
    }
    const incoming = req.body || {};
    if (Object.keys(incoming).some((key) => !["status", "assignedTo"].includes(key))) {
      return res.status(400).json({ success: false, message: "Only enquiry status and staff assignment may be updated." });
    }
    const current = await BookingEnquiry.findOne({ _id: req.params.id, archivedAt: null });
    if (!current) return res.status(404).json({ success: false, message: "Enquiry not found or archived." });

    const actorRole = req.user?.role;
    const isManagement = ["admin", "manager"].includes(actorRole);
    const isReceptionist = actorRole === "receptionist";
    if (!isManagement && !isReceptionist) {
      return res.status(403).json({ success: false, message: "Your role cannot process stay enquiries." });
    }
    const currentAssigneeId = String(current.assignedTo || "");
    if (isReceptionist && currentAssigneeId && currentAssigneeId !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "This enquiry is assigned to another reservations colleague. You can view its progress but cannot modify it." });
    }
    if (Object.prototype.hasOwnProperty.call(incoming, "assignedTo") && !isManagement) {
      return res.status(403).json({ success: false, message: "Only a Manager or Admin can assign an enquiry to another employee." });
    }

    const updates = { lastHandledBy: req.user._id };
    if (Object.prototype.hasOwnProperty.call(incoming, "assignedTo")) {
      if (["confirmed", "closed"].includes(current.status)) {
        return res.status(409).json({ success: false, message: "Responsibility cannot be reassigned after an enquiry has been confirmed or closed." });
      }
      if (incoming.assignedTo === null || incoming.assignedTo === "") {
        updates.assignedTo = null;
        updates.assignedBy = req.user._id;
      } else {
        if (!mongoose.isValidObjectId(incoming.assignedTo)) {
          return res.status(400).json({ success: false, message: "Select a valid staff account." });
        }
        const assignee = await User.findOne({ _id: incoming.assignedTo, role: { $in: ["manager", "receptionist"] }, isActive: true, archivedAt: null }).select("_id");
        if (!assignee) return res.status(400).json({ success: false, message: "Select an active Manager or Receptionist account." });
        updates.assignedTo = assignee._id;
        updates.assignedBy = req.user._id;
      }
    }

    const nextStatus = incoming.status;
    if (nextStatus !== undefined) {
      if (!["new", "contacted", "confirmed", "closed"].includes(nextStatus)) {
        return res.status(400).json({ success: false, message: "Choose a valid enquiry status." });
      }
      const transitions = {
        new: ["contacted", "closed"],
        contacted: ["confirmed", "closed"],
        confirmed: ["closed"],
        closed: [],
      };
      if (nextStatus !== current.status && !transitions[current.status]?.includes(nextStatus)) {
        return res.status(409).json({ success: false, message: "This enquiry has already moved beyond the requested stage. Refresh the list and review its current status." });
      }
      if (nextStatus === "contacted" && isReceptionist && !currentAssigneeId && !updates.assignedTo) {
        updates.assignedTo = req.user._id;
        updates.assignedBy = req.user._id;
      }
      if (nextStatus === "confirmed" && isReceptionist && currentAssigneeId !== String(req.user._id) && String(updates.assignedTo || "") !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: "Take responsibility for the enquiry before confirming it." });
      }
      if (nextStatus === "confirmed" && current.status !== "confirmed") {
        updates.confirmedBy = req.user._id;
        updates.confirmedAt = new Date();
      }
      if (nextStatus === "closed" && current.status !== "closed") {
        updates.closedBy = req.user._id;
        updates.closedAt = new Date();
      }
      updates.status = nextStatus;
    }

    if (Object.keys(updates).length === 1 && updates.lastHandledBy) {
      return res.status(400).json({ success: false, message: "No valid enquiry update was provided." });
    }

    const saved = await BookingEnquiry.findOneAndUpdate(
      { _id: current._id, status: current.status, updatedAt: current.updatedAt, archivedAt: null, assignedTo: current.assignedTo || null },
      { $set: updates },
      { new: true, runValidators: true },
    )
      .populate("user", "name email role")
      .populate("assignedTo", "name email role")
      .populate("assignedBy", "name email role")
      .populate("lastHandledBy", "name email role")
      .populate("confirmedBy", "name email role")
      .populate("closedBy", "name email role");
    if (!saved) return res.status(409).json({ success: false, message: "Another team member updated this enquiry. Refresh the list before taking further action." });

    const assigneeId = saved.assignedTo?._id || saved.assignedTo;
    if (assigneeId && String(assigneeId) !== currentAssigneeId) {
      await createNotification({
        user: assigneeId,
        title: "Stay Enquiry Assigned",
        message: `Enquiry ${saved.reference} has been assigned to you by ${req.user.name}.`,
        type: "booking",
        relatedId: saved._id,
      });
    }
    if (nextStatus && nextStatus !== current.status) {
      const enquiryUserId = saved.user?._id || saved.user;
      if (enquiryUserId) {
        await createNotification({
          user: enquiryUserId,
          title: "Stay Enquiry Updated",
          message: `Your enquiry ${saved.reference} is now ${saved.status}.`,
          type: "booking",
          relatedId: saved._id,
        });
      }
      await notifyUsersByRoles({
        roles: ["admin", "manager", "receptionist"],
        title: "Stay Enquiry Updated",
        message: `Enquiry ${saved.reference} is now ${saved.status}, updated by ${req.user.name}.`,
        type: "booking",
        relatedId: saved._id,
        excludeUserId: req.user._id,
      });
    }
    return res.json({ success: true, enquiry: saved });
  } catch (error) {
    console.error("Stay enquiry update failed:", error.message);
    return res.status(500).json({ success: false, message: "The enquiry could not be updated." });
  }
};

const deleteEnquiry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid enquiry ID." });
    }
    const archivedAt = new Date();
    const enquiry = await BookingEnquiry.findOneAndUpdate(
      { _id: req.params.id, archivedAt: null },
      { $set: { archivedAt, archivedBy: req.user._id, lastHandledBy: req.user._id } },
      { new: true },
    ).populate("archivedBy", "name email role").populate("closedBy", "name email role");
    if (!enquiry) return res.status(404).json({ success: false, message: "Enquiry not found or already archived." });
    return res.json({ success: true, message: "Enquiry archived. Its history has been preserved.", enquiry });
  } catch (error) {
    console.error("Stay enquiry archive failed:", error.message);
    return res.status(500).json({ success: false, message: "The enquiry could not be archived." });
  }
};

const restoreEnquiry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid enquiry ID." });
    }
    const enquiry = await BookingEnquiry.findOneAndUpdate(
      { _id: req.params.id, archivedAt: { $ne: null } },
      { $set: { archivedAt: null, archivedBy: null, lastHandledBy: req.user._id } },
      { new: true },
    )
      .populate("user", "name email role")
      .populate("assignedTo", "name email role")
      .populate("assignedBy", "name email role")
      .populate("lastHandledBy", "name email role");
    if (!enquiry) return res.status(404).json({ success: false, message: "Archived enquiry not found." });
    return res.json({ success: true, message: "Enquiry restored successfully.", enquiry });
  } catch (error) {
    console.error("Stay enquiry restore failed:", error.message);
    return res.status(500).json({ success: false, message: "The enquiry could not be restored." });
  }
};

module.exports = { createEnquiry, getEnquiries, updateEnquiry, deleteEnquiry, restoreEnquiry };
