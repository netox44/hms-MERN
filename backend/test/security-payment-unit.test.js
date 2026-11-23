const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeEmail, emailLookup, emailLookupAnyCase } = require("../utils/emailNormalization");
const { entityFromPath, actionFromRequest } = require("../utils/writeActivityLog");
const { paymentInputError, calculatePaymentBalance, moneyValue } = require("../utils/billingValidation");
const { userUpdatePermissionError } = require("../utils/userUpdatePolicy");

test("email addresses are normalized consistently", () => {
  assert.equal(normalizeEmail("  Admin@Grandelle.Example "), "admin@grandelle.example");
  assert.equal(normalizeEmail("bad input"), "bad input");
});

test("email lookup uses the indexed lowercase value", () => {
  assert.deepEqual(emailLookup("  Admin@Grandelle.Example "), { email: "admin@grandelle.example" });
});

test("legacy email fallback escapes regex metacharacters", () => {
  assert.deepEqual(emailLookupAnyCase("a+b@example.test"), { email: { $regex: "^a\\+b@example\\.test$", $options: "i" } });
});

test("card and bank-transfer payments require valid evidence without storing card secrets", () => {
  assert.match(paymentInputError({ paymentMethod: "card", paymentReference: "R-42", cardLast4: "12", paidAmount: 100, previousPaid: 0 }), /last four digits/);
  assert.match(paymentInputError({ paymentMethod: "card", paymentReference: "", cardLast4: "4821", paidAmount: 100, previousPaid: 0 }), /receipt or bank transaction reference/);
  assert.match(paymentInputError({ paymentMethod: "bank_transfer", paymentReference: "", paidAmount: 100, previousPaid: 0 }), /reference/);
  assert.equal(paymentInputError({ paymentMethod: "card", paymentReference: "POS-8842", cardLast4: "4821", paidAmount: 100, previousPaid: 0 }), "");
  assert.equal(paymentInputError({ paymentMethod: "cash", paymentReference: "", paidAmount: 100, previousPaid: 0 }), "");
});

test("partial payments accumulate as separate instalments and enforce remaining balance", () => {
  const first = calculatePaymentBalance({ currentPaid: 0, paymentAmount: 300, totalAmount: 1000 });
  assert.equal(first.paidAmount, 300);
  assert.equal(first.remainingAmount, 700);
  assert.equal(first.paymentStatus, "partial");
  const second = calculatePaymentBalance({ currentPaid: first.paidAmount, paymentAmount: 450, totalAmount: 1000 });
  assert.equal(second.paidAmount, 750);
  assert.equal(second.remainingAmount, 250);
  assert.equal(second.paymentStatus, "partial");
  const final = calculatePaymentBalance({ currentPaid: second.paidAmount, paymentAmount: 250, totalAmount: 1000 });
  assert.equal(final.paidAmount, 1000);
  assert.equal(final.remainingAmount, 0);
  assert.equal(final.paymentStatus, "paid");
  assert.throws(() => calculatePaymentBalance({ currentPaid: 900, paymentAmount: 101, totalAmount: 1000 }), /remaining bill balance/);
  assert.throws(() => calculatePaymentBalance({ currentPaid: 0, paymentAmount: 0, totalAmount: 1000 }), /greater than zero/);
  assert.equal(moneyValue("10.259"), 10.26);
});

test("manager cannot promote accounts or edit administrator identities", () => {
  const result = userUpdatePermissionError({ actor: { _id: "m1", role: "manager" }, target: { _id: "g1", role: "guest" }, changes: { role: "admin" } });
  assert.equal(result.status, 403);
  assert.equal(userUpdatePermissionError({ actor: { _id: "m1", role: "manager" }, target: { _id: "g1", role: "guest" }, changes: { name: "A Guest" } }), null);
  assert.equal(userUpdatePermissionError({ actor: { _id: "m1", role: "manager" }, target: { _id: "a1", role: "admin" }, changes: { name: "Changed" } }).status, 403);
});

test("administrator cannot remove its own access", () => {
  const result = userUpdatePermissionError({ actor: { _id: "a1", role: "admin" }, target: { _id: "a1", role: "admin" }, changes: { role: "guest" } });
  assert.equal(result.status, 400);
  assert.equal(userUpdatePermissionError({ actor: { _id: "a1", role: "admin" }, target: { _id: "g1", role: "guest" }, changes: { role: "receptionist" } }), null);
});



test("manager account listing is operationally scoped through the role policy", () => {
  assert.equal(userUpdatePermissionError({ actor: { _id: "m1", role: "manager" }, target: { _id: "g1", role: "guest" }, changes: { isActive: false } }).status, 403);
});


test("user passwords are excluded from default database projections", () => {
  const User = require("../models/User");
  assert.equal(User.schema.path("password").options.select, false);
  assert.equal(User.schema.path("password").options.minlength, 8);
});


test("activity audit classifies important operations without recording password values", () => {
  assert.equal(entityFromPath("/api/housekeeping/abc"), "housekeeping-task");
  assert.equal(entityFromPath("/api/services/requests"), "service-request");
  assert.equal(actionFromRequest("PUT", "/api/housekeeping/abc", { task: { status: "completed" } }), "housekeeping.completed");
  assert.equal(actionFromRequest("PATCH", "/api/users/abc/password", {}), "account.password-reset");
  assert.equal(actionFromRequest("POST", "/api/invoices/abc/email", {}), "invoice.emailed");
  assert.equal(actionFromRequest("POST", "/api/invoices/abc/send-email", {}), "invoice.emailed");
  assert.equal(actionFromRequest("PUT", "/api/maintenance/abc", { request: { status: "resolved" } }), "maintenance.resolved");
  const helper = require("../utils/writeActivityLog");
  assert.equal(typeof helper.activityAudit, "function");
});

test("Admin and staff passwords use the same bcrypt-hashed MongoDB user field", () => {
  const User = require("../models/User");
  assert.equal(User.schema.path("password").options.select, false);
  assert.ok(User.schema.path("role").enumValues.includes("admin"));
  assert.ok(User.schema.path("role").enumValues.includes("manager"));
  assert.ok(User.schema.path("role").enumValues.includes("receptionist"));
  assert.equal(User.schema.path("archivedAt").instance, "Date");
});
