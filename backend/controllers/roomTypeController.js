const mongoose = require("mongoose");
const RoomType = require("../models/RoomType");

const normaliseImages = (value) => {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new Error("Room category images must be a list of URLs.");
  if (value.length > 20) throw new Error("A room category can have at most 20 images.");
  return value.map((entry) => {
    const url = String(entry).trim();
    if (!url) return "";
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error("Enter valid room category image URLs."); }
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Room category image URLs must use HTTP or HTTPS.");
    return url;
  }).filter(Boolean);
};

const normaliseAmenities = (value) => {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim()).filter(Boolean);
  } catch {}
  return value.split(",").map((item) => item.trim()).filter(Boolean);
};

const getRoomTypes = async (req, res) => {
  try {
    const types = await RoomType.find({ isActive: true }).sort({ name: 1 }).lean();
    return res.json({ success: true, count: types.length, roomTypes: types });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to load room categories." });
  }
};

const getAdminRoomTypes = async (req, res) => {
  try {
    const types = await RoomType.find().sort({ isActive: -1, name: 1 }).lean();
    return res.json({ success: true, count: types.length, roomTypes: types });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to load room categories." });
  }
};

const createRoomType = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const basePrice = Number(req.body.basePrice);
    const capacity = Number(req.body.capacity);
    if (!name || name.length > 80) {
      return res.status(400).json({ success: false, message: "Category name is required and must be 80 characters or fewer." });
    }
    if (!Number.isFinite(basePrice) || basePrice < 0) {
      return res.status(400).json({ success: false, message: "Enter a valid non-negative base price." });
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      return res.status(400).json({ success: false, message: "Capacity must be a whole number between 1 and 20." });
    }
    const roomType = await RoomType.create({
      name,
      description: typeof req.body.description === "string" ? req.body.description.trim().slice(0, 1200) : "",
      basePrice,
      capacity,
      amenities: normaliseAmenities(req.body.amenities).slice(0, 30),
      images: normaliseImages(req.body.images) || [],
      isActive: req.body.isActive === undefined ? true : (req.body.isActive === true || req.body.isActive === "true"),
    });
    return res.status(201).json({ success: true, message: "Room category created.", roomType });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "A room category with that name already exists." });
    return res.status(400).json({ success: false, message: error.message || "Could not create room category." });
  }
};

const updateRoomType = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid room category ID." });
    const payload = {};
    if (req.body.name !== undefined) {
      payload.name = String(req.body.name).trim();
      if (!payload.name || payload.name.length > 80) throw new Error("Category name is required and must be 80 characters or fewer.");
    }
    if (req.body.description !== undefined) payload.description = String(req.body.description).trim().slice(0, 1200);
    if (req.body.basePrice !== undefined) {
      payload.basePrice = Number(req.body.basePrice);
      if (!Number.isFinite(payload.basePrice) || payload.basePrice < 0) throw new Error("Enter a valid non-negative base price.");
    }
    if (req.body.capacity !== undefined) {
      payload.capacity = Number(req.body.capacity);
      if (!Number.isInteger(payload.capacity) || payload.capacity < 1 || payload.capacity > 20) throw new Error("Capacity must be a whole number between 1 and 20.");
    }
    if (req.body.amenities !== undefined) payload.amenities = normaliseAmenities(req.body.amenities).slice(0, 30);
    if (req.body.images !== undefined) payload.images = normaliseImages(req.body.images);
    if (req.body.isActive !== undefined) payload.isActive = req.body.isActive === true || req.body.isActive === "true";

    const roomType = await RoomType.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true, runValidators: true });
    if (!roomType) return res.status(404).json({ success: false, message: "Room category not found." });
    return res.json({ success: true, message: "Room category updated.", roomType });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "A room category with that name already exists." });
    return res.status(400).json({ success: false, message: error.message || "Could not update room category." });
  }
};



const archiveRoomType = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid room category ID." });
    const roomType = await RoomType.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
    if (!roomType) return res.status(404).json({ success: false, message: "Room category not found." });
    return res.json({ success: true, message: "Room category archived.", roomType });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message || "Could not archive room category." });
  }
};

module.exports = { getRoomTypes, getAdminRoomTypes, createRoomType, updateRoomType, archiveRoomType };
