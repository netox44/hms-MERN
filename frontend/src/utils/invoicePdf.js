const esc = (value = "") =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7E]/g, "");

const moneyText = (value) =>
  `PKR ${Number(value || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function downloadInvoicePdf(invoice) {
  const bill = invoice?.bill || {};
  const reservation = bill?.reservation || {};
  const room = reservation?.room || {};
  const roomType = room?.roomType || {};
  const guest = invoice?.guest?.user || invoice?.guest || {};
  const lines = [
    ["The Grandelle HMS", 40, 760, 18],
    ["HOTEL INVOICE", 40, 730, 14],
    [`Invoice: ${invoice?.invoiceNumber || "-"}`, 40, 700, 10],
    [`Issue date: ${formatDate(invoice?.issueDate)}`, 40, 682, 10],
    [
      `Status: ${String(invoice?.status || "issued").toUpperCase()}`,
      420,
      700,
      10,
    ],
    ["BILL TO", 40, 640, 11],
    [`Guest: ${guest?.name || "Guest"}`, 40, 620, 10],
    [`Email: ${guest?.email || "-"}`, 40, 604, 10],
    [`Phone: ${guest?.phone || "-"}`, 40, 588, 10],
    ["STAY DETAILS", 40, 550, 11],
    [
      `Room: ${room?.roomNumber || "-"} | ${roomType?.name || roomType?.title || "Room"}`,
      40,
      530,
      10,
    ],
    [`Check-in: ${formatDate(reservation?.checkInDate)}`, 40, 514, 10],
    [`Check-out: ${formatDate(reservation?.checkOutDate)}`, 40, 498, 10],
    ["CHARGES", 40, 458, 11],
    ["Room charges", 60, 432, 10],
    [moneyText(bill?.roomCharges), 420, 432, 10],
    ["Service charges", 60, 414, 10],
    [moneyText(bill?.serviceCharges), 420, 414, 10],
    ["Tax", 60, 396, 10],
    [moneyText(bill?.tax), 420, 396, 10],
    ["Discount", 60, 378, 10],
    [moneyText(bill?.discount), 420, 378, 10],
    ["Grand total", 60, 340, 12],
    [moneyText(bill?.totalAmount), 400, 340, 12],
    ["Paid", 60, 316, 10],
    [moneyText(bill?.paidAmount), 420, 316, 10],
    ["Balance due", 60, 298, 10],
    [
      moneyText(
        Math.max(
          Number(bill?.totalAmount || 0) - Number(bill?.paidAmount || 0),
          0,
        ),
      ),
      420,
      298,
      10,
    ],
    [
      `Payment method: ${String(bill?.paymentMethod || "-").replace("_", " ")}`,
      60,
      270,
      10,
    ],
    ["Thank you for staying with The Grandelle.", 40, 210, 10],
  ];

  const content = ["BT", "/F1 10 Tf"];
  for (let i = 0; i < lines.length; i += 1) {
    const [text, x, y, size] = lines[i];
    content.push(`/F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm (${esc(text)}) Tj`);
  }
  content.push("ET");

  const objects = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  objects.push(
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  );
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const stream = content.join("\n");
  objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  const blob = new Blob([pdf], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${invoice?.invoiceNumber || "invoice"}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "-";
