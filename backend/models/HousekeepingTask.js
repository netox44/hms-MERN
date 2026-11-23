const mongoose = require("mongoose");

const housekeepingTaskSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Room",
      required: true,
    },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignmentScope: {
      type: String,
      enum: ["individual", "all", "unassigned"],
      default: "individual",
    },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    startedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    startedAt: { type: Date, default: null },
    completedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    
    
    
    maintenanceRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MaintenanceRequest",
    },

    taskType: {
      type: String,
      enum: ["cleaning", "deep-cleaning", "inspection", "maintenance", "other"],
      default: "cleaning",
    },

    scheduledDate: {
      type: Date,
      required: true,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
    },

    status: {
      type: String,
      enum: ["pending", "in-progress", "completed"],
      default: "pending",
    },

    notes: {
      type: String,
      default: "",
    },

    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

housekeepingTaskSchema.index({ assignedTo: 1, status: 1, scheduledDate: 1 });
housekeepingTaskSchema.index({ status: 1, scheduledDate: 1 });
housekeepingTaskSchema.index({ scheduledDate: 1, createdAt: -1 });

module.exports = mongoose.model("HousekeepingTask", housekeepingTaskSchema);
