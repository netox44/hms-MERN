const mongoose = require("mongoose");

const mediaSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    alt: { type: String, trim: true, maxlength: 180, default: "" },
    category: {
      type: String,
      enum: ["hotel", "rooms", "dining", "gardens", "wellness", "experiences", "gallery"],
      default: "gallery",
      index: true,
    },
    imageUrl: { type: String, required: true, trim: true },
    publicId: { type: String, default: "", trim: true },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

mediaSchema.index({ category: 1, order: 1, createdAt: -1 });

module.exports = mongoose.model("Media", mediaSchema);
