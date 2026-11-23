const mongoose = require("mongoose");

const serviceRequestSchema = new mongoose.Schema(
    {
        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
        },

        room: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
        },

        service: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            required: true,
        },

        quantity: {
            type: Number,
            default: 1,
            min: 1,
        },

        requestDate: {
            type: Date,
            default: Date.now,
        },

        status: {
            type: String,
            enum: ["pending", "processing", "completed", "cancelled"],
            default: "pending",
        },

        notes: {
            type: String,
            default: "",
        },

        totalAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        startedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        startedAt: { type: Date, default: null },
        cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        cancelledAt: { type: Date, default: null },
        handledBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        completedAt: { type: Date, default: null },
    },
    {
        timestamps: true,
    }
);

serviceRequestSchema.index({ status: 1, createdAt: -1 });
serviceRequestSchema.index({ assignedTo: 1, status: 1 });
serviceRequestSchema.index({ guest: 1, createdAt: -1 });

module.exports = mongoose.model("ServiceRequest", serviceRequestSchema);