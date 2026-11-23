const calculateBill = ({
    roomCharges = 0,
    serviceCharges = 0,
    extraCharges = 0,
    discount = 0,
    taxRate = 0
}) => {
    const room = Number(roomCharges) || 0;
    const services = Number(serviceCharges) || 0;
    const extra = Number(extraCharges) || 0;
    const discountAmount = Number(discount) || 0;
    const rate = Number(taxRate) || 0;

    const subtotal = room + services + extra;

    const taxableAmount = Math.max(
        subtotal - discountAmount,
        0
    );

    const tax = taxableAmount * (rate / 100);

    const totalAmount =
        taxableAmount + tax;

    return {
        roomCharges: room,
        serviceCharges: services,
        extraCharges: extra,
        subtotal,
        discount: discountAmount,
        taxRate: rate,
        tax: Number(tax.toFixed(2)),
        totalAmount: Number(totalAmount.toFixed(2))
    };
};

module.exports = calculateBill;