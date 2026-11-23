const PAYMENT_METHODS = new Set(["cash", "card", "bank_transfer", "easypaisa", "jazzcash"]);
const cleanReference = (value) => typeof value === "string" ? value.trim() : "";
const moneyValue = (value, fallback = 0) => {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.round((parsed + Number.EPSILON) * 100) / 100 : NaN;
};
const paymentInputError = ({ paymentMethod, paymentReference, cardLast4, paidAmount, previousPaid = 0 }) => {
  if (paymentMethod !== undefined && !PAYMENT_METHODS.has(paymentMethod)) return "Choose a valid payment method.";
  if (paymentReference !== undefined && (typeof paymentReference !== "string" || paymentReference.length > 120)) return "Payment reference must be 120 characters or fewer.";
  if (cardLast4 !== undefined && cardLast4 !== "" && !/^\d{4}$/.test(String(cardLast4))) return "Card payment records may contain only the last four digits.";
  if (paidAmount > previousPaid && paymentMethod === "card" && !/^\d{4}$/.test(String(cardLast4 || ""))) return "Enter the last four digits of the card used at reception.";
  if (paidAmount > previousPaid && ["card", "bank_transfer"].includes(paymentMethod) && !cleanReference(paymentReference)) return "Enter the payment receipt or bank transaction reference.";
  if (paidAmount > previousPaid && ["easypaisa", "jazzcash"].includes(paymentMethod) && !cleanReference(paymentReference)) return "Enter the wallet transaction ID (TID) shown in your mobile app.";
  if (paidAmount > previousPaid && !PAYMENT_METHODS.has(paymentMethod)) return "Choose the payment method used to collect this payment.";
  return "";
};
const calculatePaymentBalance = ({ currentPaid, paymentAmount, totalAmount }) => {
  const paid = moneyValue(currentPaid);
  const incoming = moneyValue(paymentAmount);
  const total = moneyValue(totalAmount);
  if (![paid, incoming, total].every(Number.isFinite) || paid < 0 || incoming <= 0 || total < 0) {
    throw new RangeError("Enter a valid payment amount greater than zero.");
  }
  const remaining = moneyValue(total - paid);
  if (incoming > remaining) throw new RangeError("Payment cannot be greater than the remaining bill balance.");
  const nextPaid = moneyValue(paid + incoming);
  return {
    previousPaid: paid,
    paymentAmount: incoming,
    paidAmount: nextPaid,
    remainingAmount: moneyValue(Math.max(0, total - nextPaid)),
    paymentStatus: nextPaid >= total && total > 0 ? "paid" : nextPaid > 0 ? "partial" : "unpaid",
  };
};
module.exports = { PAYMENT_METHODS, cleanReference, moneyValue, paymentInputError, calculatePaymentBalance };
