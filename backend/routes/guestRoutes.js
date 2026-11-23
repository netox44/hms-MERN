const express = require("express");

const {
    createGuestProfile,
    getMyGuestProfile,
    updateMyGuestProfile
} = require("../controllers/guestController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/", protect, authorizeRoles("guest"), createGuestProfile);

router.get("/me", protect, authorizeRoles("guest"), getMyGuestProfile);

router.put("/me", protect, authorizeRoles("guest"), updateMyGuestProfile);

module.exports = router;