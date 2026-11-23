const MaintenanceRequest = require("../models/MaintenanceRequest");
const HousekeepingTask = require("../models/HousekeepingTask");
const Room = require("../models/Room");
const User = require("../models/User");
const Guest = require("../models/Guest");
const Reservation = require("../models/Reservation");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");
const { writeActivityLog } = require("../utils/writeActivityLog");

const createRequest = async (req, res) => {
    try {
        const {
            room,
            reservationId,
            title,
            description,
            priority,
            assignedTo
        } = req.body || {};

        if (!title || !description || String(title).trim().length < 3 || String(title).trim().length > 100 || String(description).trim().length < 10 || String(description).trim().length > 1200) {
            return res.status(400).json({
                success: false,
                message: "Enter an issue title (3–100 characters) and description (10–1200 characters)."
            });
        }

        let roomId = room;
        if (req.user?.role === "guest") {
            if (!/^[0-9a-fA-F]{24}$/.test(String(reservationId || ""))) {
                return res.status(400).json({ success: false, message: "Select one of your checked-in stays." });
            }
            const guest = await Guest.findOne({ user: req.user._id }).select("_id");
            if (!guest) return res.status(404).json({ success: false, message: "Guest profile not found." });
            const activeStay = await Reservation.findOne({
                _id: reservationId,
                guest: guest._id,
                status: "checked-in",
            }).select("room");
            if (!activeStay) {
                return res.status(403).json({ success: false, message: "Maintenance reports can only be submitted for your own checked-in room." });
            }
            roomId = activeStay.room;
        } else if (req.user?.role === "housekeeping") {
            if (!/^[0-9a-fA-F]{24}$/.test(String(roomId || ""))) {
                return res.status(400).json({ success: false, message: "Select a valid assigned room." });
            }
            const assignedTask = await HousekeepingTask.findOne({
                room: roomId,
                assignedTo: req.user._id,
                status: "in-progress",
            }).select("_id");
            if (!assignedTask) {
                return res.status(403).json({ success: false, message: "You can only report issues for rooms assigned to your housekeeping account." });
            }
        }

        if (!roomId || !/^[0-9a-fA-F]{24}$/.test(String(roomId))) {
            return res.status(400).json({ success: false, message: "Select a valid room for this maintenance report." });
        }
        if (priority && !["low", "medium", "high", "urgent"].includes(priority)) {
            return res.status(400).json({ success: false, message: "Choose a valid maintenance priority." });
        }

        const roomExists = await Room.findById(roomId);

        if (!roomExists) {
            return res.status(404).json({
                success: false,
                message: "Room not found."
            });
        }

        let assignedUser = null;
        if (assignedTo && ["admin", "manager"].includes(req.user?.role)) {
            assignedUser = await User.findOne({
                _id: assignedTo,
                role: "housekeeping",
                isActive: true,
                archivedAt: null,
            }).select("_id name email role");

            if (!assignedUser) {
                return res.status(400).json({
                    success: false,
                    message: "Selected housekeeper is not available."
                });
            }
        }

        const request = await MaintenanceRequest.create({
            room: roomId,
            reportedBy: req.user._id,
            title: String(title).trim(),
            description: String(description).trim(),
            priority: ["low", "medium", "high", "urgent"].includes(priority) ? priority : "medium",
            assignedTo: assignedUser?._id || undefined,
            assignedBy: assignedUser ? req.user._id : null,
            status: assignedUser ? "assigned" : "reported"
        });

        if (roomExists.status !== "occupied") {
            await Room.findOneAndUpdate(
                { _id: roomExists._id, status: "available" },
                { $set: { status: "maintenance" } },
            );
        }

        
        
        if (assignedUser) {
            const linkedTask = await HousekeepingTask.create({
                room: request.room,
                assignedTo: assignedUser._id,
                assignedBy: req.user._id,
                taskType: "maintenance",
                maintenanceRequest: request._id,
                scheduledDate: new Date(),
                priority: ["low", "medium", "high"].includes(request.priority)
                    ? request.priority
                    : "high",
                notes: `${request.title}: ${request.description}`
            });
            await writeActivityLog({
                actor: req.user._id,
                actorName: req.user.name,
                actorEmail: req.user.email,
                actorRole: req.user.role,
                action: "housekeeping.assigned",
                entityType: "housekeeping-task",
                entityId: linkedTask._id,
                entityLabel: `Room ${roomExists.roomNumber || "maintenance"}`,
                entityStatus: linkedTask.status || "pending",
                assignedTo: assignedUser._id,
                assignedToName: assignedUser.name,
                assignedToEmail: assignedUser.email,
                subjectUser: req.user.role === "guest" ? req.user._id : null,
                subjectName: req.user.role === "guest" ? req.user.name : "",
                subjectEmail: req.user.role === "guest" ? req.user.email : "",
                method: "SYSTEM",
                route: "maintenance-assignment",
                statusCode: 201,
                summary: `Maintenance task assigned to ${assignedUser.name} for Room ${roomExists.roomNumber || "assigned room"}.`,
            });
        }

        const populatedRequest =
            await MaintenanceRequest.findById(request._id)
                .populate("room")
                .populate("reportedBy", "-password")
                .populate("assignedTo", "-password");

        if (assignedUser) {
            await createNotification({
                user: assignedUser._id,
                title: "Maintenance Request Assigned",
                message: `A maintenance request for Room ${populatedRequest.room?.roomNumber || "assigned room"} has been assigned to you.`,
                type: "maintenance",
                relatedId: request._id
            });
        }

        await notifyUsersByRoles({
            roles: ["admin", "manager"],
            title: "New Maintenance Request",
            message: `Maintenance request reported for Room ${populatedRequest.room?.roomNumber || "assigned room"}: ${title}.`,
            type: "maintenance",
            relatedId: request._id,
            excludeUserId: req.user._id
        });

        res.status(201).json({
            success: true,
            message: "Maintenance request created successfully.",
            request: populatedRequest
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to create maintenance request.",
            error: error.message
        });
    }
};

