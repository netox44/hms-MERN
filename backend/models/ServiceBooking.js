const mongoose = require("mongoose");

const serviceBookingSchema = new mongoose.Schema(
    {
        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
            index: true,
        },

        
        reservation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Reservation",
            required: true,
            index: true,
        },

        service: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: true,
            index: true,
        },

        
        serviceName: { type: String, trim: true, default: "" },
        serviceCategory: { type: String, trim: true, default: "" },

        
        
        date: {
            type: String,
            required: true,
            match: [/^\d{4}-\d{2}-\d{2}$/, "Choose a valid booking date."],
            index: true,
        },

        startTime: {
            type: String,
            required: true,
            match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid start time."],
        },

        endTime: {
            type: String,
            required: true,
            match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a valid end time."],
        },

        guests: {
            type: Number,
            default: 1,
            min: 1,
            max: 50,
        },

        notes: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        totalAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        paymentMethod: {
            type: String,
            enum: ["", "cash", "card", "bank_transfer", "easypaisa", "jazzcash", "online"],
            default: "",
        },

        paymentMethodLabel: { type: String, trim: true, maxlength: 80, default: "" },

        paidAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        paymentStatus: {
            type: String,
            enum: ["unpaid", "partial", "paid"],
            default: "unpaid",
        },

        paymentReference: { type: String, trim: true, maxlength: 120, default: "" },

        reference: {
            type: String,
            unique: true,
            trim: true,
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected", "cancelled", "completed"],
            default: "pending",
            index: true,
        },

        staffNote: { type: String, trim: true, maxlength: 500, default: "" },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        reviewedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

serviceBookingSchema.index({ service: 1, date: 1, status: 1 });

module.exports = mongoose.model("ServiceBooking", serviceBookingSchema);
