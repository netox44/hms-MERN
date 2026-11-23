const express = require("express");
const {
  getOfferEligibility,
  createOfferBooking,
  getMyOfferBookings,
  getOfferBookings,
  updateOfferBookingStatus,
  updateOfferBookingPayment,
} = require("../controllers/offerBookingController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(protect);
router.get("/mine", authorizeRoles("guest"), getMyOfferBookings);
router.get("/eligibility/:offerId", authorizeRoles("guest"), getOfferEligibility);
router.post("/", authorizeRoles("guest"), createOfferBooking);
router.get("/", authorizeRoles("admin", "manager"), getOfferBookings);
router.put("/:id/status", authorizeRoles("admin", "manager"), updateOfferBookingStatus);
router.put("/:id/payment", authorizeRoles("admin", "manager"), updateOfferBookingPayment);

module.exports = router;
