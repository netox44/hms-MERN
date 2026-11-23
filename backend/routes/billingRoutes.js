const express = require("express");

const {
    createBill,
    getBillByReservation,
    getBillingOverview,
    updatePayment,
    deleteBill
} = require("../controllers/billingController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    createBill
);

router.get(
    "/overview",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    getBillingOverview
);

router.get(
    "/reservation/:reservationId",
    protect,
    authorizeRoles("guest", "admin", "manager", "receptionist"),
    getBillByReservation
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    deleteBill
);

router.patch(
    "/:id/payment",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    updatePayment
);

module.exports = router;