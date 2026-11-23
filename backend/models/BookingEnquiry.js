const mongoose = require("mongoose");

const bookingEnquirySchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 40,
    },
    roomType: {
      type: String,
      trim: true,
      default: "",
      maxlength: 80,
    },
    checkInDate: {
      type: Date,
      required: true,
    },
    checkOutDate: {
      type: Date,
      required: true,
    },
    adults: { type: Number, default: 2, min: 1, max: 20 },
    children: { type: Number, default: 0, min: 0, max: 20 },
    rooms: { type: Number, default: 1, min: 1, max: 10 },
    message: { type: String, trim: true, default: "", maxlength: 1200 },
    
    paymentMethodPreference: { type: String, enum: ["cash", "card", "bank_transfer", "online", ""], default: "" },
    paymentMethodLabel: { type: String, trim: true, default: "", maxlength: 80 },
    paymentPlan: { type: String, trim: true, default: "", maxlength: 48 },
    paymentPlanLabel: { type: String, trim: true, default: "", maxlength: 80 },
    depositPercentage: { type: Number, min: 0, max: 100, default: 0 },
    status: {
      type: String,
      enum: ["new", "contacted", "confirmed", "closed"],
      default: "new",
      index: true,
    },
    source: { type: String, default: "website" },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    lastHandledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    confirmedAt: { type: Date, default: null },
    closedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    closedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

bookingEnquirySchema.index({ archivedAt: 1, status: 1, createdAt: -1 });
bookingEnquirySchema.index({ createdAt: -1 });
bookingEnquirySchema.index({ email: 1, checkInDate: 1, checkOutDate: 1 });

module.exports = mongoose.model("BookingEnquiry", bookingEnquirySchema);