const getRequests = async (req, res) => {
    try {
        const filter = {};

        if (req.query.status) {
            filter.status = req.query.status;
        }

        if (req.query.priority) {
            filter.priority = req.query.priority;
        }

        if (req.query.room) {
            filter.room = req.query.room;
        }

        
        
        const requestsFilter = req.user?.role === "guest"
            ? { ...filter, reportedBy: req.user._id }
            : req.user?.role === "housekeeping"
                ? { ...filter, $or: [{ assignedTo: req.user._id }, { reportedBy: req.user._id }] }
                : { ...filter, ...(["admin", "manager"].includes(req.user?.role) && req.query.assignedTo ? { assignedTo: req.query.assignedTo } : {}) };

        const requests = await MaintenanceRequest.find(requestsFilter)
            .populate("room")
            .populate("reportedBy", "-password")
            .populate("assignedTo", "-password")
            .populate("assignedBy", "name email role")
            .populate("resolvedBy", "name email role")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: requests.length,
            requests
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch maintenance requests.",
            error: error.message
        });
    }
};

const updateRequest = async (req, res) => {
    try {
        if (!["admin", "manager"].includes(req.user?.role)) {
            return res.status(403).json({ success: false, message: "Only management can edit or cancel maintenance requests." });
        }

        const existingRequest = await MaintenanceRequest.findById(req.params.id);
        if (!existingRequest) return res.status(404).json({ success: false, message: "Maintenance request not found." });

        const incoming = req.body || {};
        const allowedFields = ["room", "title", "description", "assignedTo", "priority", "status"];
        if (Object.keys(incoming).some((key) => !allowedFields.includes(key))) {
            return res.status(400).json({ success: false, message: "Only the request details, assignment, priority and cancellation can be edited here. Housekeepers update work progress." });
        }

        const updateData = { ...incoming };
        if (Object.prototype.hasOwnProperty.call(updateData, "room")) {
            const selectedRoom = await Room.findById(updateData.room).select("_id");
            if (!selectedRoom) return res.status(400).json({ success: false, message: "Select a valid room." });
        }
        if (Object.prototype.hasOwnProperty.call(updateData, "title")) {
            updateData.title = String(updateData.title || "").trim();
            if (updateData.title.length < 3 || updateData.title.length > 100) {
                return res.status(400).json({ success: false, message: "The maintenance title must be between 3 and 100 characters." });
            }
        }
        if (Object.prototype.hasOwnProperty.call(updateData, "description")) {
            updateData.description = String(updateData.description || "").trim();
            if (updateData.description.length < 10 || updateData.description.length > 1200) {
                return res.status(400).json({ success: false, message: "The description must be between 10 and 1,200 characters." });
            }
        }
        if (Object.prototype.hasOwnProperty.call(updateData, "status") && updateData.status !== "cancelled") {
            return res.status(400).json({ success: false, message: "Maintenance status is updated automatically by the assigned housekeeper. Management can only cancel an open request." });
        }
        if (updateData.status === "cancelled") {
            if (["resolved", "cancelled"].includes(existingRequest.status)) {
                return res.status(409).json({ success: false, message: "A resolved or already-cancelled request cannot be cancelled again." });
            }
        }
        if (updateData.priority && !["low", "medium", "high", "urgent"].includes(updateData.priority)) {
            return res.status(400).json({ success: false, message: "Choose a valid maintenance priority." });
        }

        if (Object.prototype.hasOwnProperty.call(updateData, "assignedTo")) {
            const requestedAssignee = String(updateData.assignedTo || "").trim();
            const existingAssigneeId = String(existingRequest.assignedTo || "");
            if (requestedAssignee) {
                if (["resolved", "cancelled"].includes(existingRequest.status) && requestedAssignee !== existingAssigneeId) {
                    return res.status(409).json({ success: false, message: "A resolved or cancelled request cannot be reassigned." });
                }
                const assignedUser = await User.findOne({
                    _id: requestedAssignee,
                    role: "housekeeping",
                    isActive: true,
                    archivedAt: null,
                }).select("_id");
                if (!assignedUser) return res.status(400).json({ success: false, message: "Selected housekeeper is not available." });
                updateData.assignedTo = assignedUser._id;
                if (requestedAssignee !== existingAssigneeId && !Object.prototype.hasOwnProperty.call(updateData, "status")) {
                    updateData.status = "assigned";
                }
            } else {
                updateData.assignedTo = null;
                if (!Object.prototype.hasOwnProperty.call(updateData, "status") && !["resolved", "cancelled"].includes(existingRequest.status)) {
                    updateData.status = "reported";
                }
            }
            if (existingAssigneeId !== String(updateData.assignedTo || "")) {
                updateData.assignedBy = req.user._id;
            }
        }

        const request = await MaintenanceRequest.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true },
        )
            .populate("room")
            .populate("reportedBy", "name email role")
            .populate("assignedTo", "name email role")
            .populate("assignedBy", "name email role")
            .populate("resolvedBy", "name email role");

        if (!request) return res.status(404).json({ success: false, message: "Maintenance request not found." });

        const assignmentChanged = String(existingRequest.assignedTo || "") !== String(request.assignedTo?._id || request.assignedTo || "");
        const roomChanged = String(existingRequest.room || "") !== String(request.room?._id || request.room || "");
        const roomId = request.room?._id || request.room;

        if (request.status === "cancelled") {
            await HousekeepingTask.deleteMany({ maintenanceRequest: request._id });
            const anotherOpenRequest = await MaintenanceRequest.exists({
                _id: { $ne: request._id },
                room: roomId,
                status: { $nin: ["resolved", "cancelled"] },
            });
            if (!anotherOpenRequest) {
                await Room.findOneAndUpdate({ _id: roomId, status: "maintenance" }, { $set: { status: "available" } });
            }
        } else if (assignmentChanged || roomChanged) {
            if (request.assignedTo) {
                const linkedTask = await HousekeepingTask.findOne({ maintenanceRequest: request._id });
                const taskPayload = {
                    room: roomId,
                    assignedTo: request.assignedTo._id || request.assignedTo,
                    assignmentScope: "individual",
                    assignedBy: req.user._id,
                    taskType: "maintenance",
                    maintenanceRequest: request._id,
                    scheduledDate: linkedTask?.scheduledDate || new Date(),
                    priority: ["low", "medium", "high"].includes(request.priority) ? request.priority : "high",
                    notes: `${request.title}: ${request.description}`,
                };
                if (assignmentChanged) {
                    taskPayload.status = "pending";
                    taskPayload.startedBy = null;
                    taskPayload.startedAt = null;
                    taskPayload.completedBy = null;
                    taskPayload.completedAt = null;
                }
                if (linkedTask) {
                    await HousekeepingTask.findByIdAndUpdate(linkedTask._id, { $set: taskPayload }, { runValidators: true });
                } else {
                    await HousekeepingTask.create(taskPayload);
                }
            } else {
                await HousekeepingTask.deleteMany({ maintenanceRequest: request._id });
            }
        }

        if (roomChanged) {
            const previousRoomId = existingRequest.room;
            const previousRoomHasOpenRequest = await MaintenanceRequest.exists({
                _id: { $ne: request._id },
                room: previousRoomId,
                status: { $nin: ["resolved", "cancelled"] },
            });
            if (!previousRoomHasOpenRequest) {
                await Room.findOneAndUpdate({ _id: previousRoomId, status: "maintenance" }, { $set: { status: "available" } });
            }
            await Room.findOneAndUpdate({ _id: roomId, status: "available" }, { $set: { status: "maintenance" } });
        }

        if (assignmentChanged && request.assignedTo && request.status !== "cancelled") {
            await createNotification({
                user: request.assignedTo._id || request.assignedTo,
                title: "Maintenance Request Assigned",
                message: `A maintenance request for Room ${request.room?.roomNumber || "assigned room"} has been assigned to you.`,
                type: "maintenance",
                relatedId: request._id,
            });
        }

        if (request.status === "cancelled" && existingRequest.status !== "cancelled") {
            const reporterId = request.reportedBy?._id || request.reportedBy;
            if (reporterId) {
                await createNotification({
                    user: reporterId,
                    title: "Maintenance Request Cancelled",
                    message: `The maintenance request for Room ${request.room?.roomNumber || "your room"} has been cancelled by management.`,
                    type: "maintenance",
                    relatedId: request._id,
                });
            }
        }

        return res.json({ success: true, message: request.status === "cancelled" ? "Maintenance request cancelled successfully." : "Maintenance request updated successfully.", request });
    } catch (error) {
        const statusCode = error.name === "ValidationError" || error.name === "CastError" ? 400 : 500;
        return res.status(statusCode).json({ success: false, message: "Failed to update maintenance request.", error: error.message });
    }
};


module.exports = {
    createRequest,
    getRequests,
    updateRequest
};
