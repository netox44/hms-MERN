const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
    {
        invoiceNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },

        bill: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Bill",
            required: true,
        },

        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
        },

        issueDate: {
            type: Date,
            default: Date.now,
        },

        dueDate: {
            type: Date,
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },

        status: {
            type: String,
            enum: ["draft", "issued", "paid", "cancelled"],
            default: "issued",
        },

        pdfUrl: {
            type: String,
            default: "",
        },

        emailSentAt: {
            type: Date,
            default: null,
        },

        emailSentTo: {
            type: String,
            trim: true,
            maxlength: 254,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);


invoiceSchema.index({ bill: 1 }, { unique: true });

module.exports = mongoose.model("Invoice", invoiceSchema);