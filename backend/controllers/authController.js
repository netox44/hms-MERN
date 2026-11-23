const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Guest = require("../models/Guest");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { sendEmail } = require("../services/emailService");
const { normalizeEmail, emailLookup } = require("../utils/emailNormalization");
const { writeActivityLog } = require("../utils/writeActivityLog");
const {
  googleClientId,
  isGoogleConfigured,
  verifyGoogleIdToken,
} = require("../utils/googleAuth");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}][\p{L}\p{M} .'-]{1,49}$/u;
const PHONE_PATTERN = /^[0-9+()\-\s]{6,20}$/;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]));

const publicUser = (user) => ({
  _id: String(user._id),
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone || "",
});

const invalidCredentials = (res) =>
  res.status(401).json({ success: false, message: "Invalid email or password." });

const findUserByEmail = async (cleanEmail, options = {}) => {
  const run = (filter) => {
    let query = User.findOne(filter);
    if (options.select) query = query.select(options.select);
    if (options.lean) query = query.lean();
    return query;
  };
  return run(emailLookup(cleanEmail));
};

const register = async (req, res) => {
  let createdUser = null;
  try {
    const { name, email, password, phone, privacyConsent } = req.body || {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanEmail = normalizeEmail(email);
    const cleanPhone = typeof phone === "string" ? phone.trim() : "";

    if (!cleanName || !cleanEmail || typeof password !== "string" || !password) {
      return res.status(400).json({ success: false, message: "Name, email and password are required." });
    }
    if (privacyConsent !== true) {
      return res.status(400).json({ success: false, message: "Please review and accept the Privacy Policy and Terms before creating an account." });
    }
    if (!NAME_PATTERN.test(cleanName)) {
      return res.status(400).json({ success: false, message: "Name must be 2–50 characters and contain valid letters only." });
    }
    if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }
    if (password.length < 8 || password.length > 128 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes." });
    }
    if (cleanPhone && !PHONE_PATTERN.test(cleanPhone)) {
      return res.status(400).json({ success: false, message: "Please provide a valid phone number." });
    }

    const existingUser = await findUserByEmail(cleanEmail, { select: "_id", lean: true });
    if (existingUser) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    createdUser = await User.create({
      name: cleanName,
      email: cleanEmail,
      password,
      phone: cleanPhone,
      role: "guest",
      privacyConsentAt: new Date(),
      privacyPolicyVersion: "1.0",
      isActive: true,
    });

    try {
      await Guest.create({ user: createdUser._id });
    } catch (profileError) {
      await User.deleteOne({ _id: createdUser._id }).catch(() => {});
      createdUser = null;
      throw profileError;
    }

    void writeActivityLog({
      actor: createdUser._id,
      actorName: createdUser.name,
      actorEmail: createdUser.email,
      actorRole: "guest",
      action: "account.registered",
      entityType: "account",
      entityId: createdUser._id,
      entityLabel: createdUser.email,
      method: "POST",
      route: "/api/auth/register",
      statusCode: 201,
      summary: `${createdUser.name} registered a guest account.`,
    });

    const token = generateToken(createdUser._id);
    const safeName = escapeHtml(createdUser.name);
    void sendEmail({
      to: createdUser.email,
      subject: "Welcome to The Grandelle",
      text: `Hello ${createdUser.name},\n\nYour account has been created successfully. You can now sign in with your email address.\n\nThe Grandelle Team`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px"><h2>Welcome to The Grandelle</h2><p>Hello <strong>${safeName}</strong>,</p><p>Your account has been created successfully. You can now sign in with your email address.</p><hr><p>Kind regards,<br><strong>The Grandelle Team</strong></p></div>`,
    }).catch((emailError) => {
      console.error("Registration email delivery failed:", emailError.message);
    });

    return res.status(201).json({
      success: true,
      message: "Registration successful.",
      token,
      user: publicUser(createdUser),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }
    console.error("Registration error:", error.message);
    return res.status(500).json({ success: false, message: "Registration could not be completed. Please try again." });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = normalizeEmail(email);

    if (!cleanEmail || typeof password !== "string" || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }
    if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail) || password.length > 128 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({ success: false, message: "Please check your sign-in details." });
    }


    const user = await findUserByEmail(cleanEmail, { select: "+password" });
    if (!user || !user.isActive) {
      return invalidCredentials(res);
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return invalidCredentials(res);

    const token = generateToken(user._id);
    void writeActivityLog({
      actor: user._id,
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: "auth.login",
      entityType: "account",
      entityId: user._id,
      entityLabel: user.email,
      method: "POST",
      route: "/api/auth/login",
      statusCode: 200,
      summary: `${user.name} signed in as ${user.role}.`,
    });
    return res.json({ success: true, message: "Login successful.", token, user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "This account already exists. Check the email address." });
    }
    console.error("Login error:", error.message);
    const databaseUnavailable = mongoose.connection.readyState !== 1 ||
      /Mongo(Network|ServerSelection|Timeout)|MongooseServerSelectionError|buffering timed out|connection.*closed|topology.*closed/i.test(`${error.name || ""} ${error.message || ""}`);
    return res.status(databaseUnavailable ? 503 : 500).json({
      success: false,
      message: databaseUnavailable
        ? "The authentication service is waiting for the hotel database to reconnect. Please try again shortly."
        : "Sign-in could not be completed. Please try again or contact the hotel administrator.",
    });
  }
};

