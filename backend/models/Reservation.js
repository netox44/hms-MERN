const mongoose = require("mongoose");

const reservationSchema = new mongoose.Schema(
    {
        idempotencyKey: { type: String, select: false },
        requestFingerprint: { type: String, select: false },
        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
        },

        room: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            required: true,
        },

        checkInDate: {
            type: Date,
            required: true,
        },

        checkOutDate: {
            type: Date,
            required: true,
        },

        adults: {
            type: Number,
            default: 1,
            min: 1,
        },

        children: {
            type: Number,
            default: 0,
            min: 0,
        },

        status: {
            type: String,
            enum: [
                "pending",
                "confirmed",
                "checked-in",
                "checked-out",
                "cancelled",
            ],
            default: "pending",
        },

        specialRequests: {
            type: String,
            default: "",
        },

        totalAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        paymentStatus: {
            type: String,
            enum: ["unpaid", "partial", "paid"],
            default: "unpaid",
        },
        
        paymentMethodPreference: {
            type: String,
            enum: ["cash", "card", "bank_transfer", "easypaisa", "jazzcash", "online", ""],
            default: "",
        },
        paymentMethodLabel: { type: String, trim: true, maxlength: 80, default: "" },
        paymentPlan: { type: String, trim: true, maxlength: 48, default: "" },
        paymentPlanLabel: { type: String, trim: true, maxlength: 80, default: "" },
        depositPercentage: { type: Number, min: 0, max: 100, default: 0 },
        requestedDeposit: { type: Number, min: 0, default: 0 },

        
        
        
        
        
        
        
        advanceStatus: {
            type: String,
            enum: ["none", "pending", "paid", "failed"],
            default: "none",
        },
        advanceAmount: { type: Number, min: 0, default: 0 },
        advanceMethod: { type: String, trim: true, maxlength: 32, default: "" },
        advanceMethodLabel: { type: String, trim: true, maxlength: 80, default: "" },
        advanceReference: { type: String, trim: true, maxlength: 64, default: "" },
        advanceCardLast4: { type: String, match: /^$|^\d{4}$/, default: "" },
        advanceWalletLast4: { type: String, match: /^$|^\d{4}$/, default: "" },
        advancePaidAt: { type: Date, default: null },
    },
    {
        timestamps: true,
    }
);

reservationSchema.index({ guest: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });
reservationSchema.index({ room: 1, checkInDate: 1, checkOutDate: 1 });
reservationSchema.index({ guest: 1, createdAt: -1 });
reservationSchema.index({ status: 1, checkInDate: 1 });

module.exports = mongoose.model("Reservation", reservationSchema);