import hotelImages from "../config/images";

export const hotel = {
  name: "The Grandelle",
  shortName: "Grandelle",
  tagline: "A quiet kind of grandeur",
  descriptor: "Hotel & Guest Experience",
  established: "",
  story: "The Grandelle is a place to pause, settle in and enjoy thoughtful hospitality. Room inventory, rates and guest services are maintained by the hotel team.",
  address: "Karachi, Pakistan",
  locality: "Karachi, Pakistan",
  phone: "",
  phoneHref: "",
  email: "",
  pressEmail: "",
  checkIn: "Confirm with reservations",
  checkOut: "Confirm with reservations",
  coordinates: null,
  social: [],
};



export const images = hotelImages;



export const gallery = [
  { src: images.exterior, category: "The House", title: "Hotel exterior", tall: true },
  { src: images.pool, category: "Gardens & Pool", title: "Outdoor pool setting" },
  { src: images.galleryRoomWide, category: "Rooms", title: "Illustrative room interior" },
  { src: images.dining, category: "Dining", title: "Dining setting" },
  { src: images.garden, category: "Gardens & Pool", title: "Landscaped outdoor space" },
  { src: images.spa, category: "Wellness", title: "Wellness setting" },
  { src: images.galleryRoomDetail, category: "Rooms", title: "Illustrative guest room" },
  { src: images.terrace, category: "Dining", title: "Restaurant terrace" },
  { src: images.courtyard, category: "The House", title: "Courtyard setting", tall: true },
  { src: images.poolDetail, category: "Gardens & Pool", title: "Water and stone detail" },
  { src: images.spaAlt, category: "Wellness", title: "Treatment room inspiration" },
  { src: images.arrival, category: "The House", title: "Arrival inspiration" },
  { src: images.galleryRoomAtmosphere, category: "Rooms", title: "Guest room detail" },
  { src: images.galleryDiningInterior, category: "Dining", title: "Restaurant interior" },
  { src: images.galleryWellnessActivity, category: "Wellness", title: "Wellness activity inspiration" },
  { src: images.path, category: "The House", title: "Garden path inspiration" },
];

export const houseRules = [
  ["Arrival", "Arrival and departure times are confirmed with each reservation."],
  ["Occupancy", "Room capacity and permitted guest numbers are shown with each live room listing."],
  ["Special requests", "Share accessibility, dietary and other requests with the hotel before arrival."],
  ["Changes", "Modification and cancellation conditions depend on the terms attached to each reservation."],
];






export const paymentMethods = [
  { code: "easypaisa", label: "Easypaisa", description: "Pay securely from your Easypaisa mobile wallet. You will confirm the amount with your wallet PIN.", enabled: true },
  { code: "jazzcash", label: "JazzCash", description: "Pay securely from your JazzCash mobile wallet. You will confirm the amount with your wallet PIN.", enabled: true },
  { code: "card", label: "Debit / Credit Card", description: "Visa, Mastercard and UnionPay debit or credit cards are accepted. Details are encrypted in transit.", enabled: true },
  { code: "cash", label: "Pay at the hotel", description: "Settle your balance with the reception team during your stay.", enabled: false },
  { code: "bank_transfer", label: "Bank transfer", description: "Transfer the requested amount to the hotel account shown below.", enabled: false },
];

export const paymentDetails = {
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

export const paymentPlans = [
  { code: "advance_25", label: "25% advance payment", description: "Pay 25% of your stay now to confirm the reservation; settle the rest at the hotel.", depositPercentage: 25, enabled: true },
  { code: "advance_50", label: "50% advance payment", description: "Pay half of your stay now to confirm the reservation; settle the rest at the hotel.", depositPercentage: 50, enabled: true },
  { code: "advance_100", label: "100% full payment", description: "Pay the entire stay now — nothing left to settle at the hotel.", depositPercentage: 100, enabled: true },
  { code: "pay_at_hotel", label: "Pay at the hotel", description: "Settle the confirmed balance directly with the front desk.", depositPercentage: 0, enabled: false },
  { code: "full_prepayment", label: "Full advance payment", description: "Settle the confirmed reservation amount before arrival.", depositPercentage: 100, enabled: false },
];
