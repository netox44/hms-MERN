const express = require("express");

const {
    createTask,
    getTasks,
    updateTask,
    deleteTask
} = require("../controllers/housekeepingController");

const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.get(
    "/",
    protect,
    authorizeRoles("admin", "manager", "housekeeping"),
    getTasks
);

router.post(
    "/",
    protect,
    authorizeRoles("admin", "manager"),
    createTask
);

router.put(
    "/:id",
    protect,
    authorizeRoles("admin", "manager", "housekeeping"),
    updateTask
);

router.delete(
    "/:id",
    protect,
    authorizeRoles("admin", "manager"),
    deleteTask
);

module.exports = router;