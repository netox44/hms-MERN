
const Feedback = require("../models/Feedback");
const Guest = require("../models/Guest");
const createNotification = require("../utils/createNotification");







const createFeedback = async (req, res) => {
    try {
        const {
            reservation,
            rating,
            comment,
            category,
        } = req.body;

        if (!rating) {
            return res.status(400).json({
                success: false,
                message: "Rating is required.",
            });
        }

        const guest = await Guest.findOne({
            user: req.user._id,
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest profile not found.",
            });
        }

        const feedback = await Feedback.create({
            guest: guest._id,
            reservation: reservation || undefined,
            rating,
            comment: comment || "",
            category: category || "overall",
        });

        const populatedFeedback =
            await Feedback.findById(feedback._id)
                .populate({
                    path: "guest",
                    populate: {
                        path: "user",
                        select: "name email",
                    },
                })
                .populate("reservation")
                .populate("repliedBy", "name email");

        res.status(201).json({
            success: true,
            message: "Feedback submitted successfully.",
            feedback: populatedFeedback,
        });

    } catch (error) {
        console.error(
            "Create feedback error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Failed to submit feedback.",
            error: error.message,
        });
    }
};







const getMyFeedback = async (req, res) => {
    try {
        const guest = await Guest.findOne({
            user: req.user._id,
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest profile not found.",
            });
        }

        const feedback = await Feedback.find({
            guest: guest._id,
        })
            .populate("reservation")
            .populate("repliedBy", "name email")
            .sort({
                createdAt: -1,
            });

        res.json({
            success: true,
            count: feedback.length,
            feedback,
        });

    } catch (error) {
        console.error(
            "Get my feedback error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Failed to fetch feedback.",
            error: error.message,
        });
    }
};







const getAllFeedback = async (req, res) => {
    try {
        const feedback = await Feedback.find()
            .populate({
                path: "guest",
                populate: {
                    path: "user",
                    select: "name email",
                },
            })
            .populate("reservation")
            .populate("repliedBy", "name email")
            .sort({
                createdAt: -1,
            });

        res.json({
            success: true,
            count: feedback.length,
            feedback,
        });

    } catch (error) {
        console.error(
            "Get all feedback error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Failed to fetch feedback.",
            error: error.message,
        });
    }
};







const replyToFeedback = async (req, res) => {
    try {
        const { reply } = req.body;

        if (!reply || !reply.trim()) {
            return res.status(400).json({
                success: false,
                message: "Reply is required.",
            });
        }

        const feedback =
            await Feedback.findById(
                req.params.id
            );

        if (!feedback) {
            return res.status(404).json({
                success: false,
                message: "Feedback not found.",
            });
        }

        feedback.reply = reply.trim();

        feedback.repliedAt = new Date();

        feedback.repliedBy = req.user._id;

        await feedback.save();

        const populatedFeedback =
            await Feedback.findById(feedback._id)
                .populate({
                    path: "guest",
                    populate: {
                        path: "user",
                        select: "name email",
                    },
                })
                .populate("reservation")
                .populate("repliedBy", "name email");

        
        
        const guestUserId = populatedFeedback.guest?.user?._id || populatedFeedback.guest?.user;
        if (guestUserId) {
            await createNotification({
                user: guestUserId,
                title: "The Grandelle replied to your feedback",
                message: `Reply from our team: ${feedback.reply}`,
                type: "system",
                relatedId: feedback._id,
            });
        }

        res.json({
            success: true,
            message: "Reply sent successfully.",
            feedback: populatedFeedback,
        });

    } catch (error) {
        console.error(
            "Reply feedback error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Failed to send reply.",
            error: error.message,
        });
    }
};







const deleteFeedback = async (req, res) => {
    try {
        const feedback =
            await Feedback.findByIdAndDelete(
                req.params.id
            );

        if (!feedback) {
            return res.status(404).json({
                success: false,
                message: "Feedback not found.",
            });
        }

        res.json({
            success: true,
            message: "Feedback deleted successfully.",
        });

    } catch (error) {
        console.error(
            "Delete feedback error:",
            error
        );

        res.status(500).json({
            success: false,
            message: "Failed to delete feedback.",
            error: error.message,
        });
    }
};


module.exports = {
    createFeedback,
    getMyFeedback,
    getAllFeedback,
    replyToFeedback,
    deleteFeedback,
};

