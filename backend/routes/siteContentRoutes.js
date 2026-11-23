const router = require("express").Router();
const SiteContent = require("../models/SiteContent");
const { PAYMENT_METHODS, PAYMENT_PLANS, PAYMENT_DETAILS } = require("../config/paymentDefaults");
const { protect } = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const { validateContent } = require("../utils/contentValidation");

const PAYMENT_CONFIG_KEYS = ["paymentMethods", "paymentPlans", "paymentDetails", "taxSettings"];
const PAYMENT_DEFAULTS = {
  paymentMethods: PAYMENT_METHODS,
  paymentPlans: PAYMENT_PLANS,
  paymentDetails: PAYMENT_DETAILS,
  taxSettings: { enabled: false, ratePercent: 0 },
};

const stableValue = (value) => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
};

const paymentConfigurationChanged = (previousContent, incomingContent) => PAYMENT_CONFIG_KEYS.some((key) => {
  const savedValue = previousContent?.[key];
  const previous = key === "paymentDetails"
    ? { ...PAYMENT_DEFAULTS.paymentDetails, ...(savedValue && typeof savedValue === "object" ? savedValue : {}) }
    : savedValue ?? PAYMENT_DEFAULTS[key];
  const submitted = Object.prototype.hasOwnProperty.call(incomingContent || {}, key)
    ? incomingContent[key]
    : previous;
  const incoming = key === "paymentDetails"
    ? { ...PAYMENT_DEFAULTS.paymentDetails, ...(submitted && typeof submitted === "object" ? submitted : {}) }
    : submitted;
  return JSON.stringify(stableValue(previous)) !== JSON.stringify(stableValue(incoming));
});




const requireAdminForPayments = async (req, res, next) => {
  if (req.user?.role === "admin") return next();
  try {
    const saved = await SiteContent.findOne({ key: "public" }).select("content").lean();
    req.savedSiteContent = saved?.content || {};
    if (paymentConfigurationChanged(req.savedSiteContent, req.body?.content)) {
      return res.status(403).json({
        success: false,
        message: "Only an administrator can change payment or tax configuration.",
      });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

router.get("/", async (req, res, next) => {
  try {
    const row = await SiteContent.findOne({ key: "public" }).lean();
    res.set("Cache-Control", "no-cache");
    res.json({
      success: true,
      content: row?.content || {},
      revision: row?.revision || 0,
      updatedAt: row?.updatedAt || null,
    });
  } catch (error) {
    next(error);
  }
});

router.put("/", protect, authorize("admin"), requireAdminForPayments, async (req, res, next) => {
  try {
    const revision = req.body?.revision;
    if (!Number.isSafeInteger(revision) || revision < 0) {
      return res.status(400).json({ success: false, message: "A valid content revision is required." });
    }

    const contentInput = { ...(req.body?.content || {}) };
    
    
    const savedIdentity = await SiteContent.findOne({ key: "public" })
      .select("content.hotel.name content.hotel.shortName")
      .lean();
    contentInput.hotel = { ...(contentInput.hotel || {}) };
    contentInput.hotel.name = savedIdentity?.content?.hotel?.name || "The Grandelle";
    contentInput.hotel.shortName = savedIdentity?.content?.hotel?.shortName || "Grandelle";

    if (req.user?.role !== "admin") {
      for (const key of PAYMENT_CONFIG_KEYS) {
        if (!Object.prototype.hasOwnProperty.call(contentInput, key)) {
          contentInput[key] = req.savedSiteContent?.[key] ?? PAYMENT_DEFAULTS[key];
        }
      }
    }

    let content;
    try {
      content = validateContent(contentInput);
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    let row;
    if (revision === 0) {
      try {
        row = await SiteContent.create({ key: "public", content, revision: 1, updatedBy: req.user._id });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    } else {
      row = await SiteContent.findOneAndUpdate(
        { key: "public", revision },
        { $set: { content, updatedBy: req.user._id }, $inc: { revision: 1 } },
        { returnDocument: "after", runValidators: true },
      ).lean();
    }

    if (!row) {
      return res.status(409).json({
        success: false,
        message: "Another team member changed this content. Reload the latest version before publishing.",
      });
    }

    return res.json({ success: true, content: row.content, revision: row.revision, updatedAt: row.updatedAt });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
module.exports.requireAdminForPayments = requireAdminForPayments;
module.exports.paymentConfigurationChanged = paymentConfigurationChanged;
