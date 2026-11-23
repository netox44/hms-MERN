const Reservation = require("../models/Reservation");
const Room = require("../models/Room");
const Bill = require("../models/Bill");
const Guest = require("../models/Guest");
const Feedback = require("../models/Feedback");
const { buildDemandForecast } = require("../utils/demandForecast");

const getDashboardReport = async (req, res) => {
    try {
        const [
            totalRooms,
            totalGuests,
            totalReservations,
            totalBills,
            revenueResult,
            occupiedRooms,
            availableRooms,
            cleaningRooms,
            maintenanceRooms,
            feedbackResult
        ] = await Promise.all([
            Room.countDocuments({ isActive: { $ne: false } }),
            Guest.countDocuments(),
            Reservation.countDocuments(),
            Bill.countDocuments(),

            Bill.aggregate([
                {
                    $group: {
                        _id: null,
                        totalRevenue: { $sum: "$totalAmount" },
                        totalPaid: { $sum: "$paidAmount" }
                    }
                }
            ]),

            Room.countDocuments({ isActive: { $ne: false }, status: "occupied" }),
            Room.countDocuments({ isActive: { $ne: false }, status: "available" }),
            Room.countDocuments({ isActive: { $ne: false }, status: "cleaning" }),
            Room.countDocuments({ isActive: { $ne: false }, status: "maintenance" }),

            Feedback.aggregate([
                {
                    $group: {
                        _id: null,
                        averageRating: { $avg: "$rating" },
                        totalFeedback: { $sum: 1 }
                    }
                }
            ])
        ]);

        const revenue = revenueResult[0] || {
            totalRevenue: 0,
            totalPaid: 0
        };

        const feedback = feedbackResult[0] || {
            averageRating: 0,
            totalFeedback: 0
        };

        const occupancyRate =
            totalRooms > 0
                ? Number(((occupiedRooms / totalRooms) * 100).toFixed(2))
                : 0;

        res.json({
            success: true,
            report: {
                rooms: {
                    total: totalRooms,
                    occupied: occupiedRooms,
                    available: availableRooms,
                    cleaning: cleaningRooms,
                    maintenance: maintenanceRooms,
                    occupancyRate
                },

                guests: {
                    total: totalGuests
                },

                reservations: {
                    total: totalReservations
                },

                billing: {
                    totalBills,
                    totalRevenue: revenue.totalRevenue || 0,
                    totalPaid: revenue.totalPaid || 0,
                    outstanding:
                        (revenue.totalRevenue || 0) -
                        (revenue.totalPaid || 0)
                },

                feedback: {
                    total: feedback.totalFeedback,
                    averageRating:
                        Number((feedback.averageRating || 0).toFixed(2))
                }
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to generate dashboard report.",
            error: error.message
        });
    }
};

const getRevenueReport = async (req, res) => {
    try {
        const revenue = await Bill.aggregate([
            {
                $group: {
                    _id: {
                        year: { $year: "$createdAt" },
                        month: { $month: "$createdAt" }
                    },
                    revenue: { $sum: "$totalAmount" },
                    paid: { $sum: "$paidAmount" }
                }
            },
            {
                $sort: {
                    "_id.year": 1,
                    "_id.month": 1
                }
            }
        ]);

        res.json({
            success: true,
            revenue
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to generate revenue report.",
            error: error.message
        });
    }
};

const getOccupancyReport = async (req, res) => {
    try {
        const activeRoomFilter = { isActive: { $ne: false } };
        const totalRooms = await Room.countDocuments(activeRoomFilter);

        const occupied = await Room.countDocuments({ ...activeRoomFilter, status: "occupied" });
        const available = await Room.countDocuments({ ...activeRoomFilter, status: "available" });
        const cleaning = await Room.countDocuments({ ...activeRoomFilter, status: "cleaning" });
        const maintenance = await Room.countDocuments({ ...activeRoomFilter, status: "maintenance" });

        const occupancyRate =
            totalRooms > 0
                ? Number(((occupied / totalRooms) * 100).toFixed(2))
                : 0;

        res.json({
            success: true,
            occupancy: {
                totalRooms,
                occupied,
                available,
                cleaning,
                maintenance,
                occupancyRate
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to generate occupancy report.",
            error: error.message
        });
    }
};

const getDemandForecast = async (req, res) => {
    try {
        const daysValue = Number.parseInt(req.query.days || "30", 10);
        if (!Number.isInteger(daysValue) || daysValue < 1 || daysValue > 60) {
            return res.status(400).json({ success: false, message: "Forecast window must be between 1 and 60 days." });
        }

        const start = new Date();
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(start.getTime() + daysValue * 86400000);
        const [rooms, reservations] = await Promise.all([
            Room.find({ isActive: { $ne: false } }).select("pricePerNight").lean(),
            Reservation.find({
                status: { $in: ["confirmed", "checked-in"] },
                checkInDate: { $lt: end },
                checkOutDate: { $gt: start },
            }).select("room checkInDate checkOutDate status").lean(),
        ]);

        const averageNightlyRate = rooms.length
            ? rooms.reduce((sum, room) => sum + Math.max(0, Number(room.pricePerNight) || 0), 0) / rooms.length
            : 0;
        const demand = buildDemandForecast({
            now: start,
            days: daysValue,
            totalRooms: rooms.length,
            reservations,
            averageNightlyRate,
        });

        return res.json({ success: true, demand });
    } catch (error) {
        console.error("Demand forecast error:", error.message);
        return res.status(500).json({ success: false, message: "Failed to generate the booking-pace projection." });
    }
};

module.exports = {
    getDashboardReport,
    getRevenueReport,
    getOccupancyReport,
    getDemandForecast,
};