const getMe = async (req, res) => res.json({ success: true, user: req.user });

const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000;
const GENERIC_RESET_MESSAGE =
  "If this email is registered, a 6-digit reset code has been sent to it.";

const hashResetCode = (code) =>
  crypto.createHash("sha256").update(String(code)).digest("hex");

const validNewPassword = (password) =>
  typeof password === "string" &&
  password.length >= 8 &&
  password.length <= 128 &&
  Buffer.byteLength(password, "utf8") <= 72;

const forgotPassword = async (req, res) => {
  try {
    const cleanEmail = normalizeEmail(req.body?.email);
    if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }

    const user = await findUserByEmail(cleanEmail, {
      select: "+resetPasswordCode +resetPasswordExpiresAt +resetPasswordRequestedAt",
    });

    
    if (!user || !user.isActive) {
      return res.json({ success: true, message: GENERIC_RESET_MESSAGE });
    }

    if (
      user.resetPasswordRequestedAt &&
      Date.now() - new Date(user.resetPasswordRequestedAt).getTime() < RESET_REQUEST_COOLDOWN_MS
    ) {
      return res.status(429).json({
        success: false,
        message: "A reset code was sent moments ago. Please wait a minute before requesting another.",
      });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    user.resetPasswordCode = hashResetCode(code);
    user.resetPasswordExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
    user.resetPasswordRequestedAt = new Date();
    await user.save({ validateBeforeSave: false });

    const safeName = escapeHtml(user.name || "guest");
    const emailResult = await sendEmail({
      to: user.email,
      subject: "Reset your Grandelle password",
      text: `Hello ${user.name || "guest"},\n\nYour password reset code is ${code}. It expires in 15 minutes.\n\nIf you did not request this, you can ignore this email.\n\nThe Grandelle Team`,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:30px"><h2>Reset your password</h2><p>Hello <strong>${safeName}</strong>,</p><p>Use this code to choose a new password. It expires in 15 minutes.</p><p style="font-size:30px;font-weight:700;letter-spacing:8px;padding:16px 0">${code}</p><p>If you did not request this, you can ignore this email.</p><hr><p>Kind regards,<br><strong>The Grandelle Team</strong></p></div>`,
    });

    if (!emailResult.success) {
      return res.status(503).json({
        success: false,
        message: "The reset email could not be sent right now. Please try again shortly or contact the hotel team.",
      });
    }

    void writeActivityLog({
      actor: user._id,
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: "account.password-reset-requested",
      entityType: "account",
      entityId: user._id,
      entityLabel: user.email,
      method: "POST",
      route: "/api/auth/forgot-password",
      statusCode: 200,
      summary: `${user.name} requested a password reset code.`,
    });

    return res.json({ success: true, message: GENERIC_RESET_MESSAGE });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "The reset request could not be completed. Please try again.",
    });
  }
};

const resetPassword = async (req, res) => {
  try {
    const cleanEmail = normalizeEmail(req.body?.email);
    const code = String(req.body?.code || "").replace(/\D/g, "");
    const password = req.body?.password;

    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: "Enter the 6-digit code from your reset email." });
    }
    if (!validNewPassword(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes.",
      });
    }

    const user = await findUserByEmail(cleanEmail, {
      select: "+password +resetPasswordCode +resetPasswordExpiresAt",
    });
    const expired =
      !user?.resetPasswordExpiresAt ||
      new Date(user.resetPasswordExpiresAt).getTime() < Date.now();

    if (!user || !user.isActive || !user.resetPasswordCode || expired) {
      return res.status(400).json({
        success: false,
        message: "This reset code is invalid or has expired. Request a new code and try again.",
      });
    }

    const stored = Buffer.from(String(user.resetPasswordCode), "hex");
    const provided = Buffer.from(hashResetCode(code), "hex");
    const matches =
      stored.length === provided.length && crypto.timingSafeEqual(stored, provided);

    if (!matches) {
      return res.status(400).json({
        success: false,
        message: "This reset code is invalid or has expired. Request a new code and try again.",
      });
    }

    user.password = password;
    user.resetPasswordCode = "";
    user.resetPasswordExpiresAt = null;
    user.resetPasswordRequestedAt = null;
    user.passwordUpdatedAt = new Date();
    await user.save();

    void writeActivityLog({
      actor: user._id,
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: "account.password-reset",
      entityType: "account",
      entityId: user._id,
      entityLabel: user.email,
      method: "POST",
      route: "/api/auth/reset-password",
      statusCode: 200,
      summary: `${user.name} reset their password.`,
    });

    const token = generateToken(user._id);
    return res.json({
      success: true,
      message: "Your password has been updated. You are now signed in.",
      token,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({
      success: false,
      message: "The password could not be reset. Please try again.",
    });
  }
};


