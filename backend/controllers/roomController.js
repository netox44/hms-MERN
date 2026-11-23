const mongoose = require("mongoose");
const Room = require("../models/Room");
const RoomType = require("../models/RoomType");
const Reservation = require("../models/Reservation");
const cloudinary = require("../config/cloudinary");


const uploadToCloudinary = (fileBuffer) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "the-grandelle/rooms",
                resource_type: "image",
            },
            (error, result) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(result);
                }
            }
        );

        stream.end(fileBuffer);
    });
};


const getUploadedRoomFiles = (req) => {
    if (req.files && !Array.isArray(req.files)) {
        return [...(req.files.images || []), ...(req.files.image || [])];
    }
    if (Array.isArray(req.files)) return req.files;
    return req.file ? [req.file] : [];
};

const parseExistingRoomImages = (value) => {
    if (value === undefined) return undefined;
    let images;
    try {
        images = typeof value === "string" ? JSON.parse(value) : value;
    } catch {
        const error = new Error("Room images could not be read. Please select the images again.");
        error.statusCode = 400;
        throw error;
    }
    if (!Array.isArray(images) || images.length > 4) {
        const error = new Error("A room can have up to four images.");
        error.statusCode = 400;
        throw error;
    }
    return images.map((item) => {
        const url = String(item || "").trim();
        let parsed;
        try { parsed = new URL(url); } catch {
            const error = new Error("An existing room image has an invalid address.");
            error.statusCode = 400;
            throw error;
        }
        if (parsed.protocol !== "https:") {
            const error = new Error("Room images must use secure HTTPS addresses.");
            error.statusCode = 400;
            throw error;
        }
        return url;
    });
};

const collectRoomImages = async (req, { creating = false } = {}) => {
    const uploadedFiles = getUploadedRoomFiles(req);
    const existingImages = parseExistingRoomImages(req.body?.existingImages);
    const uploadedUrls = await Promise.all(uploadedFiles.map(async (file) => {
        const result = await uploadToCloudinary(file.buffer);
        return result.secure_url;
    }));
    const images = [
        ...(existingImages ?? (creating ? [] : [])),
        ...uploadedUrls,
    ];
    if (images.length > 4) {
        const error = new Error("A room can have up to four images.");
        error.statusCode = 400;
        throw error;
    }
    return { images, shouldUpdate: existingImages !== undefined || uploadedFiles.length > 0 };
};



