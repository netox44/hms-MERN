const Notification = require("../models/Notification");






const createNotification = async (req, res) => {
    try {
        const {
            user,
            title,
            message,
            type,
            relatedId
        } = req.body;

        if (!user || !title || !message) {
            return res.status(400).json({
                success: false,
                message: "User, title and message are required."
            });
        }

        const notification = await Notification.create({
            user,
            title,
            message,
            type: type || "system",
            relatedId: relatedId || null
        });

        res.status(201).json({
            success: true,
            message: "Notification created successfully.",
            notification
        });

    } catch (error) {
        console.error("Create notification error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create notification.",
            error: error.message
        });
    }
};






const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({
            user: req.user._id
        })
            .sort({ createdAt: -1 })
            .limit(200)
            .lean();

        const unreadCount = await Notification.countDocuments({
            user: req.user._id,
            isRead: false
        });

        res.json({
            success: true,
            count: notifications.length,
            unreadCount,
            notifications
        });

    } catch (error) {
        console.error("Get notifications error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch notifications.",
            error: error.message
        });
    }
};






const markAsRead = async (req, res) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                user: req.user._id
            },
            {
                isRead: true
            },
            {
                new: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        res.json({
            success: true,
            message: "Notification marked as read.",
            notification
        });

    } catch (error) {
        console.error("Mark notification read error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update notification.",
            error: error.message
        });
    }
};






const markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            {
                user: req.user._id,
                isRead: false
            },
            {
                $set: {
                    isRead: true
                }
            }
        );

        res.json({
            success: true,
            message: "All notifications marked as read."
        });

    } catch (error) {
        console.error("Mark all notifications error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update notifications.",
            error: error.message
        });
    }
};






const deleteNotification = async (req, res) => {
    try {
        const notification = await Notification.findOneAndDelete({
            _id: req.params.id,
            user: req.user._id
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        res.json({
            success: true,
            message: "Notification deleted successfully."
        });

    } catch (error) {
        console.error("Delete notification error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete notification.",
            error: error.message
        });
    }
};


module.exports = {
    createNotification,
    getMyNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification
};