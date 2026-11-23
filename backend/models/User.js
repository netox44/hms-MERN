const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            minlength: 3,
            maxlength: 254,
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            maxlength: 128,
            select: false,
        },

        role: {
            type: String,
            enum: ["admin", "manager", "receptionist", "housekeeping", "guest"],
            default: "guest",
        },

        phone: {
            type: String,
            default: "",
            maxlength: 20,
        },

        privacyConsentAt: {
            type: Date,
            default: null,
        },

        privacyPolicyVersion: {
            type: String,
            trim: true,
            maxlength: 24,
            default: "",
        },

        isActive: {
            type: Boolean,
            default: true,
        },

        archivedAt: { type: Date, default: null },
        archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        passwordUpdatedAt: { type: Date, default: Date.now },

        
        resetPasswordCode: { type: String, default: "", select: false },
        resetPasswordExpiresAt: { type: Date, default: null, select: false },
        resetPasswordRequestedAt: { type: Date, default: null, select: false },
    },
    {
        timestamps: true,
    }
);


userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});


userSchema.methods.comparePassword = async function (enteredPassword) {
    if (typeof enteredPassword !== "string" || typeof this.password !== "string") {
        return false;
    }
    return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);