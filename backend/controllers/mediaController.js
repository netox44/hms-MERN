const Media = require("../models/Media");
const cloudinary = require("../config/cloudinary");

const ALLOWED_CATEGORIES = [
  "hotel",
  "rooms",
  "dining",
  "gardens",
  "wellness",
  "experiences",
  "gallery",
];

const isCloudinaryConfigured = () => Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

const uploadToCloudinary = (fileBuffer, originalName = "") => {
  if (!isCloudinaryConfigured()) {
    const error = new Error("Media uploads are not configured. Add the Cloudinary credentials to backend/.env.");
    error.code = "CLOUDINARY_NOT_CONFIGURED";
    return Promise.reject(error);
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "the-grandelle/media",
        resource_type: "image",
        quality: "auto",
        fetch_format: "auto",
        context: originalName ? `caption=${originalName}` : undefined,
      },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(fileBuffer);
  });
};

const getMedia = async (req, res) => {
  try {
    const query = { isActive: true };
    if (req.query.category && ALLOWED_CATEGORIES.includes(req.query.category)) {
      query.category = req.query.category;
    }

    const media = await Media.find(query)
      .sort({ order: 1, createdAt: -1 })
      .limit(200)
      .lean();

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
    return res.json({ success: true, count: media.length, media });
  } catch (error) {
    console.error("Get media error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Unable to load media." });
  }
};

const createMedia = async (req, res) => {
  try {
    const files = Array.isArray(req.files) && req.files.length
      ? req.files
      : req.file
        ? [req.file]
        : [];

    if (!files.length) {
      return res
        .status(400)
        .json({ success: false, message: "Please choose at least one image to upload." });
    }

    const baseTitle = String(req.body?.title || "").trim().slice(0, 112);
    const baseAlt = String(req.body?.alt || "").trim().slice(0, 172);
    const category = ALLOWED_CATEGORIES.includes(String(req.body?.category))
      ? String(req.body.category)
      : "gallery";

    const created = [];
    for (const [index, file] of files.entries()) {
      const fileTitle = String(file.originalname || "")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
      const suffix = files.length > 1 ? ` ${index + 1}` : "";
      const title = `${baseTitle || fileTitle || "Hotel image"}${suffix}`.slice(0, 120);
      if (!title) {
        return res
          .status(400)
          .json({ success: false, message: "Please add a title for the image." });
      }

      const result = await uploadToCloudinary(file.buffer, file.originalname);
      const media = await Media.create({
        title,
        alt: baseAlt ? `${baseAlt}${suffix}`.slice(0, 180) : title,
        category,
        imageUrl: result.secure_url,
        publicId: result.public_id,
        width: result.width || 0,
        height: result.height || 0,
        uploadedBy: req.user?._id || null,
      });
      created.push(media);
    }

    return res.status(201).json({
      success: true,
      message:
        created.length === 1
          ? "Image uploaded to Cloudinary."
          : `${created.length} images uploaded to Cloudinary.`,
      media: created[0],
      items: created,
      count: created.length,
    });
  } catch (error) {
    if (error.code === "CLOUDINARY_NOT_CONFIGURED") {
      return res.status(503).json({ success: false, message: error.message });
    }
    console.error("Create media error:", error.message);
    return res.status(502).json({
      success: false,
      message: "Image upload could not be completed. Check the media provider settings and try again.",
    });
  }
};

const deleteMedia = async (req, res) => {
  try {
    const media = await Media.findById(req.params.id);
    if (!media)
      return res
        .status(404)
        .json({ success: false, message: "Image not found." });

    if (media.publicId && !isCloudinaryConfigured()) {
      return res.status(503).json({
        success: false,
        message: "Media provider credentials are required to delete this stored image safely.",
      });
    }

    if (media.publicId) {
      await cloudinary.uploader
        .destroy(media.publicId, { resource_type: "image" })
        .catch((error) =>
          console.error("Cloudinary delete warning:", error.message),
        );
    }

    await media.deleteOne();
    return res.json({ success: true, message: "Image removed." });
  } catch (error) {
    return res
      .status(400)
      .json({ success: false, message: "Unable to remove this image." });
  }
};

module.exports = { getMedia, createMedia, deleteMedia };
