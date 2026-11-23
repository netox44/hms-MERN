const mongoose = require("mongoose");
const { reserveRoom, modifyBooking } = require("../services/bookingService");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");

const Reservation = require("../models/Reservation");
const Guest = require("../models/Guest");
const Room = require("../models/Room");
const Bill = require("../models/Bill");
const CheckIn = require("../models/CheckIn");
const CheckOut = require("../models/CheckOut");
const { resolvePaymentPreferences } = require("../utils/paymentPreferences");








const createReservation = async (req, res) => {
    try {
        const {
            room,
            checkInDate,
            checkOutDate,
            adults,
            children,
            specialRequests,
            paymentMethod,
            paymentPlan,
            
            
            
            
            cardLast4,
            walletLast4
        } = req.body;

        
        
        

        if (!room || !checkInDate || !checkOutDate) {
            return res.status(400).json({
                success: false,
                message:
                    "Room, check-in date and check-out date are required."
            });
        }

        const checkIn = new Date(checkInDate);
        const checkOut = new Date(checkOutDate);

        if (
            Number.isNaN(checkIn.getTime()) ||
            Number.isNaN(checkOut.getTime())
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Please provide valid check-in and check-out dates."
            });
        }

        if (checkOut <= checkIn) {
            return res.status(400).json({
                success: false,
                message:
                    "Check-out date must be after check-in date."
            });
        }

        
        
        

        const guest = await Guest.findOne({
            user: req.user._id
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message:
                    "Guest profile not found. Please create your profile first."
            });
        }

        
        
        

        const guestAdults = Number(adults ?? 1);
        const guestChildren = Number(children ?? 0);
        if (!Number.isInteger(guestAdults) || guestAdults < 1 || guestAdults > 20 ||
            !Number.isInteger(guestChildren) || guestChildren < 0 || guestChildren > 20 ||
            guestAdults + guestChildren > 20) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid guest count. A reservation can include up to 20 guests."
            });
        }

        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        if (checkIn < today) {
            return res.status(400).json({ success: false, message: "Check-in date cannot be in the past." });
        }

        
        
        

        if (!/^[0-9a-fA-F]{24}$/.test(String(room))) {
            return res.status(400).json({
                success: false,
                message: "Select a room from the current hotel inventory."
            });
        }

        const selectedRoom = await Room.findOne({
            _id: room,
            isActive: true
        }).populate({ path: "roomType", match: { isActive: true } });

        
        
        

        if (!selectedRoom) {
            return res.status(404).json({
                success: false,
                message:
                    "No matching room is available in the hotel database."
            });
        }

        
        
        

        if (!selectedRoom.isActive) {
            return res.status(400).json({
                success: false,
                message:
                    "This room is currently inactive."
            });
        }

        if (!selectedRoom.roomType || !selectedRoom.roomType.isActive) {
            return res.status(400).json({ success: false, message: "This room category is no longer bookable." });
        }

        if (guestAdults + guestChildren > Number(selectedRoom.roomType.capacity || 0)) {
            return res.status(400).json({
                success: false,
                message: `This room accommodates up to ${selectedRoom.roomType.capacity} guests. Please select a room with suitable capacity.`
            });
        }

        if (selectedRoom.status !== "available") {
            return res.status(400).json({
                success: false,
                message:
                    `Room ${selectedRoom.roomNumber} is currently ${selectedRoom.status}.`
            });
        }

        
        
        

        

        
        
        

        const nights = Math.ceil(
            (checkOut - checkIn) /
            (1000 * 60 * 60 * 24)
        );

        if (nights <= 0) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid reservation dates."
            });
        }

        
        
        

        const totalAmount =
            nights * selectedRoom.pricePerNight;
        const paymentPreferences = await resolvePaymentPreferences({
            paymentMethod,
            paymentPlan,
            totalAmount,
        });

        
        
        
        
        
        

        const ONLINE_CHANNELS = new Set(["easypaisa", "jazzcash", "card"]);
        const advancePercentage = Number(paymentPreferences.depositPercentage || 0);
        const isOnlineChannel = ONLINE_CHANNELS.has(paymentPreferences.paymentMethodPreference);
        const advanceStatus =
            advancePercentage <= 0 ? "none" : isOnlineChannel ? "paid" : "pending";
        const advanceReference =
            advancePercentage > 0 && isOnlineChannel
                ? `SIM-${Date.now().toString(36).toUpperCase()}-${Math.random()
                      .toString(36)
                      .slice(2, 8)
                      .toUpperCase()}`
                : "";
        const advanceRecord = {
            advanceStatus,
            advanceAmount:
                advancePercentage > 0
                    ? Math.round(totalAmount * advancePercentage) / 100
                    : 0,
            advanceMethod: advancePercentage > 0 ? paymentPreferences.paymentMethodPreference : "",
            advanceMethodLabel:
                advancePercentage > 0 ? paymentPreferences.paymentMethodLabel : "",
            advanceReference,
            advanceCardLast4:
                advancePercentage > 0 && isOnlineChannel &&
                paymentPreferences.paymentMethodPreference === "card" &&
                /^\d{4}$/.test(String(cardLast4 || ""))
                    ? String(cardLast4)
                    : "",
            advanceWalletLast4:
                advancePercentage > 0 && isOnlineChannel &&
                /^\d{4}$/.test(String(walletLast4 || ""))
                    ? String(walletLast4)
                    : "",
            advancePaidAt: advanceStatus === "paid" ? new Date() : null,
            paymentStatus:
                advancePercentage >= 100 && advanceStatus === "paid"
                    ? "paid"
                    : advancePercentage > 0
                        ? "partial"
                        : "unpaid",
        };

        
        
        

        const reservation =
            await reserveRoom({
                guest: guest._id,

                
                
                room: selectedRoom._id,

                checkInDate: checkIn,
                checkOutDate: checkOut,

                adults: guestAdults,
                children: guestChildren,
                specialRequests: typeof specialRequests === "string" ? specialRequests.trim().slice(0, 1200) : "",
                ...paymentPreferences,
                ...advanceRecord,

                totalAmount,

                status: "confirmed"
            }, req.get("Idempotency-Key"));

        
        
        

        
        try { await createNotification({
            user: req.user._id,
            title: "Reservation Confirmed",
            message: `Your reservation for 1 room (Room ${selectedRoom.roomNumber}) has been created successfully.`,
            type: "booking",
            relatedId: reservation._id
        });

        await notifyUsersByRoles({
            roles: ["admin", "manager", "receptionist"],
            title: "New Reservation",
            message: `A new reservation was created for 1 room (Room ${selectedRoom.roomNumber}).${
                advanceRecord.advanceAmount > 0
                    ? ` Advance ${advanceRecord.advanceStatus === "paid" ? "paid" : "requested"}: ${advanceRecord.advanceAmount} PKR via ${advanceRecord.advanceMethodLabel || advanceRecord.advanceMethod}.`
                    : ""
            }`,
            type: "booking",
            relatedId: reservation._id
        });

        } catch (notificationError) { console.error("Post-booking notification failed:", notificationError.message); }

        
        
        

        const populatedReservation =
            await Reservation.findById(
                reservation._id
            )
                .populate({
                    path: "guest",

                    populate: {
                        path: "user",
                        select: "-password"
                    }
                })
                .populate({
                    path: "room",

                    populate: {
                        path: "roomType"
                    }
                });

        
        
        

        return res.status(201).json({
            success: true,

            message:
                "Reservation created successfully.",

            reservation:
                populatedReservation
        });

    } catch (error) {

        if (error.status) return res.status(error.status).json({success:false,message:error.message});

        console.error(
            "Create reservation error:",
            error
        );

        return res.status(500).json({
            success: false,

            message:
                "Failed to create reservation."
        });
    }
};




