const mongoose = require("mongoose");

const offerBookingSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true, trim: true, maxlength: 48 },
    guest: { type: mongoose.Schema.Types.ObjectId, ref: "Guest", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    offer: { type: mongoose.Schema.Types.ObjectId, ref: "HotelPackage", required: true, index: true },
    offerName: { type: String, required: true, trim: true, maxlength: 100 },
    offerSlug: { type: String, required: true, trim: true, maxlength: 120 },
    roomReservation: { type: mongoose.Schema.Types.ObjectId, ref: "Reservation", default: null },
    checkInDate: { type: Date, required: true },
    checkOutDate: { type: Date, required: true },
    guests: { type: Number, required: true, min: 1, max: 50 },
    nights: { type: Number, required: true, min: 1, max: 90 },
    priceBasis: { type: String, enum: ["per-stay", "per-person", "per-night"], default: "per-stay" },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: { type: String, trim: true, maxlength: 32, default: "" },
    paymentMethodLabel: { type: String, trim: true, maxlength: 80, default: "" },
    paymentPlan: { type: String, trim: true, maxlength: 48, default: "" },
    paymentPlanLabel: { type: String, trim: true, maxlength: 80, default: "" },
    depositPercentage: { type: Number, min: 0, max: 100, default: 0 },
    requestedDeposit: { type: Number, min: 0, default: 0 },
    advanceStatus: { type: String, enum: ["none", "pending", "paid", "failed"], default: "none" },
    advanceAmount: { type: Number, min: 0, default: 0 },
    advanceReference: { type: String, trim: true, maxlength: 64, default: "" },
    advanceCardLast4: { type: String, match: /^$|^\d{4}$/, default: "" },
    advanceWalletLast4: { type: String, match: /^$|^\d{4}$/, default: "" },
    advancePaidAt: { type: Date, default: null },
    paymentVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    paymentVerifiedAt: { type: Date, default: null },
    paymentStatus: { type: String, enum: ["unpaid", "partial", "paid"], default: "unpaid" },
    status: { type: String, enum: ["pending", "confirmed", "declined", "completed", "cancelled"], default: "pending", index: true },
    notes: { type: String, trim: true, maxlength: 1200, default: "" },
    staffNote: { type: String, trim: true, maxlength: 1200, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

offerBookingSchema.index({ guest: 1, createdAt: -1 });
offerBookingSchema.index({ offer: 1, checkInDate: 1, status: 1 });
offerBookingSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("OfferBooking", offerBookingSchema);
