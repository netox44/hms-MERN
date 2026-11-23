const jwt = require("jsonwebtoken");
const User = require("../models/User");


const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return next();

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    const user = await User.findById(decoded.userId).select("-password");

    if (user && user.isActive) req.user = user;
    return next();
  } catch (error) {
    return next();
  }
};

module.exports = { optionalAuth };
