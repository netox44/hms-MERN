const ACTIVE_RESERVATION_STATUSES = new Set(["confirmed", "checked-in"]);


function buildDemandForecast({ now = new Date(), days = 30, totalRooms = 0, reservations = [], averageNightlyRate = 0 }) {
  const safeDays = Math.max(1, Math.min(60, Math.trunc(Number(days) || 30)));
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const rooms = Math.max(0, Math.trunc(Number(totalRooms) || 0));
  const nightlyRate = Math.max(0, Number(averageNightlyRate) || 0);

  const normalizedReservations = reservations.filter((reservation) => {
    if (!ACTIVE_RESERVATION_STATUSES.has(reservation.status)) return false;
    const checkIn = new Date(reservation.checkInDate);
    const checkOut = new Date(reservation.checkOutDate);
    return Number.isFinite(checkIn.getTime()) && Number.isFinite(checkOut.getTime()) && checkOut > checkIn;
  });

  const forecast = Array.from({ length: safeDays }, (_, offset) => {
    const dayStart = new Date(start.getTime() + offset * 86400000);
    const dayEnd = new Date(dayStart.getTime() + 86400000);
    const bookedRoomIds = new Set();

    for (const reservation of normalizedReservations) {
      const checkIn = new Date(reservation.checkInDate);
      const checkOut = new Date(reservation.checkOutDate);
      if (checkIn < dayEnd && checkOut > dayStart && reservation.room) {
        bookedRoomIds.add(String(reservation.room._id || reservation.room));
      }
    }

    const bookedRooms = Math.min(rooms, bookedRoomIds.size);
    const occupancyPercent = rooms > 0 ? Number(((bookedRooms / rooms) * 100).toFixed(1)) : 0;
    
    const suggestedAdjustmentPercent = occupancyPercent >= 85 ? 10 : occupancyPercent >= 65 ? 5 : occupancyPercent < 25 ? -5 : 0;
    const suggestedAverageRate = nightlyRate > 0
      ? Number((nightlyRate * (1 + suggestedAdjustmentPercent / 100)).toFixed(2))
      : null;

    return {
      date: dayStart.toISOString().slice(0, 10),
      bookedRooms,
      totalRooms: rooms,
      occupancyPercent,
      suggestedAdjustmentPercent,
      suggestedAverageRate,
    };
  });

  return {
    basis: "confirmed and checked-in reservations already recorded in the system",
    method: "booked-occupancy projection; not an external-demand or machine-learning forecast",
    averageCurrentNightlyRate: nightlyRate,
    forecast,
  };
}

module.exports = { buildDemandForecast };
