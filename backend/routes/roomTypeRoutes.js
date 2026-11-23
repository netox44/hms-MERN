const express = require("express");
const {
  getRoomTypes,
  getAdminRoomTypes,
  createRoomType,
  updateRoomType,
  archiveRoomType,
} = require("../controllers/roomTypeController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();
const managers = ["admin", "manager"];

router.get("/", getRoomTypes);
router.get("/admin", protect, authorizeRoles(...managers), getAdminRoomTypes);
router.post("/", protect, authorizeRoles(...managers), createRoomType);
router.put("/:id", protect, authorizeRoles(...managers), updateRoomType);
router.delete("/:id", protect, authorizeRoles(...managers), archiveRoomType);

module.exports = router;