const normalizeRoomType = async (roomData) => {
    if (roomData.roomType === undefined || roomData.roomType === null || roomData.roomType === "") {
        return roomData;
    }

    if (mongoose.isValidObjectId(roomData.roomType)) {
        const activeType = await RoomType.exists({ _id: roomData.roomType, isActive: true });
        if (!activeType) {
            const error = new Error("Select an active room category.");
            error.statusCode = 400;
            throw error;
        }
        return roomData;
    }

    const roomTypeName = String(roomData.roomType).trim();
    const roomType = await RoomType.findOne({
        name: { $regex: `^${roomTypeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
        isActive: true,
    });

    if (!roomType) {
        const error = new Error(`Room type "${roomTypeName}" was not found. Please select a valid room type.`);
        error.statusCode = 400;
        throw error;
    }

    return { ...roomData, roomType: roomType._id };
};



const getRooms = async (req, res) => {
    try {
        const rooms = await Room.find({ isActive: true })
            .populate({ path: "roomType", match: { isActive: true } })
            .sort({ roomNumber: 1 });
        const publicRooms = rooms.filter((room) => Boolean(room.roomType));
        return res.json({ success: true, count: publicRooms.length, rooms: publicRooms });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch rooms." });
    }
};


const getAdminRooms = async (req, res) => {
    try {
        const rooms = await Room.find()
            .populate("roomType")
            .sort({ isActive: -1, roomNumber: 1 });
        return res.json({ success: true, count: rooms.length, rooms });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch room inventory." });
    }
};



const getAvailableRooms = async (req, res) => {
    try {
        const { checkInDate, checkOutDate, adults, roomType } = req.query;
        let roomFilter = { isActive: true };
        let checkIn;
        let checkOut;

        if (checkInDate || checkOutDate) {
            if (!checkInDate || !checkOutDate) {
                return res.status(400).json({ success: false, message: "Both arrival and departure dates are required." });
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(checkInDate) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOutDate)) {
                return res.status(400).json({ success: false, message: "Dates must use YYYY-MM-DD format." });
            }
            checkIn = new Date(`${checkInDate}T00:00:00.000Z`);
            checkOut = new Date(`${checkOutDate}T00:00:00.000Z`);
            const today = new Date();
            today.setUTCHours(0, 0, 0, 0);
            if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime()) || checkIn < today || checkOut <= checkIn) {
                return res.status(400).json({ success: false, message: "Choose valid future dates. Departure must be after arrival." });
            }
            
            roomFilter.status = "available";
        } else {
            roomFilter.status = "available";
        }

        if (roomType) {
            if (!mongoose.isValidObjectId(roomType)) {
                return res.status(400).json({ success: false, message: "Invalid room category." });
            }
            const activeType = await RoomType.exists({ _id: roomType, isActive: true });
            if (!activeType) return res.status(400).json({ success: false, message: "This room category is not bookable." });
            roomFilter.roomType = roomType;
        }
        const rooms = await Room.find(roomFilter).populate({ path: "roomType", match: { isActive: true } }).sort({ pricePerNight: 1, roomNumber: 1 });
        const guestCount = adults === undefined ? null : Number(adults);
        if (guestCount !== null && (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 20)) {
            return res.status(400).json({ success: false, message: "Guest count must be between 1 and 20." });
        }

        let available = rooms.filter((room) => Boolean(room.roomType));
        if (guestCount !== null) {
            available = available.filter((room) => Number(room.roomType.capacity || 0) >= guestCount);
        }

        if (checkIn && checkOut && available.length) {
            const conflicts = await Reservation.find({
                room: { $in: available.map((room) => room._id) },
                status: { $in: ["pending", "confirmed", "checked-in"] },
                checkInDate: { $lt: checkOut },
                checkOutDate: { $gt: checkIn },
            }).select("room").lean();
            const blocked = new Set(conflicts.map((reservation) => String(reservation.room)));
            available = available.filter((room) => !blocked.has(String(room._id)));
        }

        return res.json({ success: true, count: available.length, rooms: available, query: { checkInDate: checkInDate || null, checkOutDate: checkOutDate || null, adults: guestCount, roomType: roomType || null } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to check room availability." });
    }
};


const getRoomById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid room ID." });
        }
        const room = await Room.findOne({ _id: req.params.id, isActive: true })
            .populate("roomType");

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Room not found.",
            });
        }

        res.json({
            success: true,
            room,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch room.",
            error: error.message,
        });
    }
};


const normaliseRoomPayload = (payload) => {
    const data = { ...payload };
    if (typeof data.amenities === "string") {
        try {
            const parsed = JSON.parse(data.amenities);
            data.amenities = Array.isArray(parsed) ? parsed : [];
        } catch {
            data.amenities = data.amenities.split(",").map((item) => item.trim()).filter(Boolean);
        }
    }
    if (data.floor !== undefined) data.floor = Number(data.floor);
    if (data.pricePerNight !== undefined) data.pricePerNight = Number(data.pricePerNight);
    if (data.isActive !== undefined) data.isActive = data.isActive === true || data.isActive === "true";
    return data;
};


const createRoom = async (req, res) => {
    try {
        let roomData = await normalizeRoomType(normaliseRoomPayload(req.body));
        delete roomData.existingImages;
        const roomImages = await collectRoomImages(req, { creating: true });
        if (roomImages.shouldUpdate) roomData.images = roomImages.images;

        const room = await Room.create(roomData);

        const populatedRoom = await room.populate("roomType");

        res.status(201).json({
            success: true,
            message: "Room created successfully.",
            room: populatedRoom,
        });
    } catch (error) {
        res.status(error.statusCode || 500).json({
            success: false,
            message: "Failed to create room.",
            error: error.message,
        });
    }
};



const updateRoom = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid room ID." });
        }
        const updateData = await normalizeRoomType(normaliseRoomPayload(req.body));
        delete updateData.existingImages;
        const roomImages = await collectRoomImages(req);
        if (roomImages.shouldUpdate) updateData.images = roomImages.images;

        const room = await Room.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            {
                new: true,
                runValidators: true,
            }
        ).populate("roomType");

        if (!room) {
            return res.status(404).json({
                success: false,
                message: "Room not found.",
            });
        }

        res.json({
            success: true,
            message: "Room updated successfully.",
            room,
        });
    } catch (error) {
        res.status(error.statusCode || 500).json({
            success: false,
            message: "Failed to update room.",
            error: error.message,
        });
    }
};



const deleteRoom = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid room ID." });
        }
        const activeReservation = await Reservation.exists({
            room: req.params.id,
            status: { $in: ["pending", "confirmed", "checked-in"] },
            checkOutDate: { $gt: new Date() },
        });
        if (activeReservation) {
            return res.status(409).json({ success: false, message: "This room has an active or future reservation and cannot be archived yet." });
        }
        const room = await Room.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
        if (!room) return res.status(404).json({ success: false, message: "Room not found." });
        return res.json({ success: true, message: "Room archived. Historical reservations have been preserved.", room });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to archive room." });
    }
};

module.exports = {
    getRooms,
    getAdminRooms,
    getAvailableRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deleteRoom,
};