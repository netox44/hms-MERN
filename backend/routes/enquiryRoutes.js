const express = require("express");
const {
  createEnquiry,
  getEnquiries,
  updateEnquiry,
  deleteEnquiry,
  restoreEnquiry,
} = require("../controllers/enquiryController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();


router.post("/", protect, authorizeRoles("guest"), createEnquiry);


router.get(
  "/",
  protect,
  authorizeRoles("admin", "manager", "receptionist"),
  getEnquiries,
);
router.patch(
  "/:id",
  protect,
  authorizeRoles("admin", "manager", "receptionist"),
  updateEnquiry,
);
router.delete("/:id", protect, authorizeRoles("admin", "manager"), deleteEnquiry);
router.patch("/:id/restore", protect, authorizeRoles("admin", "manager"), restoreEnquiry);

module.exports = router;
