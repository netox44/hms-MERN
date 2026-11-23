const HousekeepingTask = require("../models/HousekeepingTask");
const MaintenanceRequest = require("../models/MaintenanceRequest");
const Room = require("../models/Room");
const User = require("../models/User");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");

const populateTask = (id) => HousekeepingTask.findById(id)
    .populate("room")
    .populate("assignedTo", "name email role")
    .populate("assignedBy", "name email role")
    .populate("startedBy", "name email role")
    .populate("completedBy", "name email role")
    .populate("maintenanceRequest");

const createTask = async (req, res) => {
    try {
        const { room, taskType, scheduledDate, priority, notes } = req.body || {};
        const requestedAssignee = String(req.body?.assignedTo || "").trim();

        if (!room || !scheduledDate) {
            return res.status(400).json({ success: false, message: "Room and scheduled date are required." });
        }

        const roomExists = await Room.findById(room);
        if (!roomExists) return res.status(404).json({ success: false, message: "Room not found." });

        let assignmentScope = "unassigned";
        let assignee = null;
        if (requestedAssignee === "__all__" || req.body?.assignmentScope === "all") {
            assignmentScope = "all";
        } else if (requestedAssignee) {
            assignee = await User.findOne({
                _id: requestedAssignee,
                role: "housekeeping",
                isActive: true,
                archivedAt: null,
            }).select("_id name");
            if (!assignee) return res.status(400).json({ success: false, message: "Choose an active housekeeping account or All Housekeepers." });
            assignmentScope = "individual";
        }

        const task = await HousekeepingTask.create({
            room,
            assignedTo: assignee?._id || null,
            assignmentScope,
            assignedBy: assignee || assignmentScope === "all" ? req.user._id : null,
            taskType: taskType || "cleaning",
            scheduledDate,
            priority: priority || "medium",
            notes: notes || "",
            status: "pending",
        });

        const populatedTask = await populateTask(task._id);
        const roomNumber = populatedTask?.room?.roomNumber || "assigned room";

        if (assignmentScope === "all") {
            await notifyUsersByRoles({
                roles: ["housekeeping"],
                title: "New Team Housekeeping Task",
                message: `A ${task.taskType} task for Room ${roomNumber} is available to the housekeeping team. The first housekeeper to start it will take ownership.`,
                type: "housekeeping",
                relatedId: task._id,
            });
        } else if (assignee) {
            await createNotification({
                user: assignee._id,
                title: "Housekeeping Task Assigned",
                message: `A ${task.taskType} task has been assigned to you for Room ${roomNumber}.`,
                type: "housekeeping",
                relatedId: task._id,
            });
        }

        return res.status(201).json({ success: true, message: "Housekeeping task created successfully.", task: populatedTask });
    } catch (error) {
        return res.status(error.statusCode || (error.name === "ValidationError" ? 400 : 500)).json({
            success: false,
            message: "Failed to create housekeeping task.",
            error: error.message,
        });
    }
};

const getTasks = async (req, res) => {
    try {
        const filter = {};
        if (req.query.status) filter.status = req.query.status;
        if (req.query.room) filter.room = req.query.room;

        if (req.user?.role === "housekeeping") {
            
            
            
            filter.$or = [
                { assignedTo: req.user._id },
                { assignmentScope: "all", status: "pending", assignedTo: null },
                { assignmentScope: "all", status: "completed" },
            ];
        } else if (req.query.assignedTo && ["admin", "manager"].includes(req.user?.role)) {
            filter.assignedTo = req.query.assignedTo;
        }

        const tasks = await HousekeepingTask.find(filter)
            .populate("room")
            .populate("assignedTo", "name email role")
            .populate("assignedBy", "name email role")
            .populate("startedBy", "name email role")
            .populate("completedBy", "name email role")
            .populate("maintenanceRequest")
            .sort({ scheduledDate: 1, createdAt: -1 });

        return res.json({ success: true, count: tasks.length, tasks });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch housekeeping tasks.", error: error.message });
    }
};

