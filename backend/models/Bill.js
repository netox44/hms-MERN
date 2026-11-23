const mongoose = require("mongoose");

const paymentRecordSchema = new mongoose.Schema({
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: ["cash", "card", "bank_transfer", "easypaisa", "jazzcash"], required: true },
    reference: { type: String, trim: true, maxlength: 120, default: "" },
    cardLast4: { type: String, trim: true, match: [/^$|^\d{4}$/, "Card last four digits must contain exactly four digits."], default: "" },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receivedAt: { type: Date, default: Date.now },
}, { _id: true });

const billSchema = new mongoose.Schema(
    {
        reservation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Reservation",
            required: true,
        },

        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
        },

        roomCharges: {
            type: Number,
            default: 0,
            min: 0,
        },

        serviceCharges: {
            type: Number,
            default: 0,
            min: 0,
        },

        tax: {
            type: Number,
            default: 0,
            min: 0,
        },

        discount: {
            type: Number,
            default: 0,
            min: 0,
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },

        paymentStatus: {
            type: String,
            enum: ["unpaid", "partial", "paid"],
            default: "unpaid",
        },

        paymentMethod: {
            type: String,
            enum: ["cash", "card", "bank_transfer", "easypaisa", "jazzcash", "online", ""],
            default: "",
        },

        paymentReference: {
            type: String,
            trim: true,
            default: "",
        },

        cardLast4: {
            type: String,
            trim: true,
            match: [/^$|^\d{4}$/, "Card last 4 digits must contain exactly 4 digits."],
            default: "",
        },

        paidAmount: {
            type: Number,
            default: 0,
            min: 0,
        },
        payments: { type: [paymentRecordSchema], default: [] },
    },
    {
        timestamps: true,
    }
);



billSchema.index({ reservation: 1 }, { unique: true });

module.exports = mongoose.model("Bill", billSchema);