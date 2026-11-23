const Bill = require("../models/Bill");
const Invoice = require("../models/Invoice");
const Reservation = require("../models/Reservation");
const Guest = require("../models/Guest");
const SiteContent = require("../models/SiteContent");
const createNotification = require("../utils/createNotification");
const { notifyUsersByRoles } = require("../utils/notificationRecipients");

const {
    cleanReference,
    moneyValue,
    paymentInputError,
    calculatePaymentBalance,
} = require("../utils/billingValidation");



const createBill = async (req, res) => {
    try {
        const {
            reservationId,
            roomCharges,
            serviceCharges,
            discount,
            paymentMethod,
            paymentReference,
            cardLast4,
            paidAmount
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

        
        const existingBill = await Bill.findOne({
            reservation: reservation._id
        });

        if (existingBill) {
            return res.status(400).json({
                success: false,
                message: "A bill already exists for this reservation.",
                bill: existingBill
            });
        }

        const finalRoomCharges = moneyValue(roomCharges, reservation.totalAmount ?? 0);
        const finalServiceCharges = moneyValue(serviceCharges, 0);
        const finalDiscount = moneyValue(discount, 0);
        const savedSiteContent = await SiteContent.findOne({ key: "public" }).select("content.taxSettings").lean();
        const taxSettings = savedSiteContent?.content?.taxSettings;
        const taxEnabled = taxSettings?.enabled === true;
        const taxRatePercent = Number(taxSettings?.ratePercent);
        const taxableSubtotal = Math.max(finalRoomCharges + finalServiceCharges - finalDiscount, 0);
        const finalTax = taxEnabled && Number.isFinite(taxRatePercent) && taxRatePercent > 0
            ? moneyValue(taxableSubtotal * taxRatePercent / 100)
            : 0;
       
        const advancePaid =
            reservation.advanceStatus === "paid"
                ? moneyValue(reservation.advanceAmount, 0)
                : 0;
       
        const explicitPaid = Number.isFinite(moneyValue(paidAmount, NaN))
            ? moneyValue(paidAmount, 0)
            : null;
        const finalPaidAmount = explicitPaid === null ? advancePaid : explicitPaid;
        const effectivePaidAmount = finalPaidAmount;
        const effectivePaymentMethod = paymentMethod || reservation.advanceMethod || "";
        const effectivePaymentReference = paymentReference || reservation.advanceReference || "";
        const effectiveCardLast4 = cardLast4 || reservation.advanceCardLast4 || "";
        const totalAmount = moneyValue(finalRoomCharges + finalServiceCharges + finalTax - finalDiscount);

        if ([finalRoomCharges, finalServiceCharges, finalTax, finalDiscount, finalPaidAmount, totalAmount].some((value) => !Number.isFinite(value))) {
            return res.status(400).json({ success: false, message: "Enter valid numeric amounts for every bill item." });
        }
        if ([finalRoomCharges, finalServiceCharges, finalTax, finalDiscount, effectivePaidAmount].some((value) => value < 0)) {
            return res.status(400).json({ success: false, message: "Bill amounts cannot be negative." });
        }
        if (finalDiscount > finalRoomCharges + finalServiceCharges + finalTax) {
            return res.status(400).json({ success: false, message: "Discount cannot exceed the bill subtotal." });
        }
        if (effectivePaidAmount > totalAmount) {
            return res.status(400).json({ success: false, message: "Paid amount cannot be greater than the bill total." });
        }
        const inputError = effectivePaidAmount > 0
            ? paymentInputError({
                paymentMethod: effectivePaymentMethod,
                paymentReference: effectivePaymentReference,
                cardLast4: effectiveCardLast4,
                paidAmount: effectivePaidAmount,
                previousPaid: 0,
            })
            : null;
        if (inputError) return res.status(400).json({ success: false, message: inputError });

        let paymentStatus = "unpaid";

        if (effectivePaidAmount === totalAmount && totalAmount > 0) {
            paymentStatus = "paid";
        } else if (effectivePaidAmount > 0) {
            paymentStatus = "partial";
        }

        const bill = await Bill.create({
            reservation: reservation._id,
            guest: reservation.guest,
            roomCharges: finalRoomCharges,
            serviceCharges: finalServiceCharges,
            tax: finalTax,
            discount: finalDiscount,
            totalAmount,
            paymentStatus,
            paymentMethod: effectivePaidAmount > 0 ? effectivePaymentMethod : "",
            paymentReference: effectivePaidAmount > 0 ? cleanReference(effectivePaymentReference) : "",
            cardLast4: effectivePaidAmount > 0 && effectivePaymentMethod === "card" ? String(effectiveCardLast4 || "") : "",
            paidAmount: effectivePaidAmount,
            payments: effectivePaidAmount > 0 ? [{
                amount: effectivePaidAmount,
                method: effectivePaymentMethod,
                reference: cleanReference(effectivePaymentReference),
                cardLast4: effectivePaymentMethod === "card" ? String(effectiveCardLast4 || "") : "",
                receivedBy: req.user._id,
                receivedAt: new Date(),
            }] : [],
        });

        try {
            await Invoice.create({
                invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
                bill: bill._id,
                guest: bill.guest,
                issueDate: new Date(),
                totalAmount: bill.totalAmount,
                status: bill.paymentStatus === "paid" ? "paid" : "issued",
            });
        } catch (invoiceError) {
            await Bill.deleteOne({ _id: bill._id }).catch(() => {});
            throw invoiceError;
        }

        const populatedBill =
            await Bill.findById(bill._id)
                .populate({ path: "guest", populate: { path: "user", select: "name email" } })
                .populate({
                    path: "reservation",
                    populate: {
                        path: "room",
                        populate: {
                            path: "roomType"
                        }
                    }
                });


     
        const guest = await Guest.findById(reservation.guest).catch(() => null);
        await Promise.allSettled([
            guest?.user ? createNotification({
                user: guest.user,
                title: "Bill Created",
                message: `Your bill for the reservation has been created. Total amount: ${totalAmount}.`,
                type: "payment",
                relatedId: bill._id,
            }) : Promise.resolve(),
            notifyUsersByRoles({
                roles: ["admin", "manager", "receptionist"],
                title: "Reservation Bill Created",
                message: "A bill has been created for a reservation.",
                type: "payment",
                relatedId: bill._id,
                excludeUserId: req.user._id,
            }),
        ]);

        return res.status(201).json({
            success: true,
            message: "Bill created successfully.",
            bill: populatedBill
        });

    } catch (error) {
        console.error("Create bill error:", error.message);
        if (error?.name === "CastError") return res.status(400).json({ success: false, message: "Invalid reservation ID." });
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "A bill already exists for this reservation." });
        if (error?.name === "ValidationError") return res.status(400).json({ success: false, message: Object.values(error.errors || {})[0]?.message || "Please check the bill details." });
        return res.status(500).json({ success: false, message: "Failed to create bill." });
    }
};



