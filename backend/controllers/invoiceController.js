const Invoice = require("../models/Invoice");
const Bill = require("../models/Bill");
const { sendEmail } = require("../services/emailService");

const createInvoice = async (req, res) => {
    try {
        const { billId, dueDate } = req.body || {};
        if (!/^[0-9a-fA-F]{24}$/.test(String(billId || ""))) {
            return res.status(400).json({ success: false, message: "A valid bill ID is required." });
        }
        let finalDueDate;
        if (dueDate !== undefined && dueDate !== null && dueDate !== "") {
            finalDueDate = new Date(dueDate);
            if (!Number.isFinite(finalDueDate.getTime())) {
                return res.status(400).json({ success: false, message: "Enter a valid invoice due date." });
            }
        }

        const bill = await Bill.findById(billId);

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found."
            });
        }

        const existingInvoice = await Invoice.findOne({
            bill: bill._id
        });

        if (existingInvoice) {
            return res.status(400).json({
                success: false,
                message: "Invoice already exists for this bill.",
                invoice: existingInvoice
            });
        }

        const invoiceNumber =
            `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        const invoice = await Invoice.create({
            invoiceNumber,
            bill: bill._id,
            guest: bill.guest,
            issueDate: new Date(),
            dueDate: finalDueDate,
            totalAmount: bill.totalAmount,
            status: bill.paymentStatus === "paid" ? "paid" : "issued"
        });

        const populatedInvoice = await Invoice.findById(invoice._id)
            .populate("guest")
            .populate({
                path: "bill",
                populate: {
                    path: "reservation",
                    populate: { path: "room", populate: { path: "roomType" } }
                }
            });

        res.status(201).json({
            success: true,
            message: "Invoice created successfully.",
            invoice: populatedInvoice
        });

    } catch (error) {
        if (error?.code === 11000) return res.status(409).json({ success: false, message: "An invoice already exists for this bill." });
        if (error?.name === "ValidationError") return res.status(400).json({ success: false, message: Object.values(error.errors || {})[0]?.message || "Please check the invoice details." });
        if (error?.name === "CastError") return res.status(400).json({ success: false, message: "Invalid invoice or bill ID." });
        console.error("Create invoice error:", error.message);
        return res.status(500).json({ success: false, message: "Failed to create invoice." });
    }
};

const getInvoiceById = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id)
            .populate({ path: "guest", populate: { path: "user", select: "name email role phone" } })
            .populate({
                path: "bill",
                populate: {
                    path: "reservation",
                    populate: { path: "room", populate: { path: "roomType" } }
                }
            });

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Invoice not found."
            });
        }

        if (req.user.role === "guest" && invoice.guest?.user?._id?.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "You are not allowed to view this invoice."
            });
        }

        res.json({
            success: true,
            invoice
        });

    } catch (error) {
        if (error?.name === "CastError") return res.status(400).json({ success: false, message: "Invalid invoice ID." });
        console.error("Get invoice error:", error.message);
        return res.status(500).json({ success: false, message: "Failed to fetch invoice." });
    }
};

const getInvoicesByGuest = async (req, res) => {
    try {
        if (req.user.role === "guest") {
            const Guest = require("../models/Guest");
            const ownGuest = await Guest.findOne({ user: req.user._id }).select("_id");
            if (!ownGuest || ownGuest._id.toString() !== req.params.guestId.toString()) {
                return res.status(403).json({ success: false, message: "You are not allowed to view these invoices." });
            }
        }

        const invoices = await Invoice.find({
            guest: req.params.guestId
        })
            .populate({
                path: "bill",
                populate: {
                    path: "reservation",
                    populate: { path: "room", populate: { path: "roomType" } }
                }
            })
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            count: invoices.length,
            invoices
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch invoices.",
            error: error.message
        });
    }
};

const getInvoiceByBill = async (req, res) => {
    try {
        const invoice = await Invoice.findOne({ bill: req.params.billId })
            .populate({ path: "guest", populate: { path: "user", select: "name email role phone" } })
            .populate({ path: "bill", populate: { path: "reservation", populate: { path: "room", populate: { path: "roomType" } } } });
        if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found." });
        if (req.user.role === "guest" && invoice.guest?.user?._id?.toString() !== req.user._id.toString()) {
            return res.status(403).json({ success: false, message: "You are not allowed to view this invoice." });
        }
        return res.json({ success: true, invoice });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch invoice.", error: error.message });
    }
};


const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]));

const sendInvoiceEmail = async (req, res) => {
    try {
        const invoice = await Invoice.findById(req.params.id)
            .populate({ path: "guest", populate: { path: "user", select: "name email role" } })
            .populate({ path: "bill", populate: { path: "reservation", populate: { path: "room", populate: { path: "roomType" } } } });

        if (!invoice) return res.status(404).json({ success: false, message: "Invoice not found." });
        const guest = invoice.guest?.user;
        const recipient = String(guest?.email || "").trim().toLowerCase();
        if (!recipient) return res.status(422).json({ success: false, message: "This guest account does not have an email address." });

        const bill = invoice.bill || {};
        const reservation = bill.reservation || {};
        const room = reservation.room || {};
        const roomType = room.roomType || {};
        const balance = Math.max(Number(bill.totalAmount || 0) - Number(bill.paidAmount || 0), 0);
        const money = (value) => `PKR ${Number(value || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const date = (value) => value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "—";
        const subject = `The Grandelle invoice ${invoice.invoiceNumber}`;
        const rows = [
            ["Room charges", money(bill.roomCharges)],
            ["Service charges", money(bill.serviceCharges)],
            ["Tax", money(bill.tax)],
            ["Discount", `− ${money(bill.discount)}`],
            ["Total", money(bill.totalAmount)],
            ["Paid", money(bill.paidAmount)],
            ["Balance due", money(balance)],
        ];
        const text = [
            `Dear ${guest.name || "Guest"},`,
            "Please find your invoice summary from The Grandelle below.",
            `Invoice: ${invoice.invoiceNumber}`,
            `Room: ${room.roomNumber || "—"} (${roomType.name || "Room"})`,
            `Stay: ${date(reservation.checkInDate)} to ${date(reservation.checkOutDate)}`,
            ...rows.map(([label, amount]) => `${label}: ${amount}`),
            "You can sign in to your Grandelle account to view, print or download the PDF invoice.",
            "The Grandelle Team",
        ].join("\n");
        const htmlRows = rows.map(([label, amount]) => `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(label)}</td><td style="padding:8px;text-align:right;border-bottom:1px solid #e5e7eb">${escapeHtml(amount)}</td></tr>`).join("");
        const dashboardUrl = String(process.env.FRONTEND_URL || process.env.CLIENT_URL || "").split(",")[0].trim().replace(/\/$/, "");
        const invoiceLink = dashboardUrl ? `${dashboardUrl}/dashboard/invoices/${encodeURIComponent(String(invoice._id))}` : "";
        const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#29382e"><h2>The Grandelle</h2><p>Dear ${escapeHtml(guest.name || "Guest")},</p><p>Please find your invoice summary below.</p><p><strong>Invoice:</strong> ${escapeHtml(invoice.invoiceNumber)}<br><strong>Room:</strong> ${escapeHtml(room.roomNumber || "—")} (${escapeHtml(roomType.name || "Room")})<br><strong>Stay:</strong> ${escapeHtml(date(reservation.checkInDate))} to ${escapeHtml(date(reservation.checkOutDate))}</p><table style="width:100%;border-collapse:collapse">${htmlRows}</table>${invoiceLink ? `<p><a href="${escapeHtml(invoiceLink)}">Sign in to view or download your PDF invoice</a></p>` : "<p>Sign in to your Grandelle guest account to view or download the PDF invoice.</p>"}<p>Kind regards,<br><strong>The Grandelle Team</strong></p></div>`;
        const result = await sendEmail({ to: recipient, subject, text, html });
        if (!result.success) {
            return res.status(503).json({ success: false, message: "Invoice email could not be sent. Check the hotel's SMTP configuration and try again." });
        }

        invoice.emailSentAt = new Date();
        invoice.emailSentTo = recipient;
        await invoice.save();
        return res.json({ success: true, message: "Invoice summary emailed to the guest.", emailSentAt: invoice.emailSentAt, emailSentTo: recipient });
    } catch (error) {
        console.error("Invoice email error:", error.message);
        return res.status(500).json({ success: false, message: "Invoice email could not be sent." });
    }
};

const getMyInvoices = async (req, res) => {
    try {
        const Guest = require("../models/Guest");
        const guest = await Guest.findOne({ user: req.user._id }).select("_id");
        if (!guest) return res.status(404).json({ success: false, message: "Guest profile not found." });
        const invoices = await Invoice.find({ guest: guest._id })
            .populate({ path: "bill", populate: { path: "reservation", populate: { path: "room", populate: { path: "roomType" } } } })
            .sort({ createdAt: -1 });
        return res.json({ success: true, count: invoices.length, invoices });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Failed to fetch your invoices.", error: error.message });
    }
};

module.exports = {
    createInvoice,
    getInvoiceById,
    getInvoicesByGuest,
    getMyInvoices,
    getInvoiceByBill,
    sendInvoiceEmail
};