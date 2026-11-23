
const hasMongoUri = () => Boolean(String(process.env.MONGO_URI || process.env.MONGODB_URI || "").trim());

const CLOUDINARY_KEYS = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const configuredOrigins = () => [process.env.FRONTEND_URL, process.env.CLIENT_URL]
  .filter(Boolean)
  .flatMap((value) => String(value).split(","))
  .map((value) => value.trim())
  .filter(Boolean);

const validateEnv = () => {
  const invalid = [];
  const jwtSecret = String(process.env.JWT_SECRET || "");
  const isProduction = process.env.NODE_ENV === "production";
  const origins = configuredOrigins();

  if (jwtSecret.length < 32) {
    invalid.push("JWT_SECRET (minimum 32 characters)");
  }


 
  if (isProduction && !hasMongoUri()) invalid.push("MONGO_URI");
  if (isProduction && origins.length === 0) {
    console.warn("FRONTEND_URL and CLIENT_URL are not set. Vercel-hosted frontends are still allowed; set both for custom domains.");
  }

  if (process.env.PORT && (!Number.isInteger(Number(process.env.PORT)) || Number(process.env.PORT) < 1 || Number(process.env.PORT) > 65535)) {
    invalid.push("PORT (must be an integer from 1 to 65535)");
  }

  if (process.env.JWT_EXPIRES_IN && !/^\d+(ms|s|m|h|d|w|y)?$/i.test(String(process.env.JWT_EXPIRES_IN).trim())) {
    invalid.push("JWT_EXPIRES_IN (use a duration such as 7d)");
  }

  const googleClientId = String(process.env.GOOGLE_CLIENT_ID || "").trim();
  if (googleClientId && !/^[0-9A-Za-z_-]+\.apps\.googleusercontent\.com$/.test(googleClientId)) {
    invalid.push("GOOGLE_CLIENT_ID (must end with .apps.googleusercontent.com)");
  }

  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      const cleanOrigin = origin.replace(/\/$/, "");
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.origin !== cleanOrigin || parsed.username || parsed.password) {
        invalid.push("FRONTEND_URL or CLIENT_URL (must be an origin without a path)");
        break;
      }
    } catch {
      invalid.push("FRONTEND_URL or CLIENT_URL (must be a valid HTTP(S) origin)");
      break;
    }
  }

  const cloudinaryValues = CLOUDINARY_KEYS.map((key) => Boolean(String(process.env[key] || "").trim()));
  if (cloudinaryValues.some(Boolean) && !cloudinaryValues.every(Boolean)) {
    CLOUDINARY_KEYS.forEach((key, index) => {
      if (!cloudinaryValues[index]) invalid.push(key);
    });
  }

  if (invalid.length) {
    throw new Error(
      `Configuration is incomplete or invalid: ${invalid.join(", ")}. ` +
        "Check backend/.env.example. Secret values are never printed.",
    );
  }

  return true;
};

module.exports = { validateEnv, hasMongoUri };
