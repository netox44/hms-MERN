const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");
const { writeActivityLog } = require("../utils/writeActivityLog");

const CheckOut = require("../models/CheckOut");
const Reservation = require("../models/Reservation");
const Room = require("../models/Room");
const Guest = require("../models/Guest");
const Bill = require("../models/Bill");
const HousekeepingTask = require("../models/HousekeepingTask");




const createCheckOut = async (req, res) => {
    try {

        const {
            reservationId,
            notes
        } = req.body;


    

        if (!reservationId) {
            return res.status(400).json({
                success: false,
                message: "Reservation ID is required."
            });
        }


        

        const reservation =
            await Reservation.findById(
                reservationId
            );

        if (!reservation) {
            return res.status(404).json({
                success: false,
                message: "Reservation not found."
            });
        }


        
        const checkOutRoom = await Room.findById(reservation.room).select("roomNumber");


        if (
            reservation.status !==
            "checked-in"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Guest must be checked in before check-out."
            });
        }


        

        const existingCheckOut =
            await CheckOut.findOne({
                reservation: reservationId
            });

        if (existingCheckOut) {
            return res.status(400).json({
                success: false,
                message:
                    "Guest is already checked out."
            });
        }


        

        const bill =
            await Bill.findOne({
                reservation: reservation._id
            });

        if (!bill) {
            return res.status(400).json({
                success: false,
                message:
                    "Billing is not complete. A bill must be created before check-out."
            });
        }


   
        const totalAmount =
            Number(
                bill.totalAmount || 0
            );

        const paidAmount =
            Number(
                bill.paidAmount || 0
            );

        const remainingAmount =
            Math.max(
                totalAmount - paidAmount,
                0
            );


       

        if (
            bill.paymentStatus !== "paid" ||
            remainingAmount > 0
        ) {

            return res.status(400).json({
                success: false,
                message:
                    "Check-out cannot be completed because the guest's bill is not fully paid.",
                billing: {
                    totalAmount,
                    paidAmount,
                    remainingAmount,
                    paymentStatus:
                        bill.paymentStatus
                }
            });
        }


  

        const checkOut =
            await CheckOut.create({

                reservation:
                    reservation._id,

                guest:
                    reservation.guest,

                room:
                    reservation.room,

                finalAmount:
                    totalAmount,

                paymentStatus:
                    "paid",

                notes:
                    notes || "",

                checkedOutBy:
                    req.user._id
            });


       

        reservation.status =
            "checked-out";

        await reservation.save();


        
        
        

        await Room.findByIdAndUpdate(
            reservation.room,
            {
                status: "cleaning"
            }
        );

        
        
        
        let housekeepingTask = null;
        try {
            housekeepingTask = await HousekeepingTask.findOneAndUpdate(
                { room: reservation.room, taskType: "cleaning", notes: `Post-checkout cleaning for reservation ${reservation._id}` },
                {
                    $setOnInsert: {
                        room: reservation.room,
                        taskType: "cleaning",
                        scheduledDate: new Date(),
                        priority: "medium",
                        status: "pending",
                        notes: `Post-checkout cleaning for reservation ${reservation._id}`,
                    },
                },
                { upsert: true, new: true, setDefaultsOnInsert: true },
            );
        } catch (taskError) {
            
            
            
            console.error("Could not create post-checkout housekeeping task:", taskError.message);
        }

        if (housekeepingTask) {
            await writeActivityLog({
                actor: req.user._id,
                actorName: req.user.name,
                actorEmail: req.user.email,
                actorRole: req.user.role,
                action: "housekeeping.created",
                entityType: "housekeeping-task",
                entityId: housekeepingTask._id,
                entityLabel: `Room ${checkOutRoom?.roomNumber || "post-checkout"}`,
                entityStatus: housekeepingTask.status || "pending",
                method: "SYSTEM",
                route: "post-checkout-cleaning",
                statusCode: 201,
                summary: `Post-checkout cleaning task created by the check-out workflow for Room ${checkOutRoom?.roomNumber || "assigned room"}.`,
            });
        }

        
        
        

        const guest =
            await Guest.findById(
                reservation.guest
            );

        if (
            guest &&
            guest.user
        ) {

            const checkOutNote =
                String(notes || "").trim();

            await createNotification({

                user:
                    guest.user,

                title:
                    "Check-out Completed",

                message:
                    checkOutNote
                        ? `Your check-out has been completed successfully. Note from the front desk: ${checkOutNote} Thank you for staying at The Grandelle.`
                        : "Your check-out has been completed successfully. Thank you for staying at The Grandelle.",

                type:
                    "check-out",

                relatedId:
                    reservation._id
            });
        }

        await notifyUsersByRoles({
            roles: ["admin", "manager", "receptionist"],
            title: "Guest Checked Out",
            message: `Guest checked out from Room ${checkOutRoom?.roomNumber || "assigned room"}. Room is now awaiting housekeeping.` ,
            type: "check-out",
            relatedId: reservation._id,
            excludeUserId: req.user._id
        });

        await notifyUsersByRoles({
            roles: ["admin", "manager"],
            title: "Cleaning Task Ready to Assign",
            message: `Room ${checkOutRoom?.roomNumber || "assigned room"} needs cleaning after check-out. Assign the new task to a housekeeper.`,
            type: "housekeeping",
            relatedId: housekeepingTask?._id || reservation._id,
        });


        
        
        

        const populatedCheckOut =
            await CheckOut.findById(
                checkOut._id
            )
                .populate({ path: "guest", populate: { path: "user", select: "name email" } })
                .populate("room")
                .populate("reservation");


        
        
        

        return res.status(201).json({

            success: true,

            message:
                "Guest checked out successfully.",

            checkOut:
                populatedCheckOut,

            housekeepingTask,

            bill
        });

    } catch (error) {

        console.error(
            "Create check-out error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                "Failed to check out guest.",

            error:
                error.message
        });
    }
};






const getCheckOutByReservation =
    async (req, res) => {

        try {

            const checkOut =
                await CheckOut.findOne({

                    reservation:
                        req.params.reservationId

                })
                    .populate("guest")
                    .populate("room")
                    .populate("reservation");


            if (!checkOut) {

                return res.status(404).json({

                    success: false,

                    message:
                        "Check-out record not found."

                });

            }


            return res.json({

                success: true,

                checkOut

            });

        } catch (error) {

            console.error(
                "Get check-out error:",
                error
            );


            return res.status(500).json({

                success: false,

                message:
                    "Failed to fetch check-out record.",

                error:
                    error.message

            });

        }

    };


module.exports = {

    createCheckOut,

    getCheckOutByReservation

};