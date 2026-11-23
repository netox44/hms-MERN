const Notification = require("../models/Notification");

const createNotification = async ({
    user,
    title,
    message,
    type = "system",
    relatedId = null
}) => {
    try {
        return await Notification.create({
            user,
            title,
            message,
            type,
            relatedId
        });
    } catch (error) {
        console.error(
            "Notification creation failed:",
            error.message
        );

        return null;
    }
};

module.exports = createNotification;