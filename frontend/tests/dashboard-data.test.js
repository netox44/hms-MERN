import test from "node:test";
import assert from "node:assert/strict";
import { readRows, isToday, calculateOccupancy } from "../src/utils/dashboardData.js";

test("dashboard arrays load from service data and nested legacy envelopes", () => {
  const rows = [{ _id: "one" }];
  assert.deepEqual(readRows({ reservations: rows }, "reservations"), rows);
  assert.deepEqual(readRows({ data: { reservations: rows } }, "reservations"), rows);
  assert.deepEqual(readRows({ data: rows }, "reservations"), rows);
  assert.deepEqual(readRows({ value: { invoices: rows } }, "invoices"), rows);
  assert.deepEqual(readRows({ items: rows }, "rows"), rows);
});

test("missing dashboard collections safely resolve to an empty array", () => {
  assert.deepEqual(readRows({ reservations: null }, "reservations"), []);
  assert.deepEqual(readRows(null, "rooms"), []);
});

test("today comparison handles local calendar days and invalid dates", () => {
  const now = new Date(2026, 10, 10, 15, 30);
  assert.equal(isToday(new Date(2026, 10, 10, 1), now), true);
  assert.equal(isToday(new Date(2026, 10, 9, 23, 59), now), false);
  assert.equal(isToday("not-a-date", now), false);
});

test("occupancy counts occupied active rooms, not rooms under maintenance", () => {
  assert.equal(calculateOccupancy([]), 0);
  assert.equal(calculateOccupancy([
    { status: "occupied" },
    { status: "maintenance" },
    { status: "available" },
  ]), 33.3);
  assert.equal(calculateOccupancy([
    { status: "occupied" },
    { status: "occupied", isActive: false },
    { status: "available" },
  ]), 50);
});
