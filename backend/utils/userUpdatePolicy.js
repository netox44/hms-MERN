const userUpdatePermissionError = ({ actor, target, changes = {} }) => {
  const actorRole = String(actor?.role || "").toLowerCase();
  const actorId = String(actor?._id || actor?.id || "");
  const targetId = String(target?._id || target?.id || "");
  const isSelf = Boolean(actorId && targetId && actorId === targetId);

  if (actorRole === "manager" && (changes.role !== undefined || changes.isActive !== undefined || target?.role === "admin")) {
    return { status: 403, message: "Managers cannot change account roles, account access or administrator accounts." };
  }
  if (changes.role !== undefined && actorRole !== "admin") {
    return { status: 403, message: "Only an administrator can change account roles." };
  }
  if (changes.role !== undefined && isSelf && changes.role !== "admin") {
    return { status: 400, message: "You cannot remove administrator access from your own active session." };
  }
  if (changes.isActive !== undefined && actorRole !== "admin") {
    return { status: 403, message: "Only an administrator can change account access." };
  }
  if (changes.isActive !== undefined && isSelf && changes.isActive === false) {
    return { status: 400, message: "You cannot deactivate your own active administrator account." };
  }
  return null;
};

module.exports = { userUpdatePermissionError };
