const normalizeEmail = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const emailLookup = (email) => ({ email: normalizeEmail(email) });
const emailLookupAnyCase = (email) => ({ email: { $regex: `^${escapeRegex(normalizeEmail(email))}$`, $options: "i" } });

module.exports = { normalizeEmail, escapeRegex, emailLookup, emailLookupAnyCase };
