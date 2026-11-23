const express = require("express");

const {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    resetUserPassword,
    deactivateUser,
    activateUser,
    deleteUser
} = require("../controllers/userController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/", protect, authorizeRoles("admin"), createUser);

router.get(
    "/",
    protect,
    authorizeRoles("admin", "manager"),
    getUsers
);

router.get(
    "/:id",
    protect,
    authorizeRoles("admin", "manager"),
    getUserById
);

router.put(
    "/:id",
    protect,
    authorizeRoles("admin"),
    updateUser
);

router.patch(
    "/:id/password",
    protect,
    authorizeRoles("admin"),
    resetUserPassword
);

router.patch(
    "/:id/deactivate",
    protect,
    authorizeRoles("admin"),
    deactivateUser
);

router.patch(
    "/:id/activate",
    protect,
    authorizeRoles("admin"),
    activateUser
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin"),
    deleteUser
);

module.exports = router;