const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const HotelPackage = require("../models/HotelPackage");
const OfferBooking = require("../models/OfferBooking");

test("hotel offers default to all signed-in guests and accept room-only access", async () => {
  const sharedOffer = new HotelPackage({ name: "Seasonal Escape", slug: "seasonal-escape", price: 25000 });
  assert.equal(sharedOffer.audienceAccess, "all");
  await assert.doesNotReject(sharedOffer.validate());

  const roomGuestOffer = new HotelPackage({
    name: "Resident Wellness", slug: "resident-wellness", price: 8000, audienceAccess: "room-guests",
  });
  await assert.doesNotReject(roomGuestOffer.validate());

  const invalidOffer = new HotelPackage({
    name: "Invalid Access", slug: "invalid-access", price: 1000, audienceAccess: "members-only",
  });
  await assert.rejects(invalidOffer.validate(), (error) => Boolean(error.errors?.audienceAccess));
});

test("offer bookings default to unpaid until staff verifies an advance", async () => {
  const booking = new OfferBooking({
    reference: "OF-TEST-00001",
    guest: new mongoose.Types.ObjectId(),
    user: new mongoose.Types.ObjectId(),
    offer: new mongoose.Types.ObjectId(),
    offerName: "Resident Wellness",
    offerSlug: "resident-wellness",
    checkInDate: new Date("2026-12-01T12:00:00.000Z"),
    checkOutDate: new Date("2026-12-02T12:00:00.000Z"),
    guests: 2,
    nights: 1,
    unitPrice: 8000,
    totalAmount: 8000,
  });

  assert.equal(booking.advanceStatus, "none");
  assert.equal(booking.paymentStatus, "unpaid");
  assert.equal(booking.advanceReference, "");
  await assert.doesNotReject(booking.validate());
});