const getBillByReservation = async (req, res) => {
    try {
        let bill = await Bill.findOne({
            reservation: req.params.reservationId
        })
            .populate({ path: "guest", populate: { path: "user", select: "name email role phone" } })
            .populate({
                path: "reservation",
                populate: {
                    path: "room",
                    populate: {
                        path: "roomType"
                    }
                }
            });

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

       
        const reservation = bill.reservation;
        const advanceAmount = moneyValue(reservation?.advanceAmount, 0);
        if (
            reservation?.advanceStatus === "paid" &&
            advanceAmount > 0 &&
            moneyValue(bill.paidAmount, 0) === 0 &&
            moneyValue(bill.totalAmount, 0) > 0
        ) {
            const appliedAmount = Math.min(advanceAmount, moneyValue(bill.totalAmount, 0));
            bill.paidAmount = appliedAmount;
            bill.paymentStatus = appliedAmount >= moneyValue(bill.totalAmount, 0) ? "paid" : "partial";
            bill.paymentMethod = reservation.advanceMethod || "";
            bill.paymentReference = reservation.advanceReference || "";
            bill.cardLast4 = reservation.advanceMethod === "card" ? reservation.advanceCardLast4 || "" : "";
            await bill.save();
        }

        if (req.user.role === "guest") {
            const guestUserId = bill.guest?.user?._id?.toString() || bill.guest?.user?.toString();
            if (!guestUserId || guestUserId !== req.user._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: "You are not allowed to view this bill."
                });
            }
        }

        return res.json({
            success: true,
            bill
        });

    } catch (error) {
        console.error("Get bill error:", error.message);
        if (error?.name === "CastError") return res.status(400).json({ success: false, message: "Invalid reservation ID." });
        return res.status(500).json({ success: false, message: "Failed to fetch bill." });
    }
};




