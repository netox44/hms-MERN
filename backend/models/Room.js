const mongoose = require("mongoose");

const roomSchema = new mongoose.Schema(
    {
        bookingRevision: { type: Number, default: 0, select: false },
        roomNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },

        roomType: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "RoomType",
            required: true,
        },

        floor: {
            type: Number,
            required: true,
        },

        pricePerNight: {
            type: Number,
            required: true,
            min: 0,
        },

        status: {
            type: String,
            enum: [
                "available",
                "occupied",
                "cleaning",
                "maintenance",
                "reserved",
            ],
            default: "available",
        },

        description: {
            type: String,
            default: "",
        },

        amenities: {
            type: [String],
            default: [],
        },

        images: {
            type: [{ type: String, trim: true }],
            default: [],
            validate: {
                validator: (images) => Array.isArray(images) && images.length <= 4,
                message: "A room can have up to four images.",
            },
        },

        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

roomSchema.index({ status: 1, isActive: 1 });
roomSchema.index({ roomType: 1, floor: 1 });

module.exports = mongoose.model("Room", roomSchema);