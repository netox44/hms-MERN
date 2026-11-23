const cleanPdfText = (value) =>
  String(value ?? "")
    .replace(/[₨₹]/g, "PKR ")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[·•]/g, " | ")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const escapePdf = (value) =>
  cleanPdfText(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

const wrapText = (value, limit = 54) => {
  const text = cleanPdfText(value) || "-";
  const words = text.split(" ");
  const lines = [];
  let line = "";
  words.forEach((word) => {
    if (!line) {
      line = word;
    } else if (`${line} ${word}`.length <= limit) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  });
  if (line) lines.push(line);
  return lines;
};

const dateLabel = (value, includeTime = false) => {
  if (!value) return "-";
  const source = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T12:00:00`
    : value;
  const date = new Date(source);
  if (Number.isNaN(date.getTime())) return cleanPdfText(value);
  return date.toLocaleString("en-GB", includeTime
    ? { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "short", year: "numeric" });
};

const moneyLabel = (value) => `PKR ${Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
const titleCase = (value) => String(value || "").replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const getReceiptDetails = (booking, kind) => {
  const isOffer = kind === "offer";
  const total = Math.max(0, Number(booking.totalAmount || 0));
  const paid = isOffer
    ? booking.paymentStatus === "paid"
      ? total
      : booking.advanceStatus === "paid" ? Math.max(0, Number(booking.advanceAmount || 0)) : 0
    : Math.max(0, Number(booking.paidAmount || 0));
  const balance = Math.max(0, total - paid);
  const paymentStatus = total === 0
    ? "No payment required"
    : isOffer
      ? booking.paymentStatus === "paid"
        ? "Paid in full"
        : paid > 0
          ? "Advance verified"
          : Number(booking.advanceAmount || 0) > 0
            ? "Awaiting payment verification"
            : "Due at the hotel"
      : titleCase(booking.paymentStatus || "unpaid");
  const user = booking.user || booking.guest?.user || {};
  const room = isOffer ? booking.roomReservation?.room : booking.reservation?.room;
  const roomLabel = room?.roomNumber ? `Room ${room.roomNumber}` : "Not assigned";
  const approvedAt = booking.reviewedAt || booking.updatedAt || booking.createdAt;
  const conciseNote = (value) => {
    const text = cleanPdfText(value);
    return text.length > 100 ? `${text.slice(0, 97)}...` : text;
  };

  const reservationRows = isOffer
    ? [
        ["Offer", booking.offerName || "Hotel offer"],
        ["Stay dates", `${dateLabel(booking.checkInDate)} to ${dateLabel(booking.checkOutDate)}`],
        ["Guests", String(booking.guests || 1)],
        ["Nights", String(booking.nights || "-")],
        ["Room", roomLabel],
      ]
    : [
        ["Experience", booking.serviceName || booking.service?.name || "Hotel experience"],
        ["Category", titleCase(booking.serviceCategory || "Experience")],
        ["Date", dateLabel(booking.date)],
        ["Time", `${booking.startTime || "-"} to ${booking.endTime || "-"}`],
        ["Guests", String(booking.guests || 1)],
        ["Room", roomLabel],
      ];

  const paymentRows = [
    ["Reservation total", moneyLabel(total)],
    ["Amount received", moneyLabel(paid)],
    ["Balance due", moneyLabel(balance)],
    ["Payment method", booking.paymentMethodLabel || "Not specified"],
    ["Payment status", paymentStatus],
  ];
  if (isOffer && booking.paymentVerifiedAt) {
    paymentRows.push(["Payment verified on", dateLabel(booking.paymentVerifiedAt, true)]);
  }
  if (isOffer && booking.paymentVerifiedBy?.name) {
    paymentRows.push(["Payment verified by", booking.paymentVerifiedBy.name]);
  }

  if (isOffer) {
    paymentRows.splice(2, 0, [
      "Advance",
      Number(booking.advanceAmount || 0) > 0 ? moneyLabel(booking.advanceAmount) : "Not required",
    ]);
    if (booking.paymentPlanLabel) paymentRows.push(["Payment plan", booking.paymentPlanLabel]);
  }
  if (!isOffer && booking.paymentReference) paymentRows.push(["Payment reference", booking.paymentReference]);

  return {
    isOffer,
    typeLabel: isOffer ? "Offer reservation" : "Experience reservation",
    statusLabel: booking.status === "completed" ? "Completed" : isOffer ? "Confirmed" : "Approved",
    reference: booking.reference || booking._id || "-",
    issuedAt: dateLabel(approvedAt, true),
    guestRows: [
      ["Guest name", user.name || "Registered guest"],
      ["Email", user.email || "-"],
      ["Phone", user.phone || "-"],
    ],
    reservationRows,
    paymentRows,
    notes: conciseNote(booking.notes || ""),
    staffNote: conciseNote(booking.staffNote || ""),
    total,
    paid,
    balance,
  };
};

const makePdf = (details) => {
  const commands = [];
  const colors = {
    ink: [0.17, 0.12, 0.09],
    muted: [0.43, 0.34, 0.27],
    cream: [0.97, 0.94, 0.89],
    sand: [0.91, 0.85, 0.77],
    white: [1, 0.99, 0.97],
    brass: [0.66, 0.48, 0.30],
    green: [0.25, 0.39, 0.29],
  };

  const fillRect = (x, y, width, height, color) => {
    commands.push(`q ${color.join(" ")} rg ${x} ${y} ${width} ${height} re f Q`);
  };
  const strokeLine = (x1, y1, x2, y2, color = colors.sand, width = 0.7) => {
    commands.push(`q ${color.join(" ")} RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S Q`);
  };
  const drawText = (value, x, y, options = {}) => {
    const { font = "F1", size = 9.5, color = colors.ink } = options;
    commands.push(`q ${color.join(" ")} rg BT /${font} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escapePdf(value)}) Tj ET Q`);
  };
  const section = (title, y) => {
    drawText(title.toUpperCase(), 52, y, { font: "F2", size: 9, color: colors.brass });
    strokeLine(52, y - 7, 543, y - 7, colors.sand, 0.65);
    return y - 25;
  };
  const row = (label, value, y) => {
    drawText(label.toUpperCase(), 52, y, { font: "F2", size: 7.5, color: colors.muted });
    const lines = wrapText(value, 54);
    lines.forEach((line, index) => {
      drawText(line, 190, y - index * 12, { size: 9.2, color: colors.ink });
    });
    return y - Math.max(22, lines.length * 12 + 10);
  };

  fillRect(0, 735, 595, 107, colors.ink);
  drawText("THE GRANDELLE", 52, 799, { font: "F2", size: 17, color: colors.cream });
  drawText("KARACHI, PAKISTAN", 52, 778, { size: 7.5, color: colors.sand });
  drawText("RESERVATION RECEIPT", 360, 799, { font: "F2", size: 10, color: colors.cream });
  drawText(details.statusLabel.toUpperCase(), 360, 780, { font: "F2", size: 8, color: [0.83, 0.73, 0.59] });
  drawText("Thank you for choosing The Grandelle.", 52, 753, { size: 8, color: colors.cream });

  fillRect(52, 666, 491, 48, colors.cream);
  drawText("BOOKING REFERENCE", 68, 696, { font: "F2", size: 7.2, color: colors.muted });
  drawText(details.reference, 68, 679, { font: "F2", size: 11, color: colors.ink });
  drawText("RECEIPT ISSUED", 354, 696, { font: "F2", size: 7.2, color: colors.muted });
  drawText(details.issuedAt, 354, 679, { size: 9, color: colors.ink });

  let y = section("Guest details", 638);
  details.guestRows.forEach(([label, value]) => { y = row(label, value, y); });
  y = section("Reservation details", y - 4);
  details.reservationRows.forEach(([label, value]) => { y = row(label, value, y); });
  y = section("Payment summary", y - 4);
  details.paymentRows.forEach(([label, value]) => { y = row(label, value, y); });

  if (details.notes || details.staffNote) {
    y = section("Additional information", y - 4);
    if (details.notes) y = row("Guest note", details.notes, y);
    if (details.staffNote) y = row("Hotel note", details.staffNote, y);
  }

  if (y < 82) {
    drawText("Please retain this receipt for your records.", 52, 62, { size: 8, color: colors.muted });
  } else {
    strokeLine(52, 67, 543, 67, colors.sand, 0.7);
    drawText("Please retain this receipt for your records.", 52, 50, { size: 8, color: colors.muted });
  }
  drawText("THE GRANDELLE  |  GUEST SERVICES", 365, 50, { font: "F2", size: 7, color: colors.muted });

  const stream = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Title (The Grandelle Reservation Receipt) /Producer (The Grandelle Guest Portal) >>",
  ];

  let pdf = "%PDF-1.4\n% Grandelle Receipt\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
};

export const downloadBookingReceiptPdf = (booking, kind) => {
  if (!booking) return false;
  const details = getReceiptDetails(booking, kind);
  const blob = makePdf(details);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `Grandelle-Receipt-${cleanPdfText(details.reference).replace(/[^A-Za-z0-9_-]/g, "-") || "Booking"}.pdf`;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
};

export const getBookingReceiptDetails = getReceiptDetails;
