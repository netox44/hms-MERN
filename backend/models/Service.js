const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            default: "",
        },

        subtitle: {
            type: String,
            default: "",
            trim: true,
            maxlength: 160,
        },

        category: {
            type: String,
            enum: [
                "room-service",
                "laundry",
                "transportation",
                "wake-up-call",
                "dining",
                "wellness",
                "experience",
                "facility",
                "outdoor",
                "other",
            ],
            default: "other",
        },

        price: {
            type: Number,
            required: true,
            min: 0,
        },

        imageUrl: {
            type: String,
            default: "",
            trim: true,
        },
        hours: {
            type: String,
            default: "",
            trim: true,
            maxlength: 120,
        },
        location: {
            type: String,
            default: "",
            trim: true,
            maxlength: 120,
        },
        notes: {
            type: [String],
            default: [],
        },

        
        
        menuSections: {
            type: [
                {
                    title: { type: String, trim: true, maxlength: 80, default: "" },
                    items: {
                        type: [
                            {
                                name: { type: String, trim: true, maxlength: 120, default: "" },
                                description: { type: String, trim: true, maxlength: 240, default: "" },
                                price: { type: Number, min: 0, default: 0 },
                            },
                        ],
                        default: [],
                    },
                },
            ],
            default: [],
        },

        
        gallery: {
            type: [String],
            default: [],
        },
        displayOrder: {
            type: Number,
            default: 0,
            min: 0,
            max: 999,
        },
        isFeatured: {
            type: Boolean,
            default: false,
        },
        isAvailable: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Service", serviceSchema);