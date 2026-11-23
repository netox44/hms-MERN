const Bill = require("../models/Bill");

const calculateInvoiceTotals = ({
    roomCharges = 0,
    serviceCharges = 0,
    tax = 0,
    discount = 0
}) => {
    const subtotal =
        Number(roomCharges) +
        Number(serviceCharges);

    const total =
        subtotal +
        Number(tax) -
        Number(discount);

    return {
        subtotal,
        tax: Number(tax),
        discount: Number(discount),
        total: Math.max(total, 0)
    };
};

const createInvoiceNumber = () => {
    const timestamp = Date.now();

    const random = Math.floor(
        1000 + Math.random() * 9000
    );

    return `INV-${timestamp}-${random}`;
};

const createInvoiceData = (data = {}) => {
    const {
        roomCharges = 0,
        serviceCharges = 0,
        tax = 0,
        discount = 0
    } = data;

    const totals = calculateInvoiceTotals({
        roomCharges,
        serviceCharges,
        tax,
        discount
    });

    return {
        invoiceNumber: createInvoiceNumber(),
        ...totals,
        generatedAt: new Date()
    };
};

const getBillById = async (billId) => {
    const bill = await Bill.findById(billId)
        .populate("guest")
        .populate("reservation");

    if (!bill) {
        throw new Error("Bill not found.");
    }

    return bill;
};

module.exports = {
    calculateInvoiceTotals,
    createInvoiceNumber,
    createInvoiceData,
    getBillById
};