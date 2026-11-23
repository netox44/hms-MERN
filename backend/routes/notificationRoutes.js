const express = require("express");

const {
    createNotification,
    getMyNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification
} = require("../controllers/notificationController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get(
    "/my",
    protect,
    getMyNotifications
);

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager"),
    createNotification
);

router.patch(
    "/:id/read",
    protect,
    markAsRead
);

router.patch(
    "/read-all",
    protect,
    markAllAsRead
);

router.delete(
    "/:id",
    protect,
    deleteNotification
);

module.exports = router;