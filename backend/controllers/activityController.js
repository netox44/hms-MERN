const ActivityLog = require("../models/ActivityLog");
const User = require("../models/User");

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const TEAM_ENTITY_ACCESS = {
  admin: null,
  manager: ["reservation", "check-in", "check-out", "bill", "invoice", "housekeeping-task", "maintenance-request", "service-request", "stay-enquiry", "guest-profile", "feedback", "contact-message", "room", "notification"],
  receptionist: ["reservation", "check-in", "check-out", "bill", "invoice", "service-request", "stay-enquiry", "guest-profile", "feedback", "contact-message", "notification"],
  housekeeping: ["housekeeping-task", "maintenance-request", "notification"],
};

const queryActivity = async (req, res, { teamScoped = false } = {}) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(10, Number.parseInt(req.query.limit, 10) || 30));
    const filter = {};
   
    const conditions = [];
    if (teamScoped) {
      if (!Object.prototype.hasOwnProperty.call(TEAM_ENTITY_ACCESS, req.user?.role)) {
        return res.status(403).json({ success: false, message: "Your role does not have access to team activity." });
      }
      const allowedEntities = TEAM_ENTITY_ACCESS[req.user.role];
      if (Array.isArray(allowedEntities)) filter.entityType = { $in: allowedEntities };
    }
    if (req.query.role && ["admin", "manager", "receptionist", "housekeeping", "guest", "system"].includes(req.query.role)) {
    
      const roleUsers = await User.find({ role: req.query.role }).select("_id").lean();
      conditions.push({
        $or: [
          { actorRole: req.query.role },
          ...(roleUsers.length ? [{ actor: { $in: roleUsers.map((user) => user._id) } }] : []),
        ],
      });
    }
    if (req.query.entityType && /^[a-z-]{2,48}$/.test(req.query.entityType)) {
      if (teamScoped && Array.isArray(TEAM_ENTITY_ACCESS[req.user.role]) && !TEAM_ENTITY_ACCESS[req.user.role].includes(req.query.entityType)) {
        return res.status(403).json({ success: false, message: "This activity category is outside your operational access." });
      }
      filter.entityType = req.query.entityType;
    }
    if (req.query.actorId && /^[0-9a-f]{24}$/i.test(req.query.actorId)) filter.actor = req.query.actorId;
    if (teamScoped && req.query.role === "guest" && req.user.role === "housekeeping") {
      return res.status(403).json({ success: false, message: "Guest account activity is not available in this workspace." });
    }
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) {
        const end = new Date(req.query.to);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
      if (!Object.keys(filter.createdAt).length) delete filter.createdAt;
    }
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 80) : "";
    if (search) {
      const safe = escapeRegex(search);
      conditions.push({ $or: [
        { actorName: { $regex: safe, $options: "i" } },
        { actorEmail: { $regex: safe, $options: "i" } },
        { subjectName: { $regex: safe, $options: "i" } },
        { subjectEmail: { $regex: safe, $options: "i" } },
        { entityLabel: { $regex: safe, $options: "i" } },
        { action: { $regex: safe, $options: "i" } },
        { summary: { $regex: safe, $options: "i" } },
      ] });
    }
    if (conditions.length) filter.$and = conditions;

    const [activities, total, summary] = await Promise.all([
      ActivityLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ActivityLog.countDocuments(filter),
      ActivityLog.aggregate([
        { $match: filter },
        { $group: {
          _id: null,
          total: { $sum: 1 },
          guestActions: { $sum: { $cond: [{ $eq: ["$actorRole", "guest"] }, 1, 0] } },
          staffActions: { $sum: { $cond: [{ $in: ["$actorRole", ["admin", "manager", "receptionist", "housekeeping"]] }, 1, 0] } },
          housekeepingCompleted: { $sum: { $cond: [{ $eq: ["$action", "housekeeping.completed"] }, 1, 0] } },
          maintenanceResolved: { $sum: { $cond: [{ $eq: ["$action", "maintenance.resolved"] }, 1, 0] } },
        } },
      ]),
    ]);

    
    const userIds = [...new Set(activities.flatMap((item) => [item.actor, item.subjectUser]).filter(Boolean).map((id) => String(id)))];
    if (userIds.length) {
      const users = await User.find({ _id: { $in: userIds } }).select("name email role").lean();
      const byId = new Map(users.map((user) => [String(user._id), user]));
      activities.forEach((item) => {
        const actor = item.actor ? byId.get(String(item.actor)) : null;
        if (actor) {
          item.actorName = actor.name || item.actorName;
          item.actorEmail = actor.email || item.actorEmail;
          item.actorRole = actor.role || item.actorRole;
        }
        const subject = item.subjectUser ? byId.get(String(item.subjectUser)) : null;
        if (subject) {
          item.subjectName = subject.name || item.subjectName;
          item.subjectEmail = subject.email || item.subjectEmail;
          item.subjectRole = subject.role || item.subjectRole;
        }
      });
    }

    return res.json({
      success: true,
      activities,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
      summary: summary[0] || { total: 0, guestActions: 0, staffActions: 0, housekeepingCompleted: 0, maintenanceResolved: 0 },
    });
  } catch (error) {
    console.error("Activity history query failed:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load the activity history." });
  }
};

const getActivity = (req, res) => queryActivity(req, res);
const getTeamActivity = (req, res) => queryActivity(req, res, { teamScoped: true });

module.exports = { getActivity, getTeamActivity, TEAM_ENTITY_ACCESS };
