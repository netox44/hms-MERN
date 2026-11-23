const express = require("express");
const {
  getMedia,
  createMedia,
  deleteMedia,
} = require("../controllers/mediaController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();


router.get("/", getMedia);


router.post(
  "/",
  protect,
  authorizeRoles("admin"),
  upload.array("image", 10),
    require("../middleware/validateImage"),
  createMedia,
);
router.delete("/:id", protect, authorizeRoles("admin"), deleteMedia);

module.exports = router;
