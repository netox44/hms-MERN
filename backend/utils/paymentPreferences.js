const SiteContent = require("../models/SiteContent");
const {
    PAYMENT_METHODS,
    PAYMENT_PLANS,
    WALLET_METHOD_CODES,
} = require("../config/paymentDefaults");

const hasBankDetails = (details) => Boolean(
  details?.bankName?.trim() && details?.accountTitle?.trim() &&
  (details?.accountNumber?.trim() || details?.iban?.trim()),
);





const shareOf = (plan) => {
  const value = Math.round(Number(plan?.depositPercentage));
  return Number.isFinite(value) ? value : null;
};







const LEGACY_PLAN_WORDING = /after the hotel confirms|before arrival|requested deposit|at the hotel reception/i;

const mergePlansByShare = (published, defaults) => {
  const byShare = new Map();
  for (const item of Array.isArray(defaults) ? defaults : []) {
    const share = shareOf(item);
    if (item?.code && share !== null && !byShare.has(share)) byShare.set(share, item);
  }
  for (const item of Array.isArray(published) ? published : []) {
    const share = shareOf(item);
    if (!item?.code || share === null) continue;
    if (LEGACY_PLAN_WORDING.test(`${item.label || ""} ${item.description || ""}`)) continue;
    byShare.set(share, item);
  }
  return Array.from(byShare.values());
};




const CANONICAL_METHOD_CODES = new Set(["easypaisa", "jazzcash", "card"]);
const LEGACY_METHOD_WORDING = /reception|at the hotel|demo|test card|gateway not connected/i;

const mergeMethods = (published, defaults) => {
  const merged = new Map();
  for (const item of Array.isArray(defaults) ? defaults : []) {
    if (item?.code) merged.set(item.code, item);
  }
  for (const item of Array.isArray(published) ? published : []) {
    if (!item?.code) continue;
    if (CANONICAL_METHOD_CODES.has(item.code) && LEGACY_METHOD_WORDING.test(`${item.label || ""} ${item.description || ""}`)) continue;
    const mergedItem = { ...merged.get(item.code), ...item };
    if (CANONICAL_METHOD_CODES.has(item.code)) mergedItem.enabled = true;
    merged.set(item.code, mergedItem);
  }
  return Array.from(merged.values());
};

async function resolvePaymentPreferences({ paymentMethod, paymentPlan, totalAmount = 0 } = {}) {
  const published = await SiteContent.findOne({ key: "public" })
    .select("content.paymentMethods content.paymentPlans content.paymentDetails")
    .lean();

  const methods = mergeMethods(published?.content?.paymentMethods, PAYMENT_METHODS);
  const plans = mergePlansByShare(published?.content?.paymentPlans, PAYMENT_PLANS);
  const activeMethods = methods.filter((item) =>
    item?.enabled === true &&
    item.code !== "online" &&
    (item.code !== "bank_transfer" || hasBankDetails(published?.content?.paymentDetails)),
  );
  
  const mandatoryPlans = plans.filter(
    (item) => ["advance_25", "advance_50", "advance_100"].includes(item?.code) && item?.enabled === true,
  );
  const optionalPlans = plans.filter(
    (item) =>
      item?.enabled === true &&
      !["advance_25", "advance_50", "advance_100", "full_prepayment", "pay_at_hotel"].includes(item.code),
  );
  const activePlans = [...mandatoryPlans, ...optionalPlans];

  const selectedMethod = activeMethods.find((item) => item.code === paymentMethod) || (!paymentMethod ? activeMethods[0] : null);
  const selectedPlan = activePlans.find((item) => item.code === paymentPlan) || (!paymentPlan ? activePlans[0] : null);

  
  
  if (!selectedMethod || !CANONICAL_METHOD_CODES.has(selectedMethod.code)) {
    const error = new Error("Choose one of the currently available payment methods.");
    error.status = 400;
    throw error;
  }
  if (!selectedPlan) {
    const error = new Error("Choose one of the currently available payment plans.");
    error.status = 400;
    throw error;
  }

  const depositPercentage = Number(selectedPlan.depositPercentage);
  const safeTotal = Number.isFinite(Number(totalAmount)) ? Math.max(0, Number(totalAmount)) : 0;
  return {
    paymentMethodPreference: selectedMethod.code,
    paymentMethodLabel: selectedMethod.label,
    paymentPlan: selectedPlan.code,
    paymentPlanLabel: selectedPlan.label,
    depositPercentage,
    requestedDeposit: Math.round(safeTotal * depositPercentage) / 100,
  };
}

module.exports = { resolvePaymentPreferences, hasBankDetails, WALLET_METHOD_CODES };
