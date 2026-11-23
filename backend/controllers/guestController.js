const Guest = require("../models/Guest");

const createGuestProfile = async (req, res) => {
    try {
        const existingGuest = await Guest.findOne({ user: req.user._id });

        if (existingGuest) {
            return res.status(400).json({
                success: false,
                message: "Guest profile already exists."
            });
        }

        const guest = await Guest.create({
            user: req.user._id,
            ...req.body
        });

        res.status(201).json({
            success: true,
            message: "Guest profile created successfully.",
            guest
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to create guest profile.",
            error: error.message
        });
    }
};

const getMyGuestProfile = async (req, res) => {
    try {
        const guest = await Guest.findOne({
            user: req.user._id
        }).populate("user", "-password");

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest profile not found."
            });
        }

        res.json({
            success: true,
            guest
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to get guest profile.",
            error: error.message
        });
    }
};

const updateMyGuestProfile = async (req, res) => {
    try {
        const guest = await Guest.findOneAndUpdate(
            { user: req.user._id },
            { $set: req.body },
            { new: true, runValidators: true }
        );

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest profile not found."
            });
        }

        res.json({
            success: true,
            message: "Guest profile updated successfully.",
            guest
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update guest profile.",
            error: error.message
        });
    }
};

module.exports = {
    createGuestProfile,
    getMyGuestProfile,
    updateMyGuestProfile
};