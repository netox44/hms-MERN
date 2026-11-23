const express = require("express");

const {
    createService,
    getServices,
    getAdminServices,
    updateService,
    deleteService,
    createServiceRequest,
    getServiceRequests,
    updateServiceRequest
} = require("../controllers/serviceController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();


router.get("/", getServices);
router.get("/admin", protect, authorizeRoles("admin"), getAdminServices);

router.post(
    "/",
    protect,
    authorizeRoles("admin"),
    createService
);

router.put(
    "/:id",
    protect,
    authorizeRoles("admin"),
    updateService
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin"),
    deleteService
);


router.post(
    "/requests",
    protect,
    authorizeRoles("guest"),
    createServiceRequest
);

router.get(
    "/requests",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    getServiceRequests
);

router.put(
    "/requests/:id",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    updateServiceRequest
);

module.exports = router;