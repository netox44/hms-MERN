const test = require("node:test");
const assert = require("node:assert/strict");
const { buildDemandForecast } = require("../utils/demandForecast");

test("demand forecast counts confirmed room nights and ignores pending or cancelled stays", () => {
  const now = new Date("2026-11-11T00:00:00.000Z");
  const result = buildDemandForecast({
    now,
    days: 2,
    totalRooms: 4,
    averageNightlyRate: 10000,
    reservations: [
      { room: "room-1", status: "confirmed", checkInDate: "2026-11-11T14:00:00Z", checkOutDate: "2026-11-12T10:00:00Z" },
      { room: "room-2", status: "checked-in", checkInDate: "2026-11-10T14:00:00Z", checkOutDate: "2026-11-12T10:00:00Z" },
      { room: "room-3", status: "cancelled", checkInDate: "2026-11-11T14:00:00Z", checkOutDate: "2026-11-13T10:00:00Z" },
      { room: "room-4", status: "pending", checkInDate: "2026-11-11T14:00:00Z", checkOutDate: "2026-11-13T10:00:00Z" },
    ],
  });

  assert.equal(result.forecast.length, 2);
  assert.equal(result.forecast[0].bookedRooms, 2);
  assert.equal(result.forecast[0].occupancyPercent, 50);
  assert.equal(result.forecast[0].suggestedAdjustmentPercent, 0);
  assert.equal(result.forecast[1].bookedRooms, 2);
});

test("demand forecast applies conservative pricing guidance without changing source rates", () => {
  const result = buildDemandForecast({
    now: new Date("2026-11-11T00:00:00Z"),
    days: 1,
    totalRooms: 2,
    averageNightlyRate: 8000,
    reservations: [
      { room: "1", status: "confirmed", checkInDate: "2026-11-11T00:00:00Z", checkOutDate: "2026-11-12T00:00:00Z" },
      { room: "2", status: "confirmed", checkInDate: "2026-11-11T00:00:00Z", checkOutDate: "2026-11-12T00:00:00Z" },
    ],
  });

  assert.equal(result.forecast[0].occupancyPercent, 100);
  assert.equal(result.forecast[0].suggestedAdjustmentPercent, 10);
  assert.equal(result.forecast[0].suggestedAverageRate, 8800);
  assert.equal(result.averageCurrentNightlyRate, 8000);
});

test("demand forecast validates the output window and handles an empty inventory", () => {
  const result = buildDemandForecast({ now: new Date("2026-11-11T00:00:00Z"), days: 100, totalRooms: 0 });
  assert.equal(result.forecast.length, 60);
  assert.equal(result.forecast[0].occupancyPercent, 0);
  assert.equal(result.forecast[0].suggestedAverageRate, null);
});
