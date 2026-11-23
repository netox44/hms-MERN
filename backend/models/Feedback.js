
const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
    {
        guest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Guest",
            required: true,
        },

        reservation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Reservation",
        },

        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
        },

        comment: {
            type: String,
            default: "",
            trim: true,
        },

        category: {
            type: String,
            enum: [
                "room",
                "service",
                "staff",
                "cleanliness",
                "overall",
                "other",
            ],
            default: "overall",
        },

        
        reply: {
            type: String,
            default: "",
            trim: true,
        },

        
        repliedAt: {
            type: Date,
        },

        
        repliedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },

        isPublished: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Feedback", feedbackSchema);

