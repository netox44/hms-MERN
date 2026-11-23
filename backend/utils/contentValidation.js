const HOTEL_FIELDS = ["name", "shortName", "tagline", "descriptor", "established", "story", "address", "locality", "phone", "phoneHref", "email", "pressEmail", "checkIn", "checkOut"];
const IMAGE_FIELDS = ["exterior", "exteriorAlt", "courtyard", "lobby", "lobbyAlt", "garden", "gardenAlt", "pool", "poolAlt", "poolDetail", "dining", "diningAlt", "terrace", "spa", "spaAlt", "spaDetail", "arrival", "verandah", "path", "details", "galleryRoomWide", "galleryRoomDetail", "galleryRoomAtmosphere", "galleryDiningInterior", "galleryWellnessActivity"];
const PAYMENT_METHOD_CODES = ["cash", "card", "bank_transfer", "easypaisa", "jazzcash"];
const PAYMENT_DETAIL_FIELDS = ["accountTitle", "bankName", "accountNumber", "iban", "branch", "swiftCode", "currency", "instructions", "qrImage"];

const plain = (value) => value && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const clean = (value, max = 4000) => {
  if (typeof value !== "string" || value.length > max) throw new Error("Text exceeds its permitted length or has an invalid type.");
  return value.trim();
};
const secureUrl = (value) => {
  if (!value) return "";
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error("Please provide a valid HTTPS image address."); }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Images and social links must use a public HTTPS address.");
  return parsed.href;
};

