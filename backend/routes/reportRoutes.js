const express = require("express");

const {
  getDashboardReport,
  getRevenueReport,
  getOccupancyReport,
  getDemandForecast,
} = require("../controllers/reportController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();
const managementRoles = authorizeRoles("admin", "manager");

router.get("/dashboard", protect, managementRoles, getDashboardReport);
router.get("/revenue", protect, managementRoles, getRevenueReport);
router.get("/occupancy", protect, managementRoles, getOccupancyReport);
router.get("/demand-forecast", protect, managementRoles, getDemandForecast);

module.exports = router;