const googleConfig = async (req, res) =>
  res.json({
    success: true,
    enabled: isGoogleConfigured(),
    clientId: googleClientId() || "",
  });


const googleSignIn = async (req, res) => {
  try {
    if (!isGoogleConfigured()) {
      return res.status(503).json({
        success: false,
        message:
          "Google sign-in is not configured for this hotel yet. Please use email and password, or ask the administrator to set GOOGLE_CLIENT_ID.",
      });
    }

    const credential = typeof req.body?.credential === "string" ? req.body.credential.trim() : "";
    if (!credential || credential.length > 8192) {
      return res.status(400).json({ success: false, message: "A valid Google credential is required." });
    }

    let payload;
    try {
      payload = await verifyGoogleIdToken(credential);
    } catch (error) {
      const status = error.statusCode || (error.code === "GOOGLE_UNAVAILABLE" ? 502 : 401);
      return res.status(status).json({ success: false, message: error.message });
    }

    const cleanEmail = normalizeEmail(payload.email);
    if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: "Google did not return a valid email address." });
    }

    let user = await findUserByEmail(cleanEmail);
    let isNewUser = false;

    if (!user) {
      const suggestedName = String(payload.name || cleanEmail.split("@")[0] || "").trim().slice(0, 50);
      const cleanName = NAME_PATTERN.test(suggestedName) ? suggestedName : "Grandelle Guest";

      try {
        user = await User.create({
          name: cleanName,
          email: cleanEmail,
    
          password: crypto.randomBytes(48).toString("hex"),
          role: "guest",
          privacyConsentAt: new Date(),
          privacyPolicyVersion: "1.0",
          isActive: true,
        });
        isNewUser = true;
        try {
          await Guest.create({ user: user._id });
        } catch (profileError) {
          await User.deleteOne({ _id: user._id }).catch(() => {});
          throw profileError;
        }
      } catch (createError) {
        if (createError?.code === 11000) {
          user = await findUserByEmail(cleanEmail);
          isNewUser = false;
        } else {
          throw createError;
        }
      }
    }

    if (!user || user.isActive === false) {
      return res.status(403).json({
        success: false,
        message: "This account is not active. Please contact the hotel team for help.",
      });
    }

    const token = generateToken(user._id);
    void writeActivityLog({
      actor: user._id,
      actorName: user.name,
      actorEmail: user.email,
      actorRole: user.role,
      action: isNewUser ? "auth.google_registered" : "auth.google_login",
      entityType: "account",
      entityId: user._id,
      entityLabel: user.email,
      method: "POST",
      route: "/api/auth/google",
      statusCode: 200,
      summary: isNewUser
        ? `${user.name} created a guest account with Google.`
        : `${user.name} signed in with Google as ${user.role}.`,
    });

    return res.json({
      success: true,
      message: isNewUser ? "Your account was created with Google." : "Signed in with Google.",
      token,
      user: publicUser(user),
      isNewUser,
    });
  } catch (error) {
    console.error("Google sign-in error:", error.message);
    const databaseUnavailable = mongoose.connection.readyState !== 1 ||
      /Mongo(Network|ServerSelection|Timeout)|MongooseServerSelectionError|buffering timed out|connection.*closed|topology.*closed/i.test(`${error.name || ""} ${error.message || ""}`);
    return res.status(databaseUnavailable ? 503 : 500).json({
      success: false,
      message: databaseUnavailable
        ? "The authentication service is waiting for the hotel database to reconnect. Please try again shortly."
        : "Google sign-in could not be completed. Please try again or use your email and password.",
    });
  }
};

module.exports = { register, login, getMe, googleConfig, googleSignIn, publicUser, forgotPassword, resetPassword };
