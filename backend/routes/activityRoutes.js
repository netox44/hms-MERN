const router = require("express").Router();
const { getActivity, getTeamActivity } = require("../controllers/activityController");
const { protect } = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

router.get("/", protect, authorizeRoles("admin"), getActivity);
router.get("/team", protect, authorizeRoles("admin", "manager", "receptionist", "housekeeping"), getTeamActivity);

module.exports = router;
