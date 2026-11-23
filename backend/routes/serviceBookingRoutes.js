const express = require("express");

const {
    getEligibility,
    createServiceBooking,
    getMyServiceBookings,
    getServiceBookings,
    updateServiceBookingStatus,
    cancelMyServiceBooking,
} = require("../controllers/serviceBookingController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();


router.get("/eligibility", protect, authorizeRoles("guest"), getEligibility);
router.get("/mine", protect, authorizeRoles("guest"), getMyServiceBookings);
router.post("/", protect, authorizeRoles("guest"), createServiceBooking);
router.put("/:id/cancel", protect, authorizeRoles("guest"), cancelMyServiceBooking);


router.get("/", protect, authorizeRoles("admin", "manager", "receptionist"), getServiceBookings);
router.put(
    "/:id/status",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    updateServiceBookingStatus
);

module.exports = router;
