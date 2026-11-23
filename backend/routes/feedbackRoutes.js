
const express = require("express");

const {
    createFeedback,
    getMyFeedback,
    getAllFeedback,
    replyToFeedback,
    deleteFeedback,
} = require("../controllers/feedbackController");

const {
    protect,
} = require("../middleware/authMiddleware");

const authorizeRoles = require(
    "../middleware/roleMiddleware"
);

const router = express.Router();






router.post(
    "/",
    protect,
    authorizeRoles("guest"),
    createFeedback
);

router.get(
    "/my",
    protect,
    authorizeRoles("guest"),
    getMyFeedback
);






router.get(
    "/",
    protect,
    authorizeRoles(
        "admin",
        "manager"
    ),
    getAllFeedback
);






router.put(
    "/:id/reply",
    protect,
    authorizeRoles(
        "admin",
        "manager"
    ),
    replyToFeedback
);






router.delete(
    "/:id",
    protect,
    authorizeRoles(
        "admin",
        "manager"
    ),
    deleteFeedback
);


module.exports = router;

