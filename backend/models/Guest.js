const mongoose = require("mongoose");

const guestSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },

        dateOfBirth: {
            type: Date,
        },

        address: {
            type: String,
            default: "",
        },

        nationality: {
            type: String,
            default: "",
        },

        preferences: {
            roomType: {
                type: String,
                default: "",
            },
            floorPreference: {
                type: String,
                default: "",
            },
            specialRequests: {
                type: String,
                default: "",
            },
        },

        identificationType: {
            type: String,
            enum: ["CNIC", "Passport", "Driving License", ""],
            default: "",
        },

        identificationNumber: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Guest", guestSchema);