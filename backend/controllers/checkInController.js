const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");

const CheckIn = require("../models/CheckIn");
const Reservation = require("../models/Reservation");
const Room = require("../models/Room");
const Guest = require("../models/Guest");
const Bill = require("../models/Bill");



const createCheckIn = async (req, res) => {
    try {
        const {
            reservationId,
            identityVerified,
            notes
        } = req.body;

        
        
        

        if (!reservationId) {
            return res.status(400).json({
                success: false,
                message: "Reservation ID is required."
            });
        }

      

        const reservation = await Reservation.findById(
            reservationId
        );

        if (!reservation) {
            return res.status(404).json({
                success: false,
                message: "Reservation not found."
            });
        }

        
        const checkInRoom = await Room.findById(reservation.room).select("roomNumber");

      

        if (reservation.status !== "confirmed") {
            return res.status(400).json({
                success: false,
                message:
                    "Only confirmed reservations can be checked in."
            });
        }


        if (identityVerified !== true) {
            return res.status(400).json({
                success: false,
                message:
                    "Guest identity must be verified before check-in."
            });
        }

        
        const existingCheckIn = await CheckIn.findOne({
            reservation: reservationId
        });

        if (existingCheckIn) {
            return res.status(400).json({
                success: false,
                message: "Guest is already checked in."
            });
        }

       

        const bill = await Bill.findOne({
            reservation: reservationId
        });

     

        if (!bill) {
            return res.status(400).json({
                success: false,
                message:
                    "Guest cannot check in because no bill exists. Please create the bill and complete payment first."
            });
        }

      
        const totalAmount = Number(
            bill.totalAmount || 0
        );

        const paidAmount = Number(
            bill.paidAmount || 0
        );

        const remainingAmount = Math.max(
            totalAmount - paidAmount,
            0
        );

       
        if (
            bill.paymentStatus !== "paid" ||
            paidAmount < totalAmount ||
            remainingAmount > 0
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Guest cannot check in until the bill is fully paid.",
                billing: {
                    totalAmount,
                    paidAmount,
                    remainingAmount,
                    paymentStatus:
                        bill.paymentStatus
                }
            });
        }

   

        if (!bill.paymentMethod) {
            return res.status(400).json({
                success: false,
                message:
                    "Payment method is required before check-in."
            });
        }

       

        const checkIn = await CheckIn.create({
            reservation: reservation._id,
            guest: reservation.guest,
            room: reservation.room,
            identityVerified: true,
            notes: notes || "",
            checkedInBy: req.user._id
        });

       
        reservation.status = "checked-in";

        await reservation.save();

        

        await Room.findByIdAndUpdate(
            reservation.room,
            {
                status: "occupied"
            }
        );

        

        const guest = await Guest.findById(
            reservation.guest
        );

        if (guest && guest.user) {
            const checkInNote = String(notes || "").trim();

            await createNotification({
                user: guest.user,
                title: "Check-in Completed",
                message: checkInNote
                    ? `Your check-in has been completed successfully. Note from the front desk: ${checkInNote} Enjoy your stay at The Grandelle.`
                    : "Your check-in has been completed successfully. Enjoy your stay at The Grandelle.",
                type: "check-in",
                relatedId: reservation._id
            });
        }

        await notifyUsersByRoles({
            roles: ["admin", "manager", "receptionist"],
            title: "Guest Checked In",
            message: `Guest check-in completed for Room ${checkInRoom?.roomNumber || "assigned room"}.`,
            type: "check-in",
            relatedId: reservation._id,
            excludeUserId: req.user._id
        });

        

        const populatedCheckIn =
            await CheckIn.findById(checkIn._id)
                .populate({ path: "guest", populate: { path: "user", select: "name email" } })
                .populate("room")
                .populate("reservation");

   

        return res.status(201).json({
            success: true,
            message:
                "Guest checked in successfully. Billing is fully paid.",
            checkIn: populatedCheckIn
        });

    } catch (error) {
        console.error(
            "Create check-in error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to check in guest.",
            error: error.message
        });
    }
};



const getCheckInByReservation = async (
    req,
    res
) => {
    try {
        const checkIn =
            await CheckIn.findOne({
                reservation:
                    req.params.reservationId
            })
                .populate({ path: "guest", populate: { path: "user", select: "name email" } })
                .populate("room")
                .populate("reservation");

        if (!checkIn) {
            return res.status(404).json({
                success: false,
                message:
                    "Check-in record not found."
            });
        }

        return res.json({
            success: true,
            checkIn
        });

    } catch (error) {
        console.error(
            "Get check-in error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to fetch check-in record.",
            error: error.message
        });
    }
};


module.exports = {
    createCheckIn,
    getCheckInByReservation
};