const getBillingOverview = async (req, res) => {
    try {
        const reservationIds = String(req.query.reservationIds || "")
            .split(",")
            .map((id) => id.trim())
            .filter((id) => /^[0-9a-fA-F]{24}$/.test(id))
            .slice(0, 150);

        const [summaries, recentBills] = await Promise.all([
            reservationIds.length
                ? Bill.find({ reservation: { $in: reservationIds } })
                    .select("reservation totalAmount paidAmount paymentStatus createdAt")
                    .lean()
                : Promise.resolve([]),
            Bill.find()
                .sort({ createdAt: -1 })
                .limit(200)
                .populate({ path: "guest", populate: { path: "user", select: "name email" } })
                .populate({
                    path: "reservation",
                    populate: { path: "room", populate: { path: "roomType" } },
                }),
        ]);

        return res.json({ success: true, summaries, recentBills });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to load billing overview." });
    }
};

const deleteBill = async (req, res) => {
    try {
        const bill = await Bill.findById(req.params.id).select("_id paidAmount payments");
        if (!bill) return res.status(404).json({ success: false, message: "Bill not found." });

        const invoice = await Invoice.findOne({ bill: bill._id }).select("_id status");
        if (Number(bill.paidAmount || 0) > 0 || (bill.payments || []).length > 0 || invoice?.status === "paid") {
            return res.status(409).json({ success: false, message: "A bill with recorded payments cannot be deleted. Keep it for financial history." });
        }

        
        const deletedBill = await Bill.findOneAndDelete({
            _id: bill._id,
            $and: [
                { $or: [{ paidAmount: 0 }, { paidAmount: { $exists: false } }] },
                { $or: [{ payments: { $size: 0 } }, { payments: { $exists: false } }] },
            ],
        });
        if (!deletedBill) {
            return res.status(409).json({ success: false, message: "This bill changed while it was being deleted. Refresh and try again." });
        }

        await Invoice.deleteMany({ bill: bill._id, status: { $ne: "paid" } });
        return res.json({ success: true, message: "Unpaid bill and its draft invoice were deleted." });
    } catch (error) {
        if (error?.name === "CastError") return res.status(400).json({ success: false, message: "Invalid bill ID." });
        return res.status(500).json({ success: false, message: "Failed to delete bill." });
    }
};




