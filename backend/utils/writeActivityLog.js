const ActivityLog = require("../models/ActivityLog");

const ID_FIELDS = ["_id", "id"];
const RESPONSE_KEYS = ["reservation", "task", "request", "maintenanceRequest", "serviceRequest", "bill", "invoice", "checkIn", "checkOut", "user", "message", "feedback", "room", "roomType", "service", "enquiry"];

const entityFromPath = (path = "") => {
  const value = String(path).toLowerCase();
  if (value.includes("/auth")) return "account";
  if (value.includes("/reservations")) return "reservation";
  if (value.includes("/check-in")) return "check-in";
  if (value.includes("/check-out")) return "check-out";
  if (value.includes("/billing")) return "bill";
  if (value.includes("/invoices")) return "invoice";
  if (value.includes("/housekeeping")) return "housekeeping-task";
  if (value.includes("/maintenance")) return "maintenance-request";
  if (value.includes("/services/requests")) return "service-request";
  if (value.includes("/services")) return "service";
  if (value.includes("/feedback")) return "feedback";
  if (value.includes("/enquiries")) return "stay-enquiry";
  if (value.includes("/contact")) return "contact-message";
  if (value.includes("/users")) return "account";
  if (value.includes("/rooms")) return "room";
  if (value.includes("/room-types")) return "room-type";
  if (value.includes("/guests")) return "guest-profile";
  if (value.includes("/site-content")) return "website-content";
  if (value.includes("/media")) return "media";
  if (value.includes("/packages")) return "package";
  return "record";
};

const getNestedResponseEntity = (payload) => {
  if (!payload || typeof payload !== "object") return null;
  for (const key of RESPONSE_KEYS) {
    const value = payload[key];
    if (value && typeof value === "object" && (value._id || value.id)) return value;
  }
  for (const value of Object.values(payload)) {
    if (Array.isArray(value)) continue;
    if (value && typeof value === "object" && (value._id || value.id)) return value;
  }
  return null;
};

const actionFromRequest = (method, path, payload) => {
  const route = String(path || "").toLowerCase();
  const responseEntity = getNestedResponseEntity(payload);
  const savedStatus = responseEntity?.status || payload?.task?.status || payload?.request?.status || payload?.maintenanceRequest?.status || payload?.serviceRequest?.status || payload?.status || "";
  const paymentStatus = responseEntity?.paymentStatus || payload?.bill?.paymentStatus || payload?.paymentStatus || "";
  if (route.includes("/deactivate")) return "account.deactivated";
  if (route.includes("/activate")) return "account.activated";
  if (route.includes("/password")) return "account.password-reset";
  if (route.includes("/send-email") || /\/invoices\/[^/]+\/email(?:\?|$)/.test(route)) return "invoice.emailed";
  if (route.includes("/reply")) return `${entityFromPath(path)}.replied`;
  if (route.endsWith("/cancel")) return "reservation.cancelled";
  if (route.includes("/check-in")) return "guest.checked-in";
  if (route.includes("/check-out")) return "guest.checked-out";
  if (route.includes("/housekeeping")) {
    if (savedStatus === "completed") return "housekeeping.completed";
    if (savedStatus === "in-progress") return "housekeeping.started";
    return method === "POST" ? "housekeeping.created" : method === "DELETE" ? "housekeeping.deleted" : "housekeeping.updated";
  }
  if (route.includes("/maintenance")) {
    if (savedStatus === "resolved") return "maintenance.resolved";
    return method === "POST" ? "maintenance.reported" : method === "DELETE" ? "maintenance.deleted" : "maintenance.updated";
  }
  if (route.includes("/enquiries")) {
    if (/\/restore(?:\?|$)/.test(route)) return "stay-enquiry.restored";
    if (method === "DELETE") return "stay-enquiry.archived";
    if (savedStatus === "contacted") return "stay-enquiry.contacted";
    if (savedStatus === "confirmed") return "stay-enquiry.confirmed";
    if (savedStatus === "closed") return "stay-enquiry.closed";
    if (payload?.enquiry?.assignedTo) return "stay-enquiry.assigned";
  }
  if (route.includes("/services/requests")) {
    if (savedStatus === "completed") return "service.completed";
    if (savedStatus === "processing") return "service.started";
    if (savedStatus === "cancelled") return "service.cancelled";
    if (method === "POST") return "service.requested";
    if (payload?.serviceRequest?.assignedTo) return "service.assigned";
    return "service.updated";
  }
  if (route.includes("/billing") && paymentStatus === "paid") return "payment.recorded";
  if (method === "POST") return `${entityFromPath(path)}.created`;
  if (method === "DELETE") return `${entityFromPath(path)}.archived`;
  return `${entityFromPath(path)}.updated`;
};