const updateTask = async (req, res) => {
    try {
        const existingTask = await HousekeepingTask.findById(req.params.id);
        if (!existingTask) return res.status(404).json({ success: false, message: "Housekeeping task not found." });

        const incoming = req.body || {};
        const updates = {};
        const isHousekeeper = req.user?.role === "housekeeping";
        const now = new Date();

        if (isHousekeeper) {
            if (Object.keys(incoming).some((key) => key !== "status")) {
                return res.status(400).json({ success: false, message: "Housekeeping staff can only update the task status." });
            }

            const nextStatus = incoming.status;
            const ownAssignment = String(existingTask.assignedTo || "") === String(req.user._id);
            const canClaimTeamTask = existingTask.assignmentScope === "all"
                && !existingTask.assignedTo
                && existingTask.status === "pending"
                && nextStatus === "in-progress";

            if (canClaimTeamTask) {
                updates.assignedTo = req.user._id;
                updates.status = "in-progress";
                updates.startedBy = req.user._id;
                updates.startedAt = now;
            } else if (ownAssignment && existingTask.status === "pending" && nextStatus === "in-progress") {
                updates.status = "in-progress";
                updates.startedBy = req.user._id;
                updates.startedAt = now;
            } else if (ownAssignment && existingTask.status === "in-progress" && nextStatus === "completed") {
                updates.status = "completed";
                updates.completedBy = req.user._id;
                updates.completedAt = now;
            } else {
                return res.status(403).json({
                    success: false,
                    message: "This task is not available to your account, or its status has already changed. Refresh the task list and try again.",
                });
            }
        } else {
            const allowedFields = ["room", "assignedTo", "taskType", "scheduledDate", "priority", "notes", "status"];
            if (Object.keys(incoming).some((key) => !allowedFields.includes(key))) {
                return res.status(400).json({ success: false, message: "Only the room, assignment, schedule, priority, notes and status can be changed." });
            }

            for (const key of ["taskType", "scheduledDate", "priority", "notes"]) {
                if (Object.prototype.hasOwnProperty.call(incoming, key)) updates[key] = incoming[key];
            }

            if (Object.prototype.hasOwnProperty.call(incoming, "room")) {
                const nextRoom = await Room.findById(incoming.room).select("_id");
                if (!nextRoom) return res.status(400).json({ success: false, message: "Choose a valid room for this task." });
                updates.room = nextRoom._id;
            }

            if (Object.prototype.hasOwnProperty.call(incoming, "assignedTo")) {
                const selectedAssignee = String(incoming.assignedTo || "").trim();
                if (selectedAssignee === "__all__") {
                    if (existingTask.status !== "pending") {
                        return res.status(400).json({ success: false, message: "A team-wide task can only be made available while it is pending." });
                    }
                    updates.assignmentScope = "all";
                    updates.assignedTo = null;
                    updates.assignedBy = req.user._id;
                } else if (!selectedAssignee) {
                    updates.assignmentScope = "unassigned";
                    updates.assignedTo = null;
                    updates.assignedBy = req.user._id;
                } else {
                    const assignee = await User.findOne({
                        _id: selectedAssignee,
                        role: "housekeeping",
                        isActive: true,
                        archivedAt: null,
                    }).select("_id");
                    if (!assignee) return res.status(400).json({ success: false, message: "Choose an active housekeeping account." });
                    updates.assignmentScope = "individual";
                    updates.assignedTo = assignee._id;
                    if (String(existingTask.assignedTo || "") !== String(assignee._id)) updates.assignedBy = req.user._id;
                }
            }

            if (Object.prototype.hasOwnProperty.call(incoming, "status")) {
                const nextStatus = incoming.status;
                if (!["pending", "in-progress", "completed"].includes(nextStatus)) {
                    return res.status(400).json({ success: false, message: "Choose pending, in progress or completed." });
                }

                const resultingAssignee = Object.prototype.hasOwnProperty.call(updates, "assignedTo")
                    ? updates.assignedTo
                    : existingTask.assignedTo;
                if (nextStatus !== "pending" && !resultingAssignee) {
                    return res.status(400).json({ success: false, message: "Assign this task to a housekeeper before moving it into progress or completing it." });
                }

                updates.status = nextStatus;
                if (nextStatus === "pending") {
                    updates.startedBy = null;
                    updates.startedAt = null;
                    updates.completedBy = null;
                    updates.completedAt = null;
                    if (existingTask.assignmentScope === "all") {
                        updates.assignedTo = null;
                        updates.assignmentScope = "all";
                    }
                } else if (nextStatus === "in-progress" && existingTask.status !== "in-progress") {
                    updates.startedBy = req.user._id;
                    updates.startedAt = now;
                    updates.completedBy = null;
                    updates.completedAt = null;
                } else if (nextStatus === "completed" && existingTask.status !== "completed") {
                    updates.completedBy = req.user._id;
                    updates.completedAt = now;
                    if (!existingTask.startedAt) {
                        updates.startedBy = req.user._id;
                        updates.startedAt = now;
                    }
                }
            }
        }

        const taskQuery = { _id: existingTask._id, status: existingTask.status };
        if (existingTask.assignedTo) {
            taskQuery.assignedTo = existingTask.assignedTo;
        } else {
            taskQuery.$or = [{ assignedTo: null }, { assignedTo: { $exists: false } }];
        }
        if (isHousekeeper && existingTask.assignmentScope === "all" && !existingTask.assignedTo) {
            taskQuery.assignmentScope = "all";
        }
        const savedTask = await HousekeepingTask.findOneAndUpdate(
            taskQuery,
            { $set: updates },
            { new: true, runValidators: true },
        );
        if (!savedTask) {
            return res.status(409).json({ success: false, message: "Another team member updated this task. Refresh the task list before taking further action." });
        }

        
        
        if (savedTask.maintenanceRequest) {
            const linkedRequestId = savedTask.maintenanceRequest;
            const maintenanceStatus = savedTask.status === "pending"
                ? (savedTask.assignedTo ? "assigned" : "reported")
                : savedTask.status === "in-progress"
                    ? "in-progress"
                    : savedTask.status === "completed"
                        ? "resolved"
                        : null;
            if (maintenanceStatus) {
                await MaintenanceRequest.findByIdAndUpdate(linkedRequestId, {
                    $set: {
                        status: maintenanceStatus,
                        ...(maintenanceStatus === "resolved"
                            ? { resolvedAt: now, resolvedBy: req.user._id }
                            : { resolvedAt: null, resolvedBy: null }),
                    },
                }, { runValidators: true });
            }
            if (maintenanceStatus === "resolved") {
                await Room.findOneAndUpdate({ _id: savedTask.room, status: "maintenance" }, { $set: { status: "available" } });
            } else if (maintenanceStatus) {
                await Room.findOneAndUpdate({ _id: savedTask.room, status: "available" }, { $set: { status: "maintenance" } });
            }
        } else if (savedTask.status === "completed" && savedTask.taskType !== "maintenance") {
            const hasOpenMaintenance = await MaintenanceRequest.exists({ room: savedTask.room, status: { $nin: ["resolved", "cancelled"] } });
            await Room.findOneAndUpdate(
                { _id: savedTask.room, status: "cleaning" },
                { $set: { status: hasOpenMaintenance ? "maintenance" : "available" } },
            );
        }

        const task = await populateTask(savedTask._id);
        const roomNumber = task?.room?.roomNumber || "assigned room";
        const currentAssigneeId = task?.assignedTo?._id || task?.assignedTo;
        const previousAssigneeId = String(existingTask.assignedTo || "");

        if (!isHousekeeper && String(currentAssigneeId || "") !== previousAssigneeId && currentAssigneeId) {
            await createNotification({
                user: currentAssigneeId,
                title: "Housekeeping Task Assigned",
                message: `A ${task.taskType} task for Room ${roomNumber} has been assigned to you by ${req.user.name}.`,
                type: "housekeeping",
                relatedId: task._id,
            });
        }
        if (!isHousekeeper && updates.assignmentScope === "all") {
            await notifyUsersByRoles({
                roles: ["housekeeping"],
                title: "New Team Housekeeping Task",
                message: `A ${task.taskType} task for Room ${roomNumber} is available to the housekeeping team. The first housekeeper to start it will take ownership.`,
                type: "housekeeping",
                relatedId: task._id,
            });
        }

        if (existingTask.status !== task.status && task.status === "completed") {
            const completedByName = task.completedBy?.name || req.user.name || "A housekeeper";
            if (task.assignmentScope === "all") {
                await notifyUsersByRoles({
                    roles: ["housekeeping"],
                    title: "Team Task Completed",
                    message: `Room ${roomNumber} ${task.taskType} has been completed by ${completedByName}.`,
                    type: "housekeeping",
                    relatedId: task._id,
                    excludeUserId: req.user._id,
                });
            }
            await notifyUsersByRoles({
                roles: ["admin", "manager"],
                title: "Housekeeping Task Completed",
                message: `Room ${roomNumber} ${task.taskType} has been completed by ${completedByName}.`,
                type: "housekeeping",
                relatedId: task._id,
                excludeUserId: req.user._id,
            });
        } else if (existingTask.status !== task.status && currentAssigneeId) {
            await createNotification({
                user: currentAssigneeId,
                title: "Housekeeping Task Updated",
                message: `Your housekeeping task for Room ${roomNumber} is now ${task.status}.`,
                type: "housekeeping",
                relatedId: task._id,
            });
        }

        return res.json({ success: true, message: "Housekeeping task updated successfully.", task });
    } catch (error) {
        const statusCode = error.statusCode || (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
        return res.status(statusCode).json({
            success: false,
            message: "Failed to update housekeeping task.",
            error: error.message,
        });
    }
};

const deleteTask = async (req, res) => {
    try {
        const task = await HousekeepingTask.findByIdAndDelete(req.params.id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Housekeeping task not found."
            });
        }

        res.json({
            success: true,
            message: "Housekeeping task deleted successfully."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete housekeeping task.",
            error: error.message
        });
    }
};

module.exports = {
    createTask,
    getTasks,
    updateTask,
    deleteTask
};