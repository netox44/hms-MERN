const express = require("express");
const {
    register,
    login,
    getMe,
    googleConfig,
    googleSignIn,
    forgotPassword,
    resetPassword,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.get("/google/config", googleConfig);
router.post("/google", googleSignIn);
router.get("/me", protect, getMe);

module.exports = router;
