const User = require("../models/User");
const Guest = require("../models/Guest");
const { userUpdatePermissionError } = require("../utils/userUpdatePolicy");

const createUser = async (req, res) => {
    let createdUser = null;
    try {
        const { name, email, password, phone = "", role } = req.body || {};
        const cleanName = typeof name === "string" ? name.trim() : "";
        const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        const cleanPhone = typeof phone === "string" ? phone.trim() : "";
        const allowedRoles = ["manager", "receptionist", "housekeeping", "guest"];

        if (cleanName.length < 2 || cleanName.length > 50) {
            return res.status(400).json({ success: false, message: "Name must be between 2 and 50 characters." });
        }
        if (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
            return res.status(400).json({ success: false, message: "Please provide a valid email address." });
        }
        if (!allowedRoles.includes(role)) {
            return res.status(400).json({ success: false, message: "Choose Manager, Receptionist, Housekeeping or Guest." });
        }
        if (typeof password !== "string" || password.length < 10 || password.length > 128 || Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({ success: false, message: "Use a password between 10 and 72 UTF-8 bytes." });
        }
        if (cleanPhone && !/^[0-9+()\-\s]{6,20}$/.test(cleanPhone)) {
            return res.status(400).json({ success: false, message: "Please provide a valid phone number." });
        }
        if (await User.exists({ email: cleanEmail })) {
            return res.status(409).json({ success: false, message: "An account with this email already exists." });
        }

        createdUser = await User.create({
            name: cleanName,
            email: cleanEmail,
            password,
            phone: cleanPhone,
            role,
            isActive: true,
        });

        if (role === "guest") {
            try {
                await Guest.create({ user: createdUser._id });
            } catch (profileError) {
                await User.deleteOne({ _id: createdUser._id }).catch(() => {});
                createdUser = null;
                throw profileError;
            }
        }

        const safeUser = createdUser.toObject();
        delete safeUser.password;
        return res.status(201).json({ success: true, message: "Account created successfully.", user: safeUser });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({ success: false, message: "An account with this email already exists." });
        }
        if (error?.name === "ValidationError") {
            return res.status(400).json({ success: false, message: Object.values(error.errors || {})[0]?.message || "Please check the submitted details." });
        }
        console.error("Create user error:", error.message);
        return res.status(500).json({ success: false, message: "The account could not be created. Please try again." });
    }
};

const getUsers = async (req, res) => {
    try {
        
        
        const filter = req.user?.role === "manager"
            ? { role: { $in: ["housekeeping", "manager", "receptionist"] }, isActive: true, archivedAt: null }
            : {};
        const users = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: users.length,
            users
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch users.",
            error: error.message
        });
    }
};

const getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.id)
            .select("-password");

        if (!user || (req.user?.role === "manager" && user.role !== "housekeeping")) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        res.json({
            success: true,
            user
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch user.",
            error: error.message
        });
    }
};

const updateUser = async (req, res) => {
    try {
        const { name, email, phone, role, isActive } = req.body || {};
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }
        if (user.role === "admin") {
            return res.status(403).json({ success: false, message: "The protected administrator account cannot be edited through staff account management." });
        }
        if (role === "admin") {
            return res.status(400).json({ success: false, message: "Administrator access cannot be granted through staff account editing." });
        }

        const permissionError = userUpdatePermissionError({ actor: req.user, target: user, changes: { role, isActive } });
        if (permissionError) return res.status(permissionError.status).json({ success: false, message: permissionError.message });

        if (name !== undefined) {
            if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 50) {
                return res.status(400).json({ success: false, message: "Name must be between 2 and 50 characters." });
            }
            user.name = name.trim();
        }
        if (email !== undefined) {
            if (typeof email !== "string" || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
                return res.status(400).json({ success: false, message: "Please provide a valid email address." });
            }
            user.email = email.trim().toLowerCase();
        }
        if (phone !== undefined) {
            if (typeof phone !== "string" || (phone.trim() && !/^[0-9+()\-\s]{6,20}$/.test(phone.trim()))) {
                return res.status(400).json({ success: false, message: "Please provide a valid phone number." });
            }
            user.phone = phone.trim();
        }
        if (role !== undefined) {
            if (!User.schema.path("role").enumValues.includes(role)) {
                return res.status(400).json({ success: false, message: "Choose a valid account role." });
            }
            user.role = role;
        }
        if (isActive !== undefined) {
            if (typeof isActive !== "boolean") {
                return res.status(400).json({ success: false, message: "Account status must be enabled or disabled." });
            }
            user.isActive = isActive;
            if (isActive) { user.archivedAt = null; user.archivedBy = null; }
        }

        await user.save();
        if (user.role === "guest") {
            await Guest.findOneAndUpdate(
                { user: user._id },
                { $setOnInsert: { user: user._id } },
                { upsert: true, new: true, setDefaultsOnInsert: true },
            );
        }
        const safeUser = user.toObject();
        delete safeUser.password;
        return res.json({ success: true, message: "User updated successfully.", user: safeUser });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({ success: false, message: "An account with this email already exists." });
        }
        if (error?.name === "ValidationError") {
            return res.status(400).json({ success: false, message: Object.values(error.errors || {})[0]?.message || "Please check the submitted details." });
        }
        return res.status(500).json({ success: false, message: "Failed to update user." });
    }
};

const resetUserPassword = async (req, res) => {
    try {
        const { password } = req.body || {};
        if (typeof password !== "string" || password.length < 10 || password.length > 128 || Buffer.byteLength(password, "utf8") > 72) {
            return res.status(400).json({ success: false, message: "Use a password between 10 and 72 UTF-8 bytes." });
        }
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ success: false, message: "User not found." });
        if (user.role === "admin") return res.status(403).json({ success: false, message: "Administrator credentials cannot be reset through staff account management." });
        user.password = password;
        user.passwordUpdatedAt = new Date();
        await user.save();
        return res.json({ success: true, message: "Password reset successfully. Share the new password with the account owner through a secure channel.", user: { _id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch (error) {
        console.error("Reset user password error:", error.message);
        return res.status(500).json({ success: false, message: "Password could not be reset." });
    }
};

const deactivateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({ success: false, message: "You cannot deactivate your own administrator account." });
        }
        if (user.role === "admin") {
            return res.status(403).json({ success: false, message: "The protected administrator account cannot be deactivated here." });
        }

        user.isActive = false;
        await user.save();

        res.json({
            success: true,
            message: "User deactivated successfully.",
            user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to deactivate user.",
            error: error.message
        });
    }
};

const activateUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }

        user.isActive = true;
        user.archivedAt = null;
        user.archivedBy = null;
        await user.save();

        res.json({
            success: true,
            message: "User activated successfully.",
            user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to activate user.",
            error: error.message
        });
    }
};

const deleteUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found." });
        }
        if (user._id.toString() === req.user._id.toString()) {
            return res.status(400).json({ success: false, message: "You cannot delete your own administrator account." });
        }
        if (user.role === "admin") {
            return res.status(403).json({ success: false, message: "The protected administrator account cannot be archived here." });
        }
        
        
        user.isActive = false;
        user.archivedAt = new Date();
        user.archivedBy = req.user._id;
        await user.save();

        res.json({
            success: true,
            message: "Account archived successfully. Historical hotel records have been preserved.",
            user: { _id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, archivedAt: user.archivedAt }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete user.",
            error: error.message
        });
    }
};

module.exports = {
    createUser,
    getUsers,
    getUserById,
    updateUser,
    resetUserPassword,
    deactivateUser,
    activateUser,
    deleteUser
};