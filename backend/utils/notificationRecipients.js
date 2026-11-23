const User = require("../models/User");
const createNotification = require("./createNotification");

const notifyUsersByRoles = async ({
  roles,
  title,
  message,
  type = "system",
  relatedId = null,
  excludeUserId = null,
}) => {
  const users = await User.find({
    role: { $in: roles },
    isActive: true,
    ...(excludeUserId ? { _id: { $ne: excludeUserId } } : {}),
  }).select("_id");

  await Promise.all(
    users.map((user) =>
      createNotification({
        user: user._id,
        title,
        message,
        type,
        relatedId,
      }),
    ),
  );

  return users.length;
};

const notifyUsers = async ({
  userIds,
  title,
  message,
  type = "system",
  relatedId = null,
}) => {
  const ids = [
    ...new Set((userIds || []).filter(Boolean).map((id) => String(id))),
  ];
  await Promise.all(
    ids.map((user) =>
      createNotification({ user, title, message, type, relatedId }),
    ),
  );
  return ids.length;
};

module.exports = { notifyUsersByRoles, notifyUsers };