const writeActivityLog = async (input) => {
  try {
    if (!input?.action || !input?.entityType) return null;
    return await ActivityLog.create(input);
  } catch (error) {
    
    console.error("Activity log write failed:", error.message);
    return null;
  }
};

const activityAudit = (req, res, next) => {
  const method = String(req.method || "").toUpperCase();
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(method) || !req.user) return next();

  let responsePayload = null;
  const originalJson = res.json.bind(res);
  res.json = (payload) => {
    responsePayload = payload;
    return originalJson(payload);
  };

  res.once("finish", () => {
    if (res.statusCode < 200 || res.statusCode >= 400) return;
    const path = String(req.baseUrl || "") + String(req.path || "");
    const entityType = entityFromPath(path);
    const responseEntity = getNestedResponseEntity(responsePayload);
    const rawId = req.params?.id || responseEntity?._id || responseEntity?.id || null;
    const entityId = rawId && /^[0-9a-f]{24}$/i.test(String(rawId)) ? rawId : null;
    const subject = entityType === "account" ? responsePayload?.user : null;
    const guestUser = responseEntity?.guest?.user || responseEntity?.reportedBy || responseEntity?.user || null;
    const subjectUserId = subject?._id || guestUser?._id || guestUser?.id || null;
    const subjectName = subject?.name || guestUser?.name || "";
    const subjectEmail = subject?.email || guestUser?.email || "";
    
    
    
    const guestLinkedEntities = ["check-in", "check-out", "bill", "invoice", "feedback", "stay-enquiry", "service-request"];
    const subjectRole = subject?.role || guestUser?.role || (subjectName && guestLinkedEntities.includes(entityType) ? "guest" : "");
    const assignedTo = responseEntity?.assignedTo && typeof responseEntity.assignedTo === "object" ? responseEntity.assignedTo : null;
    const changedFields = method === "DELETE" ? [] : Object.keys(req.body || {})
      .filter((key) => !["password", "currentPassword", "newPassword", "confirmPassword", "token", "secret", "authorization"].includes(key))
      .slice(0, 20);
    const action = actionFromRequest(method, path, responsePayload);
    const summary = `${req.user.name || "User"} (${req.user.role}) ${action.replaceAll(".", " ")}`.slice(0, 240);

    void writeActivityLog({
      actor: req.user._id,
      actorName: req.user.name || "Unknown user",
      actorEmail: req.user.email || "",
      actorRole: req.user.role || "guest",
      action,
      entityType,
      entityId,
      entityLabel: responseEntity?.roomNumber || responseEntity?.room?.roomNumber || responseEntity?.invoiceNumber || responseEntity?.reference || responseEntity?.name || responseEntity?.title || (entityId ? `${entityType} #${String(entityId).slice(-6)}` : entityType),
      entityStatus: responseEntity?.status || responseEntity?.paymentStatus || (responseEntity?.isActive === true ? "active" : responseEntity?.isActive === false ? "inactive" : ""),
      assignedTo: assignedTo?._id || null,
      assignedToName: assignedTo?.name || "",
      assignedToEmail: assignedTo?.email || "",
      subjectUser: subjectUserId,
      subjectName,
      subjectEmail,
      subjectRole,
      method,
      route: path.slice(0, 180),
      statusCode: res.statusCode,
      changedFields,
      summary,
    });
  });

  next();
};

module.exports = { writeActivityLog, activityAudit, entityFromPath, actionFromRequest };
