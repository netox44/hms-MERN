const express = require("express");

const {
    getRooms,
    getAdminRooms,
    getAvailableRooms,
    getRoomById,
    createRoom,
    updateRoom,
    deleteRoom,
} = require("../controllers/roomController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();



router.get("/", getRooms);
router.get("/available", getAvailableRooms);


router.get("/admin", protect, authorizeRoles("admin", "manager"), getAdminRooms);

router.get("/:id", getRoomById);



router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    upload.fields([{ name: "images", maxCount: 4 }, { name: "image", maxCount: 1 }]),
    require("../middleware/validateImage"),
    createRoom
);

router.put(
    "/:id",
    protect,
    authorizeRoles("admin", "manager"),
    upload.fields([{ name: "images", maxCount: 4 }, { name: "image", maxCount: 1 }]),
    require("../middleware/validateImage"),
    updateRoom
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin", "manager"),
    deleteRoom
);


module.exports = router;