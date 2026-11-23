const express = require("express");

const {
    createInvoice,
    getInvoiceById,
    getInvoicesByGuest,
    getMyInvoices,
    getInvoiceByBill,
    sendInvoiceEmail
} = require("../controllers/invoiceController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager", "receptionist"),
    createInvoice
);

router.get("/me", protect, authorizeRoles("guest"), getMyInvoices);
router.post("/:id/email", protect, authorizeRoles("admin", "manager", "receptionist"), sendInvoiceEmail);
router.get("/bill/:billId", protect, authorizeRoles("guest", "admin", "manager", "receptionist"), getInvoiceByBill);

router.get(
    "/guest/:guestId",
    protect,
    authorizeRoles("guest", "admin", "manager", "receptionist"),
    getInvoicesByGuest
);

router.get(
    "/:id",
    protect,
    authorizeRoles("guest", "admin", "manager", "receptionist"),
    getInvoiceById
);

module.exports = router;