import test from "node:test";
import assert from "node:assert/strict";
import { getBookingReceiptDetails } from "../src/utils/receiptPdf.js";

const offerBooking = {
  reference: "OF-RECEIPT-01",
  status: "confirmed",
  offerName: "Weekend Escape",
  totalAmount: 25000,
  advanceAmount: 5000,
  advanceStatus: "paid",
  paymentStatus: "paid",
  paymentMethodLabel: "JazzCash",
  paymentVerifiedAt: "2026-11-22T12:00:00.000Z",
  paymentVerifiedBy: { name: "Hotel Manager" },
  user: { name: "Guest Example", email: "guest@example.com", phone: "+92 300 0000000" },
};

test("offer receipt reflects full payment, not only the original advance", () => {
  const receipt = getBookingReceiptDetails(offerBooking, "offer");
  assert.equal(receipt.statusLabel, "Confirmed");
  assert.equal(receipt.total, 25000);
  assert.equal(receipt.paid, 25000);
  assert.equal(receipt.balance, 0);
  assert.ok(receipt.paymentRows.some(([label, value]) => label === "Payment verified by" && value === "Hotel Manager"));
});

test("offer receipt keeps a verified advance separate from the outstanding balance", () => {
  const receipt = getBookingReceiptDetails({
    ...offerBooking,
    paymentStatus: "partial",
    totalAmount: 30000,
    advanceAmount: 6000,
  }, "offer");
  assert.equal(receipt.paid, 6000);
  assert.equal(receipt.balance, 24000);
});

test("experience receipt includes approved status and recorded payment", () => {
  const receipt = getBookingReceiptDetails({
    reference: "SB-RECEIPT-01",
    status: "approved",
    serviceName: "Private Dining",
    date: "2026-12-01",
    startTime: "19:00",
    endTime: "21:00",
    guests: 2,
    totalAmount: 12000,
    paidAmount: 12000,
    paymentStatus: "paid",
    paymentMethodLabel: "Debit / credit card",
    guest: { user: { name: "Guest Example", email: "guest@example.com" } },
  }, "experience");
  assert.equal(receipt.statusLabel, "Approved");
  assert.equal(receipt.total, 12000);
  assert.equal(receipt.paid, 12000);
  assert.equal(receipt.balance, 0);
  assert.ok(receipt.reservationRows.some(([label, value]) => label === "Experience" && value === "Private Dining"));
});
