const mongoose = require("mongoose");

const maintenanceRequestSchema = new mongoose.Schema(
    {
        room: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            required: true,
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        title: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            required: true,
        },

        priority: {
            type: String,
            enum: ["low", "medium", "high", "urgent"],
            default: "medium",
        },

        status: {
            type: String,
            enum: ["reported", "assigned", "in-progress", "resolved", "cancelled"],
            default: "reported",
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

        resolutionNotes: {
            type: String,
            default: "",
        },

        resolvedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
    }
);

maintenanceRequestSchema.index({ status: 1, createdAt: -1 });
maintenanceRequestSchema.index({ assignedTo: 1, status: 1 });

module.exports = mongoose.model("MaintenanceRequest", maintenanceRequestSchema);