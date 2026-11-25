const test = require("node:test");
const assert = require("node:assert/strict");
const { validateEnv } = require("../config/env");
const { validateContent, IMAGE_FIELDS } = require("../utils/contentValidation");
const siteContentRouter = require("../routes/siteContentRoutes");
const requireAdminForPayments = siteContentRouter.requireAdminForPayments;
const paymentConfigurationChanged = siteContentRouter.paymentConfigurationChanged;

test("payment configuration comparison ignores unchanged CMS fields", () => {
  const previous = { paymentDetails: { bankName: "Example Bank", accountTitle: "The Grandelle", accountNumber: "12345678" } };
  assert.equal(paymentConfigurationChanged(previous, { paymentDetails: { accountNumber: "12345678", accountTitle: "The Grandelle", bankName: "Example Bank" } }), false);
  assert.equal(paymentConfigurationChanged(previous, { paymentDetails: { ...previous.paymentDetails, bankName: "Another Bank" } }), true);
});

test("only an administrator can change bank account or payment configuration", async () => {
  const SiteContent = require("../models/SiteContent");
  const originalFindOne = SiteContent.findOne;
  SiteContent.findOne = () => ({ select() { return this; }, async lean() { return { content: {} }; } });
  const response = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  try {
    let nextCalled = false;
    await requireAdminForPayments({ user: { role: "manager" }, body: { content: { paymentDetails: { bankName: "Example Bank" } } } }, response, () => { nextCalled = true; });
    assert.equal(response.statusCode, 403);
    assert.equal(nextCalled, false);

    nextCalled = false;
    await requireAdminForPayments({ user: { role: "manager" }, body: { content: { hotel: { tagline: "A quieter stay" } } } }, response, () => { nextCalled = true; });
    assert.equal(nextCalled, true);

    nextCalled = false;
    await requireAdminForPayments({ user: { role: "admin" }, body: { content: { paymentDetails: { bankName: "Example Bank" } } }, }, response, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  } finally {
    SiteContent.findOne = originalFindOne;
  }
});

const { PAYMENT_METHODS, PAYMENT_PLANS } = require("../config/paymentDefaults");
const { hasBankDetails } = require("../utils/paymentPreferences");

const setEnv = (values) => {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
};

test("development API can start without MongoDB and report degraded health", () => {
  const restore = setEnv({ NODE_ENV: "development", MONGO_URI: undefined, MONGODB_URI: undefined, JWT_SECRET: "a-valid-local-development-secret-with-at-least-32-characters" });
  try { assert.equal(validateEnv(), true); } finally { restore(); }
});

test("production requires a database URI and permits validation without optional frontend origins", () => {
  const restore = setEnv({ NODE_ENV: "production", MONGO_URI: undefined, MONGODB_URI: undefined, FRONTEND_URL: undefined, CLIENT_URL: undefined, JWT_SECRET: "a-valid-production-secret-with-at-least-32-characters" });
  try {
    assert.throws(validateEnv, /MONGO_URI/);
    process.env.MONGO_URI = "mongodb://example.test/hotel";
    assert.equal(validateEnv(), true);
  } finally { restore(); }
});

test("production rejects malformed ports and frontend origins before listening", () => {
  const restore = setEnv({ NODE_ENV: "production", MONGO_URI: "mongodb://example.test/hotel", FRONTEND_URL: "https://hotel.example.test/dashboard", CLIENT_URL: undefined, PORT: "not-a-port", JWT_SECRET: "a-valid-production-secret-with-at-least-32-characters" });
  try {
    assert.throws(validateEnv, /PORT.*FRONTEND_URL|FRONTEND_URL.*PORT/);
  } finally { restore(); }
});

test("Cloudinary remains optional but partial credentials are rejected", () => {
  const base = { NODE_ENV: "development", JWT_SECRET: "a-valid-local-development-secret-with-at-least-32-characters", MONGO_URI: undefined, MONGODB_URI: undefined, CLOUDINARY_CLOUD_NAME: undefined, CLOUDINARY_API_KEY: undefined, CLOUDINARY_API_SECRET: undefined };
  const restore = setEnv(base);
  try {
    assert.equal(validateEnv(), true);
    process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
    assert.throws(validateEnv, /CLOUDINARY_API_KEY/);
  } finally { restore(); }
});

test("CMS publishes only known, valid HTTPS static image positions", () => {
  const result = validateContent({ images: { lobby: "https://images.example.test/lobby.webp" } });
  assert.equal(result.images.lobby, "https://images.example.test/lobby.webp");
  assert.equal(IMAGE_FIELDS.length, 25);
  assert.throws(() => validateContent({ images: { lobby: "http://images.example.test/lobby.webp" } }));
  assert.throws(() => validateContent({ images: { unknown: "https://images.example.test/lobby.webp" } }));
});

test("CMS accepts supported payment defaults and rejects unsafe payment settings", () => {
  const result = validateContent({ paymentMethods: PAYMENT_METHODS, paymentPlans: PAYMENT_PLANS });
  assert.ok(result.paymentMethods.some((method) => method.enabled));
  assert.ok(result.paymentPlans.some((plan) => plan.enabled));
  assert.throws(() => validateContent({ paymentMethods: [{ code: "cash", label: "Cash", description: "", enabled: false }] }));
  assert.throws(() => validateContent({ paymentPlans: [{ code: "deposit_101", label: "Deposit", description: "", depositPercentage: 101, enabled: true }] }));
});


test("legacy EMAIL_PASS remains compatible with the preferred EMAIL_PASSWORD key", () => {
  const emailSource = require("node:fs").readFileSync(require("node:path").join(__dirname, "../services/emailService.js"), "utf8");
  assert.match(emailSource, /process\.env\.EMAIL_PASSWORD \|\| process\.env\.EMAIL_PASS/);
  assert.match(emailSource, /port === 465/);
});


test("bank transfer cannot be published until verified hotel account details are configured", () => {
  const methods = [
    { code: "cash", label: "Pay at the hotel", description: "Settle at reception.", enabled: true },
    { code: "bank_transfer", label: "Bank transfer", description: "Transfer to the account below.", enabled: true },
  ];
  assert.throws(() => validateContent({ paymentMethods: methods, paymentDetails: {} }), /Add the bank name, account holder and account number or IBAN/);
  const paymentDetails = { bankName: "Example Bank", accountTitle: "The Grandelle", accountNumber: "12345678901", iban: "", branch: "Karachi", swiftCode: "EXAMPKKA", currency: "PKR", instructions: "Include your reservation reference.", qrImage: "https://cdn.example.test/grandelle-qr.png" };
  const result = validateContent({ paymentMethods: methods, paymentDetails });
  assert.equal(result.paymentDetails.bankName, "Example Bank");
  assert.equal(result.paymentMethods.find((method) => method.code === "bank_transfer").enabled, true);
  assert.equal(hasBankDetails(result.paymentDetails), true);
  assert.equal(hasBankDetails({ bankName: "Example Bank", accountTitle: "The Grandelle" }), false);
});

test("payment configuration rejects malformed IBAN, SWIFT and non-HTTPS QR images", () => {
  const base = { bankName: "Example Bank", accountTitle: "The Grandelle", accountNumber: "12345678901", iban: "", branch: "", swiftCode: "EXAMPKKA", currency: "PKR", instructions: "", qrImage: "" };
  assert.throws(() => validateContent({ paymentDetails: { ...base, iban: "bad" } }), /IBAN format/);
  assert.throws(() => validateContent({ paymentDetails: { ...base, swiftCode: "BAD" } }), /SWIFT\/BIC/);
  assert.throws(() => validateContent({ paymentDetails: { ...base, qrImage: "http://example.test/qr.png" } }), /HTTPS/);
});


test("administrator promotion is database-role based and does not require an environment email", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const authSource = fs.readFileSync(path.join(__dirname, "../controllers/authController.js"), "utf8");
  const envSource = fs.readFileSync(path.join(__dirname, "../config/env.js"), "utf8");
  const packageJson = require("../package.json");
  const activitySource = fs.readFileSync(path.join(__dirname, "../utils/writeActivityLog.js"), "utf8");
  assert.ok(authSource.includes("if (!user || !user.isActive)"));
  assert.ok(activitySource.indexOf('if (value.includes("/services/requests")) return "service-request";') < activitySource.indexOf('if (value.includes("/services")) return "service";'));
  assert.doesNotMatch(authSource, /ADMIN_EMAIL|isConfiguredAdmin/);
  assert.doesNotMatch(envSource, /ADMIN_EMAIL/);
  assert.equal(Object.hasOwn(packageJson.scripts, "bootstrap-admin"), false);
  assert.equal(Object.hasOwn(packageJson.scripts, "admin:repair"), false);
  assert.equal(Object.hasOwn(packageJson.scripts, "seed"), false);
  assert.equal(fs.existsSync(path.join(__dirname, "../scripts/bootstrapAdmin.js")), false);
  assert.equal(fs.existsSync(path.join(__dirname, "../scripts/repairAdmin.js")), false);
  assert.equal(fs.existsSync(path.join(__dirname, "../scripts/seed.js")), false);
  assert.equal(fs.existsSync(path.join(__dirname, "../seed.js")), false);
});

test("CMS tax settings accept a bounded administrator tax rate", () => {
  assert.deepEqual(validateContent({ taxSettings: { enabled: true, ratePercent: 15 } }).taxSettings, { enabled: true, ratePercent: 15 });
  assert.deepEqual(validateContent({ taxSettings: { enabled: false, ratePercent: 0 } }).taxSettings, { enabled: false, ratePercent: 0 });
  assert.throws(() => validateContent({ taxSettings: { enabled: true, ratePercent: 35 } }), /between 0 and 30/);
  assert.throws(() => validateContent({ taxSettings: { enabled: "yes", ratePercent: 5 } }), /enabled or disabled/);
  assert.throws(() => validateContent({ taxSettings: { enabled: true, ratePercent: 5, script: true } }), /Unknown tax setting/);
});
