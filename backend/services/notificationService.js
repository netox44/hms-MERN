const Notification = require("../models/Notification");

const createNotification = async ({
    user,
    title,
    message,
    type = "system"
}) => {
    try {
        if (!user || !title || !message) {
            throw new Error("User, title and message are required.");
        }

        const notification = await Notification.create({
            user,
            title,
            message,
            type,
            isRead: false
        });

        return notification;
    } catch (error) {
        console.error(
            "Notification service error:",
            error.message
        );

        throw error;
    }
};

const notifyUser = async (userId, title, message, type = "system") => {
    return createNotification({
        user: userId,
        title,
        message,
        type
    });
};

const markNotificationAsRead = async (
    notificationId,
    userId
) => {
    const notification =
        await Notification.findOneAndUpdate(
            {
                _id: notificationId,
                user: userId
            },
            {
                isRead: true,
                readAt: new Date()
            },
            {
                new: true
            }
        );

    if (!notification) {
        throw new Error("Notification not found.");
    }

    return notification;
};

const markAllNotificationsAsRead = async (userId) => {
    return Notification.updateMany(
        {
            user: userId,
            isRead: false
        },
        {
            isRead: true,
            readAt: new Date()
        }
    );
};

module.exports = {
    createNotification,
    notifyUser,
    markNotificationAsRead,
    markAllNotificationsAsRead
};