const getMyReservations = async (req, res) => {
    try {
        const guest = await Guest.findOne({
            user: req.user._id
        });

        if (!guest) {
            return res.status(404).json({
                success: false,
                message:
                    "Guest profile not found."
            });
        }

        const reservations =
            await Reservation.find({
                guest: guest._id
            })
                .populate({
                    path: "room",
                    populate: {
                        path: "roomType"
                    }
                })
                .sort({
                    createdAt: -1
                });

        return res.json({
            success: true,
            count: reservations.length,
            reservations
        });

    } catch (error) {
        console.error(
            "Get my reservations error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to fetch reservations."
        });
    }
};






const getAllReservations = async (req, res) => {
    try {
        const reservations =
            await Reservation.find({})
                .populate({
                    path: "guest",
                    populate: {
                        path: "user",
                        select: "-password"
                    }
                })
                .populate({
                    path: "room",
                    populate: {
                        path: "roomType"
                    }
                })
                .sort({
                    checkInDate: 1
                });

        return res.json({
            success: true,
            count: reservations.length,
            reservations
        });

    } catch (error) {
        console.error(
            "Get all reservations error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to fetch reservations."
        });
    }
};






const getReservationById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid reservation ID." });
        }
        const reservation =
            await Reservation.findById(
                req.params.id
            )
                .populate({
                    path: "guest",
                    populate: {
                        path: "user",
                        select: "-password"
                    }
                })
                .populate({
                    path: "room",
                    populate: {
                        path: "roomType"
                    }
                });

        if (!reservation) {
            return res.status(404).json({
                success: false,
                message: "Reservation not found."
            });
        }

        
        const ownerId = reservation.guest?.user?._id || reservation.guest?.user;
        if (req.user.role === "guest" && String(ownerId) !== String(req.user._id)) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to view this reservation."
            });
        }

        
        
        const [checkInRecord, checkOutRecord] = await Promise.all([
            CheckIn.findOne({ reservation: reservation._id }).select("notes").lean(),
            CheckOut.findOne({ reservation: reservation._id }).select("notes").lean(),
        ]);

        return res.json({
            success: true,
            reservation,
            stayNotes: {
                checkIn: String(checkInRecord?.notes || "").trim(),
                checkOut: String(checkOutRecord?.notes || "").trim(),
            },
        });

    } catch (error) {
        console.error(
            "Get reservation error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to fetch reservation."
        });
    }
};






