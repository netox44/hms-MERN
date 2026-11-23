const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  actorName: { type: String, trim: true, maxlength: 80, default: "System" },
  actorEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  actorRole: { type: String, enum: ["admin", "manager", "receptionist", "housekeeping", "guest", "system"], default: "system", index: true },
  action: { type: String, required: true, trim: true, maxlength: 80, index: true },
  entityType: { type: String, required: true, trim: true, maxlength: 48, index: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
  entityLabel: { type: String, trim: true, maxlength: 160, default: "" },
  entityStatus: { type: String, trim: true, maxlength: 40, default: "" },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  assignedToName: { type: String, trim: true, maxlength: 80, default: "" },
  assignedToEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  subjectUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  subjectName: { type: String, trim: true, maxlength: 80, default: "" },
  subjectEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  subjectRole: { type: String, enum: ["admin", "manager", "receptionist", "housekeeping", "guest", "system", ""], default: "" },
  method: { type: String, trim: true, maxlength: 10, default: "" },
  route: { type: String, trim: true, maxlength: 180, default: "" },
  statusCode: { type: Number, min: 100, max: 599, default: 200 },
  changedFields: { type: [String], default: [] },
  summary: { type: String, trim: true, maxlength: 240, default: "" },
}, { timestamps: true });

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actorRole: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, createdAt: -1 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
