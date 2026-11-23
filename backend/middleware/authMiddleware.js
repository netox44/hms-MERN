const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { activityAudit } = require("../utils/writeActivityLog");

const protect = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required. Please log in."
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });

        const user = await User.findById(decoded.userId)
            .select("name email role phone isActive")
            .lean();

        if (!user || !user.isActive) {
            return res.status(401).json({
                success: false,
                message: "User not found or account is inactive."
            });
        }

        req.user = user;
        activityAudit(req, res, next);
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
};

module.exports = { protect };