function validateContent(input) {
  if (!plain(input)) throw new Error("Invalid content object.");
  const out = {};
  const allowedSections = ["hotel", "images", "copy", "gallery", "houseRules", "paymentMethods", "paymentPlans", "paymentDetails", "taxSettings"];
  for (const key of Object.keys(input)) if (!allowedSections.includes(key)) throw new Error("Unknown content section.");

  if (input.hotel !== undefined) {
    if (!plain(input.hotel)) throw new Error("Invalid hotel settings.");
    out.hotel = {};
    for (const key of HOTEL_FIELDS) if (input.hotel[key] !== undefined) out.hotel[key] = clean(input.hotel[key], key === "story" ? 6000 : 300);
    for (const field of ["email", "pressEmail"]) if (out.hotel[field] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.hotel[field])) throw new Error("Invalid email address.");
    if (input.hotel.social !== undefined) {
      if (!Array.isArray(input.hotel.social) || input.hotel.social.length > 8) throw new Error("Up to eight social links are allowed.");
      out.hotel.social = input.hotel.social.map((item) => ({ label: clean(item.label, 60), href: secureUrl(clean(item.href, 2000)) }));
    }
    if (input.hotel.coordinates !== undefined) {
      const coordinates = input.hotel.coordinates;
      if (coordinates !== null && (!Array.isArray(coordinates) || coordinates.length !== 2 || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1]) || Math.abs(coordinates[0]) > 90 || Math.abs(coordinates[1]) > 180)) throw new Error("Invalid latitude/longitude.");
      out.hotel.coordinates = coordinates;
    }
  }

  if (input.images !== undefined) {
    if (!plain(input.images)) throw new Error("Invalid image settings.");
    out.images = {};
    for (const [key, value] of Object.entries(input.images)) {
      if (!IMAGE_FIELDS.includes(key)) throw new Error("Unknown image position.");
      out.images[key] = secureUrl(clean(value, 2000));
    }
  }

  if (input.copy !== undefined) {
    if (!plain(input.copy) || Object.keys(input.copy).length > 2500) throw new Error("Invalid page copy.");
    out.copy = {};
    for (const [key, value] of Object.entries(input.copy)) {
      if (!/^[a-zA-Z0-9_.-]{1,140}$/.test(key) || ["__proto__", "constructor", "prototype"].includes(key)) throw new Error("Invalid text key.");
      out.copy[key] = clean(value, 10000);
    }
  }

  if (input.gallery !== undefined) {
    if (!Array.isArray(input.gallery) || input.gallery.length > 200) throw new Error("Too many gallery images.");
    out.gallery = input.gallery.map((item) => ({ src: secureUrl(clean(item.src, 2000)), title: clean(item.title, 180), category: clean(item.category, 60), tall: !!item.tall }));
  }

  if (input.houseRules !== undefined) {
    if (!Array.isArray(input.houseRules) || input.houseRules.length > 30) throw new Error("Invalid house rules.");
    out.houseRules = input.houseRules.map((item) => {
      if (!Array.isArray(item) || item.length !== 2) throw new Error("Invalid house rule.");
      return [clean(item[0], 120), clean(item[1], 1500)];
    });
  }

  if (input.paymentDetails !== undefined) {
    if (!plain(input.paymentDetails)) throw new Error("Invalid bank transfer details.");
    for (const key of Object.keys(input.paymentDetails)) if (!PAYMENT_DETAIL_FIELDS.includes(key)) throw new Error("Unknown bank transfer detail.");
    const details = input.paymentDetails;
    out.paymentDetails = {
      accountTitle: clean(details.accountTitle ?? "", 120),
      bankName: clean(details.bankName ?? "", 100),
      accountNumber: clean(details.accountNumber ?? "", 60),
      iban: clean(details.iban ?? "", 40).replace(/\s+/g, "").toUpperCase(),
      branch: clean(details.branch ?? "", 100),
      swiftCode: clean(details.swiftCode ?? "", 20).replace(/\s+/g, "").toUpperCase(),
      currency: clean(details.currency ?? "PKR", 8).toUpperCase(),
      instructions: clean(details.instructions ?? "", 1000),
      qrImage: secureUrl(clean(details.qrImage ?? "", 2000)),
    };
    if (out.paymentDetails.accountNumber && !/^[A-Za-z0-9 -]{5,60}$/.test(out.paymentDetails.accountNumber)) throw new Error("Account number must contain 5–60 letters or digits.");
    if (out.paymentDetails.iban && !/^[A-Z]{2}[0-9A-Z]{13,32}$/.test(out.paymentDetails.iban)) throw new Error("Please check the IBAN format.");
    if (out.paymentDetails.swiftCode && !/^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(out.paymentDetails.swiftCode)) throw new Error("SWIFT/BIC must contain 8 or 11 letters and digits.");
    if (!/^[A-Z]{3}$/.test(out.paymentDetails.currency)) throw new Error("Currency must be a three-letter code, such as PKR.");
  }

  if (input.paymentMethods !== undefined) {
    if (!Array.isArray(input.paymentMethods) || input.paymentMethods.length < 1 || input.paymentMethods.length > PAYMENT_METHOD_CODES.length) throw new Error("Configure between one and five supported payment methods.");
    const seen = new Set();
    out.paymentMethods = input.paymentMethods.map((item) => {
      if (!plain(item) || !PAYMENT_METHOD_CODES.includes(item.code) || seen.has(item.code)) throw new Error("Invalid or duplicate payment method.");
      seen.add(item.code);
      if (typeof item.enabled !== "boolean") throw new Error("Payment method availability must be enabled or disabled.");
      const label = clean(item.label, 80);
      if (!label) throw new Error("Every payment method needs a display name.");
      return { code: item.code, label, description: clean(item.description, 240), enabled: item.enabled };
    });
    if (!out.paymentMethods.some((item) => item.enabled)) throw new Error("At least one payment method must remain enabled.");
  }

  if (input.paymentPlans !== undefined) {
    if (!Array.isArray(input.paymentPlans) || input.paymentPlans.length < 1 || input.paymentPlans.length > 12) throw new Error("Configure between one and twelve payment plans.");
    const seen = new Set();
    out.paymentPlans = input.paymentPlans.map((item) => {
      if (!plain(item) || typeof item.code !== "string" || !/^[a-z0-9_-]{2,48}$/.test(item.code) || seen.has(item.code)) throw new Error("Invalid or duplicate payment plan.");
      seen.add(item.code);
      if (typeof item.enabled !== "boolean") throw new Error("Payment plan availability must be enabled or disabled.");
      const depositPercentage = Number(item.depositPercentage);
      if (!Number.isFinite(depositPercentage) || depositPercentage < 0 || depositPercentage > 100) throw new Error("A payment plan deposit must be between 0 and 100 percent.");
      const label = clean(item.label, 80);
      if (!label) throw new Error("Every payment plan needs a display name.");
      return { code: item.code, label, description: clean(item.description, 240), depositPercentage, enabled: item.enabled };
    });
    if (!out.paymentPlans.some((item) => item.enabled)) throw new Error("At least one payment plan must remain enabled.");
  }


  if (input.taxSettings !== undefined) {
    if (!plain(input.taxSettings)) throw new Error("Invalid tax settings.");
    for (const key of Object.keys(input.taxSettings)) {
      if (!["enabled", "ratePercent"].includes(key)) throw new Error("Unknown tax setting.");
    }
    const enabled = input.taxSettings.enabled;
    const ratePercent = Number(input.taxSettings.ratePercent);
    if (typeof enabled !== "boolean") throw new Error("Tax status must be enabled or disabled.");
    if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 30) {
      throw new Error("Tax rate must be between 0 and 30 percent.");
    }
    out.taxSettings = { enabled, ratePercent };
  }

  const finalMethods = out.paymentMethods ?? input.paymentMethods;
  if (Array.isArray(finalMethods) && finalMethods.some((method) => method.code === "bank_transfer" && method.enabled)) {
    const bank = out.paymentDetails;
    if (!bank || !bank.bankName || !bank.accountTitle || (!bank.accountNumber && !bank.iban)) {
      throw new Error("Add the bank name, account holder and account number or IBAN before enabling bank transfer.");
    }
  }

  return out;
}

module.exports = { validateContent, IMAGE_FIELDS, HOTEL_FIELDS, PAYMENT_METHOD_CODES, PAYMENT_DETAIL_FIELDS };
