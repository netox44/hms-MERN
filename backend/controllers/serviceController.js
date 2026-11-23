
const mongoose = require("mongoose");
const Service = require("../models/Service");
const ServiceRequest = require("../models/ServiceRequest");
const Guest = require("../models/Guest");
const Room = require("../models/Room");
const Reservation = require("../models/Reservation");
const User = require("../models/User");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");





const SERVICE_CATEGORIES = [
    "room-service", "laundry", "transportation", "wake-up-call",
    "dining", "wellness", "experience", "facility", "outdoor", "other"
];

const cleanUrl = (value, label) => {
    const url = String(value || "").trim();
    if (!url) return "";
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error(`Enter a valid ${label} URL.`); }
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error(`${label} URLs must use HTTP or HTTPS.`);
    return url;
};

const parseMenuSections = (value) => {
    if (!Array.isArray(value)) return [];
    return value.slice(0, 12).map((section) => ({
        title: String(section?.title || "").trim().slice(0, 80),
        items: (Array.isArray(section?.items) ? section.items : [])
            .slice(0, 40)
            .map((item) => {
                const price = Number(item?.price);
                return {
                    name: String(item?.name || "").trim().slice(0, 120),
                    description: String(item?.description || "").trim().slice(0, 240),
                    price: Number.isFinite(price) && price > 0 ? price : 0,
                };
            })
            .filter((item) => item.name),
    })).filter((section) => section.title || section.items.length);
};

const servicePayload = (body, current = {}) => {
    const payload = {};
    if (body.name !== undefined || !current._id) {
        const name = String(body.name ?? "").trim();
        if (!name || name.length > 100) throw new Error("Service name is required and must be 100 characters or fewer.");
        payload.name = name;
    }
    if (body.description !== undefined || !current._id) payload.description = String(body.description ?? "").trim().slice(0, 1500);
    if (body.subtitle !== undefined || !current._id) payload.subtitle = String(body.subtitle ?? "").trim().slice(0, 160);
    if (body.category !== undefined || !current._id) {
        const category = String(body.category || "other");
        if (!SERVICE_CATEGORIES.includes(category)) throw new Error("Choose a valid service category.");
        payload.category = category;
    }
    if (body.price !== undefined || !current._id) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price < 0) throw new Error("Enter a valid non-negative service price.");
        payload.price = price;
    }
    for (const field of ["imageUrl", "hours", "location"]) {
        if (body[field] !== undefined || !current._id) payload[field] = String(body[field] ?? "").trim();
    }
    if (payload.imageUrl) {
        payload.imageUrl = cleanUrl(payload.imageUrl, "Service image");
    }
    if (payload.hours?.length > 120 || payload.location?.length > 120) throw new Error("Hours and location must be 120 characters or fewer.");
    if (body.notes !== undefined || !current._id) {
        const notes = Array.isArray(body.notes) ? body.notes : String(body.notes || "").split(/[,\n]/);
        payload.notes = notes.map((value) => String(value).trim()).filter(Boolean).slice(0, 20);
    }
    if (body.menuSections !== undefined || !current._id) {
        payload.menuSections = parseMenuSections(body.menuSections);
    }
    if (body.gallery !== undefined || !current._id) {
        const gallery = Array.isArray(body.gallery) ? body.gallery : String(body.gallery || "").split(/[\n,]/);
        payload.gallery = gallery
            .map((value) => String(value).trim())
            .filter(Boolean)
            .slice(0, 10)
            .map((value) => cleanUrl(value, "Gallery image"));
    }
    if (body.displayOrder !== undefined || !current._id) {
        const order = Number(body.displayOrder ?? 0);
        if (!Number.isInteger(order) || order < 0 || order > 999) throw new Error("Display order must be a whole number between 0 and 999.");
        payload.displayOrder = order;
    }
    for (const field of ["isAvailable", "isFeatured"]) {
        if (body[field] !== undefined || !current._id) payload[field] = body[field] === true || body[field] === "true";
    }
    return payload;
};

const createService = async (req, res) => {
    try {
        const service = await Service.create(servicePayload(req.body));
        return res.status(201).json({ success: true, message: "Service created successfully.", service });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "This service already exists." });
        return res.status(400).json({ success: false, message: error.message || "Failed to create service." });
    }
};


