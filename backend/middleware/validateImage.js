const matchesImage = (file) => {
  const buffer = file?.buffer;
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (file.mimetype === "image/jpeg") return buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  if (file.mimetype === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (file.mimetype === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
};

function validateImage(req, res, next) {
  const files = req.files && !Array.isArray(req.files)
    ? Object.values(req.files).flat()
    : Array.isArray(req.files)
      ? req.files
      : req.file
        ? [req.file]
        : [];

  if (files.length > 4) {
    return res.status(400).json({ success: false, message: "A room can have up to four images." });
  }
  if (files.some((file) => !matchesImage(file))) {
    return res.status(415).json({ success: false, message: "The file contents do not match a supported JPG, PNG or WEBP image." });
  }
  next();
}

module.exports = validateImage;
module.exports.matchesImage = matchesImage;
