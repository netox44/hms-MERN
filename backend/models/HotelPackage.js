const mongoose = require("mongoose");

const hotelPackageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    summary: { type: String, default: "", trim: true, maxlength: 240 },
    description: { type: String, default: "", trim: true, maxlength: 3000 },
    price: { type: Number, required: true, min: 0 },
    priceBasis: { type: String, enum: ["per-stay", "per-person", "per-night"], default: "per-stay" },
    discountPercent: { type: Number, min: 0, max: 100, default: 0 },
    validFrom: { type: Date, default: null },
    validTo: { type: Date, default: null },
    inclusions: { type: [String], default: [] },
    terms: { type: [String], default: [] },
    imageUrl: { type: String, default: "", trim: true },
    isFeatured: { type: Boolean, default: false },
    audienceAccess: { type: String, enum: ["all", "room-guests"], default: "all", index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("HotelPackage", hotelPackageSchema);