const getServices = async (req, res) => {
    try {
        const filter = { isAvailable: true };
        const requestedCategories = String(req.query.category || "")
            .split(",")
            .map((value) => value.trim())
            .filter((value) => SERVICE_CATEGORIES.includes(value));
        if (requestedCategories.length) {
            filter.category = requestedCategories.length === 1
                ? requestedCategories[0]
                : { $in: requestedCategories };
        }
        const services = await Service.find(filter).sort({ displayOrder: 1, isFeatured: -1, name: 1 }).lean();
        return res.json({ success: true, count: services.length, services });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch services." });
    }
};

const getAdminServices = async (req, res) => {
    try {
        const services = await Service.find().sort({ isAvailable: -1, displayOrder: 1, name: 1 }).lean();
        return res.json({ success: true, count: services.length, services });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch services." });
    }
};

const updateService = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid service ID." });
        const service = await Service.findById(req.params.id);
        if (!service) return res.status(404).json({ success: false, message: "Service not found." });
        Object.assign(service, servicePayload(req.body, service.toObject()));
        await service.save();
        return res.json({ success: true, message: "Service updated successfully.", service });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message || "Failed to update service." });
    }
};


const deleteService = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid service ID." });
        const service = await Service.findByIdAndUpdate(req.params.id, { $set: { isAvailable: false } }, { new: true });
        if (!service) return res.status(404).json({ success: false, message: "Service not found." });
        return res.json({ success: true, message: "Service archived. Previous guest requests have been preserved.", service });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to archive service." });
    }
};






const createServiceRequest = async (req, res) => {
    try {
        const {
            service,
            room,
            quantity,
            notes
        } = req.body;

        if (!service) {
            return res.status(400).json({
                success: false,
                message: "Service is required."
            });
        }

        
        const guest = await Guest.findOne({
            user: req.user._id
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message: "Guest profile not found."
            });
        }

        
        const selectedService = await Service.findById(service);

        if (!selectedService || !selectedService.isAvailable) {
            return res.status(404).json({
                success: false,
                message: "Service is not available."
            });
        }

        const requestQuantity = Number(quantity ?? 1);
        if (!Number.isInteger(requestQuantity) || requestQuantity < 1 || requestQuantity > 20) {
            return res.status(400).json({ success: false, message: "Quantity must be a whole number between 1 and 20." });
        }

        let roomId;
        const activeStayQuery = { guest: guest._id, status: "checked-in" };

        if (room) {
            const selectedRoom = await Room.findById(room);
            if (!selectedRoom) {
                return res.status(404).json({ success: false, message: "Room not found." });
            }
            activeStayQuery.room = selectedRoom._id;
        }

        const activeStay = await Reservation.findOne(activeStayQuery).sort({ checkInDate: -1 });
        if (!activeStay) {
            return res.status(400).json({ success: false, message: "You need an active checked-in stay before requesting a service." });
        }
        roomId = activeStay.room;

        const totalAmount = selectedService.price * requestQuantity;

        const serviceRequest = await ServiceRequest.create({
            guest: guest._id,
            room: roomId,
            service: selectedService._id,
            quantity: requestQuantity,
            notes: typeof notes === "string" ? notes.trim() : "",
            totalAmount
        });

        
        const populatedRequest =
            await ServiceRequest.findById(serviceRequest._id)
                .populate({
                    path: "guest",
                    populate: {
                        path: "user",
                        select: "name email"
                    }
                })
                .populate("room")
                .populate("service")
                .populate("assignedTo", "name email role")
                .populate("assignedBy", "name email role")
                .populate("startedBy", "name email role")
                .populate("handledBy", "name email role")
                .populate("completedBy", "name email role")
                .populate("cancelledBy", "name email role");

        await notifyUsersByRoles({
            roles: ["admin", "manager", "receptionist"],
            title: "New Service Request",
            message: `A new ${selectedService.name} service request was placed for Room ${populatedRequest.room?.roomNumber || "guest room"}.`,
            type: "service",
            relatedId: serviceRequest._id,
            excludeUserId: req.user._id
        });

        res.status(201).json({
            success: true,
            message: "Service request created successfully.",
            serviceRequest: populatedRequest
        });

    } catch (error) {
        console.error("Create service request error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create service request.",
            error: error.message
        });
    }
};






