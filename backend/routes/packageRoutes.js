const express = require("express");
const {
  getPublicPackages,
  getAdminPackages,
  createPackage,
  updatePackage,
  archivePackage,
} = require("../controllers/packageController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();
const managementRoles = ["admin", "manager"];

router.get("/", getPublicPackages);
router.get("/admin", protect, authorizeRoles(...managementRoles), getAdminPackages);
router.post("/", protect, authorizeRoles(...managementRoles), createPackage);
router.put("/:id", protect, authorizeRoles(...managementRoles), updatePackage);
router.delete("/:id", protect, authorizeRoles(...managementRoles), archivePackage);

module.exports = router;
