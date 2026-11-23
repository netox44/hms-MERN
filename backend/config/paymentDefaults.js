

const PAYMENT_METHODS = [
  {
    code: "easypaisa",
    label: "Easypaisa",
    description:
      "Pay securely from your Easypaisa mobile wallet. You will confirm the amount with your wallet PIN.",
    enabled: true,
  },
  {
    code: "jazzcash",
    label: "JazzCash",
    description:
      "Pay securely from your JazzCash mobile wallet. You will confirm the amount with your wallet PIN.",
    enabled: true,
  },
  {
    code: "card",
    label: "Debit / Credit Card",
    description:
      "Visa, Mastercard and UnionPay debit or credit cards are accepted. Details are encrypted in transit.",
    enabled: true,
  },
  {
    code: "cash",
    label: "Pay at the hotel",
    description: "Settle your balance with the reception team during your stay.",
    enabled: false,
  },
  {
    code: "bank_transfer",
    label: "Bank transfer",
    description: "Transfer the requested amount to the hotel account shown below.",
    enabled: false,
  },
];


const PAYMENT_PLANS = [
  {
    code: "advance_25",
    label: "25% advance payment",
    description: "Pay 25% of your stay now to confirm the reservation; settle the rest at the hotel.",
    depositPercentage: 25,
    enabled: true,
  },
  {
    code: "advance_50",
    label: "50% advance payment",
    description: "Pay half of your stay now to confirm the reservation; settle the rest at the hotel.",
    depositPercentage: 50,
    enabled: true,
  },
  {
    code: "advance_100",
    label: "100% full payment",
    description: "Pay the entire stay now — nothing left to settle at the hotel.",
    depositPercentage: 100,
    enabled: true,
  },
  {
    code: "pay_at_hotel",
    label: "Pay at the hotel",
    description: "Settle the confirmed balance with the hotel team.",
    depositPercentage: 0,
    enabled: false,
  },
  {
    code: "full_prepayment",
    label: "Full advance payment",
    description: "Settle the confirmed reservation amount before arrival.",
    depositPercentage: 100,
    enabled: false,
  },
];

const PAYMENT_DETAILS = {
  accountTitle: "",
  bankName: "",
  accountNumber: "",
  iban: "",
  branch: "",
  swiftCode: "",
  currency: "PKR",
  instructions: "",
  qrImage: "",
};


const WALLET_METHOD_CODES = ["easypaisa", "jazzcash"];

module.exports = { PAYMENT_METHODS, PAYMENT_PLANS, PAYMENT_DETAILS, WALLET_METHOD_CODES };