const populateServiceRequest = (query) => query
    .populate({ path: "guest", populate: { path: "user", select: "name email" } })
    .populate("room")
    .populate("service")
    .populate("assignedTo", "name email role")
    .populate("assignedBy", "name email role")
    .populate("startedBy", "name email role")
    .populate("handledBy", "name email role")
    .populate("completedBy", "name email role")
    .populate("cancelledBy", "name email role");

const getServiceRequests = async (req, res) => {
    try {
        const filter = {};
        if (req.query.status && ["pending", "processing", "completed", "cancelled"].includes(req.query.status)) {
            filter.status = req.query.status;
        }
        if (req.query.guest && mongoose.isValidObjectId(req.query.guest)) filter.guest = req.query.guest;
        const requests = await populateServiceRequest(ServiceRequest.find(filter).sort({ createdAt: -1 }));
        return res.json({ success: true, count: requests.length, requests });
    } catch (error) {
        console.error("Get service requests error:", error.message);
        return res.status(500).json({ success: false, message: "Failed to fetch service requests." });
    }
};

const updateServiceRequest = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid service request ID." });
        }
        const existingRequest = await ServiceRequest.findById(req.params.id);
        if (!existingRequest) return res.status(404).json({ success: false, message: "Service request not found." });

        const incoming = req.body || {};
        const allowedFields = ["status", "notes", "assignedTo"];
        if (Object.keys(incoming).some((key) => !allowedFields.includes(key))) {
            return res.status(400).json({ success: false, message: "Only request status, staff notes and assignment may be changed." });
        }

        const isManagement = ["admin", "manager"].includes(req.user.role);
        const isReceptionist = req.user.role === "receptionist";
        if (!isManagement && !isReceptionist) {
            return res.status(403).json({ success: false, message: "Your role cannot process guest service requests." });
        }

        const updates = {};
        const nextStatus = incoming.status;
        const currentStatus = existingRequest.status;
        const validTransitions = {
            pending: ["processing", "cancelled"],
            processing: ["completed", "cancelled"],
            completed: [],
            cancelled: [],
        };
        if (nextStatus && nextStatus !== currentStatus && !validTransitions[currentStatus]?.includes(nextStatus)) {
            return res.status(409).json({ success: false, message: "This request has already moved beyond the requested stage. Refresh the list and review its current status." });
        }

        const currentAssigneeId = String(existingRequest.assignedTo || "");
        if (isReceptionist && currentAssigneeId && currentAssigneeId !== String(req.user._id)) {
            return res.status(403).json({ success: false, message: "This request is assigned to another receptionist. You can view its progress but cannot change it." });
        }
        if (Object.prototype.hasOwnProperty.call(incoming, "assignedTo") && !isManagement) {
            return res.status(403).json({ success: false, message: "Only a Manager or Admin can assign a service request." });
        }

        if (Object.prototype.hasOwnProperty.call(incoming, "notes")) {
            if (typeof incoming.notes !== "string" || incoming.notes.trim().length > 1200) {
                return res.status(400).json({ success: false, message: "Staff notes must be 1,200 characters or fewer." });
            }
            updates.notes = incoming.notes.trim();
        }

        if (Object.prototype.hasOwnProperty.call(incoming, "assignedTo")) {
            if (incoming.assignedTo === null || incoming.assignedTo === "") {
                if (currentStatus !== "pending") return res.status(409).json({ success: false, message: "A request cannot be unassigned after processing has started." });
                updates.assignedTo = null;
                updates.assignedBy = req.user._id;
            } else {
                if (!mongoose.isValidObjectId(incoming.assignedTo)) return res.status(400).json({ success: false, message: "Select a valid staff account." });
                const assignee = await User.findOne({ _id: incoming.assignedTo, role: { $in: ["manager", "receptionist"] }, isActive: true, archivedAt: null }).select("_id");
                if (!assignee) return res.status(400).json({ success: false, message: "Select an active Manager or Receptionist account." });
                updates.assignedTo = assignee._id;
                updates.assignedBy = req.user._id;
            }
        }

        if (nextStatus && nextStatus !== currentStatus) {
            updates.status = nextStatus;
            if (nextStatus === "processing") {
                if (isReceptionist && !currentAssigneeId) updates.assignedTo = req.user._id;
                if (isManagement && !currentAssigneeId && !updates.assignedTo) updates.assignedTo = req.user._id;
                if (updates.assignedTo && !updates.assignedBy) updates.assignedBy = req.user._id;
                updates.startedBy = req.user._id;
                updates.startedAt = new Date();
            }
            if (nextStatus === "completed") {
                if (isReceptionist && currentAssigneeId !== String(req.user._id)) {
                    return res.status(403).json({ success: false, message: "Start and take responsibility for this request before completing it." });
                }
                updates.completedBy = req.user._id;
                updates.completedAt = new Date();
                updates.handledBy = req.user._id;
            }
            if (nextStatus === "cancelled") {
                if (isReceptionist && currentAssigneeId !== String(req.user._id)) {
                    return res.status(403).json({ success: false, message: "Only the assigned receptionist or management may cancel this request." });
                }
                updates.cancelledBy = req.user._id;
                updates.cancelledAt = new Date();
            }
        }
        updates.handledBy = req.user._id;

        if (Object.keys(updates).length === 1 && updates.handledBy && !nextStatus && !Object.prototype.hasOwnProperty.call(incoming, "notes") && !Object.prototype.hasOwnProperty.call(incoming, "assignedTo")) {
            return res.status(400).json({ success: false, message: "No valid update was provided." });
        }

        const concurrencyFilter = { _id: existingRequest._id, status: currentStatus, updatedAt: existingRequest.updatedAt };
        if (existingRequest.assignedTo) concurrencyFilter.assignedTo = existingRequest.assignedTo;
        else concurrencyFilter.assignedTo = null;

        const updatedRequest = await ServiceRequest.findOneAndUpdate(
            concurrencyFilter,
            { $set: updates },
            { new: true, runValidators: true },
        );
        if (!updatedRequest) {
            return res.status(409).json({ success: false, message: "Another team member updated this request. Refresh the list before taking further action." });
        }

        const request = await populateServiceRequest(ServiceRequest.findById(updatedRequest._id));
        const nextAssigneeId = request.assignedTo?._id || request.assignedTo;
        if (nextAssigneeId && String(nextAssigneeId) !== currentAssigneeId) {
            await createNotification({
                user: nextAssigneeId,
                title: "Guest Service Request Assigned",
                message: `A ${request.service?.name || "guest service"} request for Room ${request.room?.roomNumber || "—"} has been assigned to you by ${req.user.name}.`,
                type: "service",
                relatedId: request._id,
            });
        }
        const guestUserId = request.guest?.user?._id || request.guest?.user;
        const staffNote = String(request.notes || "").trim();
        const statusChanged = Boolean(nextStatus && nextStatus !== currentStatus);
        const notesChanged = Boolean(staffNote && staffNote !== String(existingRequest.notes || "").trim());
        if (guestUserId && (statusChanged || notesChanged)) {
            const parts = [];
            if (statusChanged) parts.push(`Your ${request.service?.name || "service"} request is now ${request.status}.`);
            if (staffNote) parts.push(`Note from our team: ${staffNote}`);
            await createNotification({
                user: guestUserId,
                title: "Service Request Updated",
                message: parts.join(" "),
                type: "service",
                relatedId: request._id,
            });
        }
        if (statusChanged) {
            await notifyUsersByRoles({
                roles: ["admin", "manager", "receptionist"],
                title: "Service Request Updated",
                message: `Room ${request.room?.roomNumber || "—"}: ${request.service?.name || "Guest service"} request is now ${request.status}, updated by ${req.user.name}.`,
                type: "service",
                relatedId: request._id,
                excludeUserId: req.user._id,
            });
        }

        return res.json({ success: true, message: "Service request updated successfully.", serviceRequest: request });
    } catch (error) {
        console.error("Update service request error:", error.message);
        return res.status(500).json({ success: false, message: "Failed to update service request." });
    }
};





module.exports = {
    createService,
    getServices,
    getAdminServices,
    updateService,
    deleteService,
    createServiceRequest,
    getServiceRequests,
    updateServiceRequest
};

