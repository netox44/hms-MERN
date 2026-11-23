const express = require("express");

const {
    createRequest,
    getRequests,
    updateRequest
} = require("../controllers/maintenanceController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist", "housekeeping", "guest"),
    getRequests
);

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist", "housekeeping", "guest"),
    createRequest
);

router.put(
    "/:id",
    protect,
    authorizeRoles("admin", "manager"),
    updateRequest
);


module.exports = router;
