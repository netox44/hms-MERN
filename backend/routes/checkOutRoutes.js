const express = require("express");

const {
    createCheckOut,
    getCheckOutByReservation
} = require("../controllers/checkOutController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    createCheckOut
);

router.get(
    "/reservation/:reservationId",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    getCheckOutByReservation
);

module.exports = router;