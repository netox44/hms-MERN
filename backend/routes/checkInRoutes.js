const express = require("express");

const {
    createCheckIn,
    getCheckInByReservation
} = require("../controllers/checkInController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    createCheckIn
);

router.get(
    "/reservation/:reservationId",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    getCheckInByReservation
);

module.exports = router;