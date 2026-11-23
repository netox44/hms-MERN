const mongoose = require("mongoose");

const checkInSchema = new mongoose.Schema(
    {
        reservation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Reservation",
            required: true,
            unique: true,
        },

        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
        },

        room: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            required: true,
        },

        checkInTime: {
            type: Date,
            default: Date.now,
        },

        identityVerified: {
            type: Boolean,
            default: false,
        },

        notes: {
            type: String,
            default: "",
        },

        checkedInBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("CheckIn", checkInSchema);