const modifyReservation = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid reservation ID." });
        }

        const isStaff = ["admin", "manager", "receptionist"].includes(req.user.role);
        let guest = null;
        if (!isStaff) {
            guest = await Guest.findOne({ user: req.user._id });
            if (!guest) return res.status(404).json({ success: false, message: "Guest profile not found." });
        }

        const reservation = await Reservation.findById(req.params.id);
        if (!reservation || (!isStaff && String(reservation.guest) !== String(guest._id))) {
            return res.status(404).json({ success: false, message: "Reservation not found." });
        }
        if (["checked-in", "checked-out", "cancelled"].includes(reservation.status)) {
            return res.status(409).json({ success: false, message: "This reservation can no longer be modified." });
        }
        if (reservation.paymentStatus === "paid") {
            return res.status(409).json({ success: false, message: "This reservation has been paid in full. Contact the front desk so the payment can be reconciled before changing the stay." });
        }

        const checkInValue = req.body.checkInDate || reservation.checkInDate;
        const checkOutValue = req.body.checkOutDate || reservation.checkOutDate;
        const checkIn = new Date(checkInValue);
        const checkOut = new Date(checkOutValue);
        if (Number.isNaN(checkIn.getTime()) || Number.isNaN(checkOut.getTime()) || checkOut <= checkIn) {
            return res.status(400).json({ success: false, message: "Choose valid arrival and departure dates. Departure must be after arrival." });
        }
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        if (checkIn < today) return res.status(400).json({ success: false, message: "Check-in date cannot be in the past." });

        const adults = Number(req.body.adults ?? reservation.adults ?? 1);
        const children = Number(req.body.children ?? reservation.children ?? 0);
        if (!Number.isInteger(adults) || adults < 1 || !Number.isInteger(children) || children < 0 || adults + children > 20) {
            return res.status(400).json({ success: false, message: "Enter a valid guest count of up to 20 people." });
        }

        const roomId = req.body.room || reservation.room;
        if (!mongoose.isValidObjectId(roomId)) return res.status(400).json({ success: false, message: "Select a valid room." });
        const room = await Room.findOne({ _id: roomId, isActive: true })
            .populate({ path: "roomType", match: { isActive: true } });
        if (!room || !room.roomType) return res.status(404).json({ success: false, message: "The selected room is no longer bookable." });
        if (room.status !== "available") return res.status(409).json({ success: false, message: `Room ${room.roomNumber} is currently ${room.status}.` });
        if (adults + children > Number(room.roomType.capacity || 0)) {
            return res.status(400).json({ success: false, message: `This room accommodates up to ${room.roomType.capacity} guests.` });
        }

        await modifyBooking(reservation, {
            room: room._id, checkInDate:checkIn, checkOutDate:checkOut, adults, children,
            specialRequests: req.body.specialRequests === undefined ? reservation.specialRequests : (typeof req.body.specialRequests === "string" ? req.body.specialRequests.trim().slice(0,1200) : "")
        });

        try {
        const reservationGuest = isStaff
            ? await Guest.findById(reservation.guest).select("user")
            : null;
        const notificationUserId = isStaff ? reservationGuest?.user : req.user._id;
        if (notificationUserId) await createNotification({
            user: notificationUserId,
            title: "Reservation Updated",
            message: `Reservation for Room ${room.roomNumber} has been updated.`,
            type: "booking",
            relatedId: reservation._id,
        });
        if (!isStaff) {
            await notifyUsersByRoles({
                roles: ["admin", "manager", "receptionist"],
                title: "Reservation Updated",
                message: `A guest updated reservation for Room ${room.roomNumber}.`,
                type: "booking",
                relatedId: reservation._id,
                excludeUserId: req.user._id,
            });
        }

        } catch(notificationError) { console.error("Post-modification notification failed:", notificationError.message); }

        const updated = await Reservation.findById(reservation._id)
            .populate({ path: "guest", populate: { path: "user", select: "-password" } })
            .populate({ path: "room", populate: { path: "roomType" } });
        return res.json({ success: true, message: "Reservation updated successfully.", reservation: updated });
    } catch (error) {
        if(error.status) return res.status(error.status).json({success:false,message:error.message});
        console.error("Modify reservation error:", error);
        return res.status(500).json({ success: false, message: "Failed to modify reservation." });
    }
};