const updatePayment = async (req, res) => {
    try {
        const {
            paidAmount,
            paymentMethod,
            paymentReference,
            cardLast4
        } = req.body;

        const bill = await Bill.findById(
            req.params.id
        );

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        let balance;
        try {
            balance = calculatePaymentBalance({
                currentPaid: bill.paidAmount ?? 0,
                paymentAmount: paidAmount,
                totalAmount: bill.totalAmount,
            });
        } catch (validationError) {
            return res.status(400).json({ success: false, message: validationError.message });
        }

        const finalMethod = paymentMethod !== undefined ? paymentMethod : bill.paymentMethod;
        const finalReference = paymentReference !== undefined ? paymentReference : bill.paymentReference;
        const finalLast4 = cardLast4 !== undefined ? cardLast4 : bill.cardLast4;
        const inputError = paymentInputError({
            paymentMethod: finalMethod,
            paymentReference: finalReference,
            cardLast4: finalLast4,
            paidAmount: balance.paidAmount,
            previousPaid: balance.previousPaid,
        });
        if (inputError) return res.status(400).json({ success: false, message: inputError });

       
        const previousBalanceFilter = balance.previousPaid === 0
            ? { $or: [{ paidAmount: 0 }, { paidAmount: { $exists: false } }] }
            : { paidAmount: balance.previousPaid };
        const updatedBillRecord = await Bill.findOneAndUpdate(
            { _id: bill._id, ...previousBalanceFilter },
            {
                $inc: { paidAmount: balance.paymentAmount },
                $set: {
                    paymentStatus: balance.paymentStatus,
                    paymentMethod: finalMethod || "",
                    paymentReference: cleanReference(finalReference),
                    cardLast4: finalMethod === "card" ? String(finalLast4 || "") : "",
                },
                $push: {
                    payments: {
                        amount: balance.paymentAmount,
                        method: finalMethod,
                        reference: cleanReference(finalReference),
                        cardLast4: finalMethod === "card" ? String(finalLast4 || "") : "",
                        receivedBy: req.user._id,
                        receivedAt: new Date(),
                    },
                },
            },
            { new: true, runValidators: true },
        );
        if (!updatedBillRecord) {
            return res.status(409).json({ success: false, message: "This bill changed while the payment was being recorded. Refresh the bill and try again." });
        }

        
        
        let invoiceSyncWarning = false;
        try {
            await Invoice.findOneAndUpdate(
                { bill: updatedBillRecord._id },
                {
                    $set: {
                        totalAmount: updatedBillRecord.totalAmount,
                        status: updatedBillRecord.paymentStatus === "paid" ? "paid" : "issued",
                    },
                    $setOnInsert: {
                        invoiceNumber: `INV-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
                        guest: updatedBillRecord.guest,
                        issueDate: new Date(),
                    },
                },
                { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
            );
        } catch (invoiceError) {
            invoiceSyncWarning = true;
            console.error("Invoice sync after payment failed:", invoiceError.message);
        }

        const updatedBill =
            await Bill.findById(bill._id)
                .populate({ path: "guest", populate: { path: "user", select: "name email" } })
                .populate({
                    path: "reservation",
                    populate: {
                        path: "room",
                        populate: {
                            path: "roomType"
                        }
                    }
                });

        const guest = await Guest.findById(updatedBill.guest?._id || updatedBill.guest).catch(() => null);
        await Promise.allSettled([
            guest?.user ? createNotification({
                user: guest.user,
                title: updatedBill.paymentStatus === "paid" ? "Payment Completed" : "Payment Updated",
                message: updatedBill.paymentStatus === "paid"
                    ? "Your reservation bill has been fully paid."
                    : `Your payment has been updated. Current status: ${updatedBill.paymentStatus}.`,
                type: "payment",
                relatedId: updatedBill._id,
            }) : Promise.resolve(),
            notifyUsersByRoles({
                roles: ["admin", "manager", "receptionist"],
                title: updatedBill.paymentStatus === "paid" ? "Payment Completed" : "Payment Updated",
                message: `A reservation payment was updated. Status: ${updatedBill.paymentStatus}.`,
                type: "payment",
                relatedId: updatedBill._id,
                excludeUserId: req.user._id,
            }),
        ]);

        return res.json({
            success: true,
            message: invoiceSyncWarning
                ? "Payment recorded. The invoice update needs a refresh; the payment itself is saved."
                : "Payment recorded successfully.",
            invoiceSyncWarning,
            bill: updatedBill
        });

    } catch (error) {
        console.error("Update payment error:", error.message);
        if (error?.name === "CastError") return res.status(400).json({ success: false, message: "Invalid bill ID." });
        if (error?.name === "ValidationError") return res.status(400).json({ success: false, message: Object.values(error.errors || {})[0]?.message || "Please check the payment details." });
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "An invoice already exists for this bill." });
        return res.status(500).json({ success: false, message: "Failed to update payment." });
    }
};


module.exports = {
    createBill,
    getBillByReservation,
    getBillingOverview,
    updatePayment,
    deleteBill
};