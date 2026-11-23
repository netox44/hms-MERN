const express = require("express");
const {
  createContactMessage,
  getContactMessages,
  getMyContactMessages,
  markContactMessageRead,
  deleteContactMessage,
  replyToContactMessage,
} = require("../controllers/contactController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();


router.post("/", protect, authorizeRoles("guest"), createContactMessage);
router.get("/my", protect, authorizeRoles("guest"), getMyContactMessages);
router.get("/", protect, authorizeRoles("admin"), getContactMessages);
router.patch(
  "/:id/read",
  protect,
  authorizeRoles("admin"),
  markContactMessageRead,
);
router.post(
  "/:id/reply",
  protect,
  authorizeRoles("admin"),
  replyToContactMessage,
);
router.delete("/:id", protect, authorizeRoles("admin"), deleteContactMessage);

module.exports = router;