const cancelReservation = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid reservation ID." });
        }
        const guest = await Guest.findOne({
            user: req.user._id
        });

        const reservation =
            await Reservation.findOne({
                _id: req.params.id,
                guest: guest?._id
            });

        if (!reservation) {
            return res.status(404).json({
                success: false,
                message:
                    "Reservation not found."
            });
        }

        if (["checked-in", "checked-out", "cancelled"].includes(reservation.status)) {
            return res.status(400).json({
                success: false,
                message: "This reservation cannot be cancelled."
            });
        }
        if (reservation.paymentStatus === "paid") {
            return res.status(409).json({
                success: false,
                message: "This reservation has been paid in full. Contact the front desk to arrange cancellation and any applicable refund."
            });
        }

        reservation.status = "cancelled";

        await reservation.save();

        await createNotification({
            user: req.user._id,
            title: "Reservation Cancelled",
            message: "Your reservation has been cancelled successfully.",
            type: "booking",
            relatedId: reservation._id
        });

        await notifyUsersByRoles({
            roles: ["admin", "manager", "receptionist"],
            title: "Reservation Cancelled",
            message: "A guest reservation has been cancelled.",
            type: "booking",
            relatedId: reservation._id,
            excludeUserId: req.user._id
        });

        return res.json({
            success: true,
            message:
                "Reservation cancelled successfully.",
            reservation
        });

    } catch (error) {
        console.error(
            "Cancel reservation error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to cancel reservation."
        });
    }
};






const getFrontDeskReservations = async (
    req,
    res
) => {
    try {
        const reservations =
            await Reservation.find({
                status: {
                    $in: [
                        "confirmed",
                        "checked-in",
                        "checked-out"
                    ]
                }
            })
                .populate({
                    path: "guest",
                    populate: {
                        path: "user",
                        select: "-password"
                    }
                })
                .populate({
                    path: "room",
                    populate: {
                        path: "roomType"
                    }
                })
                .sort({
                    checkInDate: 1
                });

        return res.json({
            success: true,
            count: reservations.length,
            reservations
        });

    } catch (error) {
        console.error(
            "Get front desk reservations error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to fetch front desk reservations."
        });
    }
};







const deleteReservation = async (
    req,
    res
) => {
    try {
        const reservation =
            await Reservation.findById(
                req.params.id
            );

        if (!reservation) {
            return res.status(404).json({
                success: false,
                message:
                    "Reservation not found."
            });
        }

        
        
        
        if (reservation.status === "checked-in") {
            return res.status(400).json({
                success: false,
                message:
                    "Checked-in reservations cannot be deleted. Please check out the guest first."
            });
        }

        
        await Bill.deleteMany({
            reservation: reservation._id
        });

        
        await CheckIn.deleteMany({
            reservation: reservation._id
        });

        
        await Reservation.findByIdAndDelete(
            reservation._id
        );

        return res.json({
            success: true,
            message:
                "Reservation and related records deleted successfully."
        });

    } catch (error) {
        console.error(
            "Delete reservation error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to delete reservation."
        });
    }
};












const deleteAllReservations = async (
    req,
    res
) => {
    try {

        
        
        const activeCheckInCount = await Reservation.countDocuments({
            status: "checked-in"
        });

        if (activeCheckInCount > 0) {
            return res.status(400).json({
                success: false,
                message:
                    `Cannot delete all reservations while ${activeCheckInCount} guest${activeCheckInCount === 1 ? " is" : "s are"} checked in. Please check out active guests first.`
            });
        }

        
        
        

        await Bill.deleteMany({});


        
        
        

        await CheckIn.deleteMany({});


        
        
        

        const result =
            await Reservation.deleteMany({});



        return res.json({
            success: true,
            message:
                "All reservations deleted successfully.",
            deletedCount:
                result.deletedCount
        });

    } catch (error) {

        console.error(
            "Delete all reservations error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Failed to delete all reservations."
        });
    }
};






module.exports = {
    createReservation,
    modifyReservation,
    getMyReservations,
    getAllReservations,
    getReservationById,
    cancelReservation,
    getFrontDeskReservations,
    deleteReservation,
    deleteAllReservations
};