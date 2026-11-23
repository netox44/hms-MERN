const express = require("express");

const {
    createReservation,
    modifyReservation,
    getMyReservations,
    getAllReservations,
    getReservationById,
    cancelReservation,
    getFrontDeskReservations,
    deleteReservation,
    deleteAllReservations
} = require("../controllers/reservationController");

const {
    protect
} = require("../middleware/authMiddleware");

const authorizeRoles =
    require("../middleware/roleMiddleware");

const router = express.Router();






router.post(
    "/",
    protect,
    authorizeRoles("guest"),
    createReservation
);






router.get(
    "/my",
    protect,
    authorizeRoles("guest"),
    getMyReservations
);






router.get(
    "/front-desk",
    protect,
    authorizeRoles(
        "admin",
        "manager",
        "receptionist"
    ),
    getFrontDeskReservations
);






router.get(
    "/all",
    protect,
    authorizeRoles(
        "admin",
        "manager",
        "receptionist"
    ),
    getAllReservations
);







router.delete(
    "/delete-all",
    protect,
    authorizeRoles("admin"),
    deleteAllReservations
);







router.delete(
    "/:id",
    protect,
    authorizeRoles(
        "admin",
        "manager",
        "receptionist"
    ),
    deleteReservation
);






router.get(
    "/:id",
    protect,
    authorizeRoles(
        "guest",
        "admin",
        "manager",
        "receptionist"
    ),
    getReservationById
);



router.patch(
    "/:id",
    protect,
    authorizeRoles("guest", "admin", "manager", "receptionist"),
    modifyReservation
);





router.patch(
    "/:id/cancel",
    protect,
    authorizeRoles("guest"),
    cancelReservation
);


module.exports = router;