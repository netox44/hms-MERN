const mongoose = require("mongoose");
const HotelPackage = require("../models/HotelPackage");

const toSlug = (value) => String(value || "")
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "")
  .slice(0, 110);

const toList = (value) => {
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter(Boolean).slice(0, 20);
  if (typeof value !== "string") return [];
  return value.split(/[,\n]/).map((entry) => entry.trim()).filter(Boolean).slice(0, 20);
};

const parseDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
};

const localDate = (value) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
}).format(new Date(value));

const buildPayload = (body, current = {}) => {
  const name = body.name === undefined ? current.name : String(body.name).trim();
  const price = body.price === undefined ? current.price : Number(body.price);
  const discountPercent = body.discountPercent === undefined
    ? current.discountPercent ?? 0
    : Number(body.discountPercent);
  const validFrom = body.validFrom === undefined ? current.validFrom ?? null : parseDate(body.validFrom);
  const validTo = body.validTo === undefined ? current.validTo ?? null : parseDate(body.validTo);

  if (!name || name.length > 100) throw new Error("Package name is required and must be 100 characters or fewer.");
  if (!Number.isFinite(price) || price < 0) throw new Error("Enter a valid non-negative package price.");
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) throw new Error("Discount must be between 0 and 100 percent.");
  if (validFrom === undefined || validTo === undefined) throw new Error("Enter valid offer dates.");
  if (validFrom && validTo && validTo < validFrom) throw new Error("Offer end date must be on or after its start date.");

  const priceBasis = body.priceBasis ?? current.priceBasis ?? "per-stay";
  if (!["per-stay", "per-person", "per-night"].includes(priceBasis)) throw new Error("Choose a valid package price basis.");

  const payload = {
    name,
    slug: body.slug === undefined ? toSlug(name) : toSlug(body.slug),
    price,
    priceBasis,
    discountPercent,
    validFrom,
    validTo,
  };
  for (const field of ["summary", "description", "imageUrl"]) {
    if (body[field] !== undefined) payload[field] = String(body[field] || "").trim();
  }
  if (payload.summary?.length > 240) throw new Error("Package summary must be 240 characters or fewer.");
  if (payload.description?.length > 3000) throw new Error("Package description must be 3,000 characters or fewer.");
  if (payload.imageUrl) {
    let image;
    try { image = new URL(payload.imageUrl); } catch { throw new Error("Enter a valid image URL."); }
    if (!["http:", "https:"].includes(image.protocol)) throw new Error("Package image URLs must use HTTP or HTTPS.");
  }
  if (body.inclusions !== undefined) payload.inclusions = toList(body.inclusions);
  if (body.terms !== undefined) payload.terms = toList(body.terms);
  if (body.audienceAccess !== undefined) {
    const access = String(body.audienceAccess).trim();
    if (!["all", "room-guests"].includes(access)) throw new Error("Choose who may reserve this offer.");
    payload.audienceAccess = access;
  }
  for (const field of ["isFeatured", "isActive"]) {
    if (body[field] !== undefined) payload[field] = body[field] === true || body[field] === "true";
  }
  return payload;
};

const getPublicPackages = async (req, res) => {
  try {
    const today = localDate(new Date());
    const publishedPackages = await HotelPackage.find({ isActive: true })
      .sort({ isFeatured: -1, createdAt: -1 })
      .lean();
    const packages = publishedPackages.filter((item) =>
      (!item.validFrom || localDate(item.validFrom) <= today) &&
      (!item.validTo || localDate(item.validTo) >= today),
    );
    return res.json({ success: true, count: packages.length, packages });
  } catch (error) {
    console.error("Get public packages error:", error);
    return res.status(500).json({ success: false, message: "Failed to load hotel offers." });
  }
};

const getAdminPackages = async (req, res) => {
  try {
    const packages = await HotelPackage.find().sort({ isActive: -1, isFeatured: -1, updatedAt: -1 }).lean();
    return res.json({ success: true, count: packages.length, packages });
  } catch (error) {
    console.error("Get admin packages error:", error);
    return res.status(500).json({ success: false, message: "Failed to load packages." });
  }
};

const createPackage = async (req, res) => {
  try {
    const payload = buildPayload(req.body);
    const item = await HotelPackage.create(payload);
    return res.status(201).json({ success: true, message: "Hotel package created.", package: item });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "A package with that name already exists." });
    return res.status(400).json({ success: false, message: error.message || "Could not create package." });
  }
};

const updatePackage = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid package ID." });
    const item = await HotelPackage.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: "Package not found." });
    const payload = buildPayload(req.body, item.toObject());
    Object.assign(item, payload);
    await item.save();
    return res.json({ success: true, message: "Hotel package updated.", package: item });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "A package with that name already exists." });
    return res.status(400).json({ success: false, message: error.message || "Could not update package." });
  }
};

const archivePackage = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid package ID." });
    const item = await HotelPackage.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
    if (!item) return res.status(404).json({ success: false, message: "Package not found." });
    return res.json({ success: true, message: "Hotel package archived.", package: item });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Could not archive package." });
  }
};

module.exports = { getPublicPackages, getAdminPackages, createPackage, updatePackage, archivePackage };
