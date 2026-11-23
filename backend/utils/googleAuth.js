
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

const CERTIFICATES_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];
const MAX_TOKEN_LENGTH = 8192;

let certificateCache = { keys: new Map(), expiresAt: 0 };

const googleClientId = () => String(process.env.GOOGLE_CLIENT_ID || "").trim();

const isGoogleConfigured = () => Boolean(googleClientId());

const configurationError = () => {
  const error = new Error(
    "Google sign-in is not configured for this hotel yet. Please use email and password, or ask the administrator to set GOOGLE_CLIENT_ID.",
  );
  error.statusCode = 503;
  error.code = "GOOGLE_NOT_CONFIGURED";
  return error;
};

const fetchCertificates = async () => {
  const now = Date.now();
  if (certificateCache.expiresAt > now && certificateCache.keys.size) {
    return certificateCache.keys;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(CERTIFICATES_URL, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`Google signing certificates returned ${response.status}.`);
    }
    const body = await response.json();
    const maxAgeMatch = String(response.headers.get("cache-control") || "").match(/max-age=(\d+)/i);
    const maxAgeSeconds = Math.max(60, Math.min(Number(maxAgeMatch?.[1] || 3600), 86400));
    const keys = new Map();
    for (const jwk of Array.isArray(body?.keys) ? body.keys : []) {
      if (!jwk?.kid) continue;
      try {
        keys.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: "jwk" }));
      } catch {
        
      }
    }
    if (!keys.size) throw new Error("Google returned no usable signing keys.");
    certificateCache = { keys, expiresAt: now + maxAgeSeconds * 1000 };
    return keys;
  } finally {
    clearTimeout(timer);
  }
};

const verificationError = (message) => {
  const error = new Error(message);
  error.statusCode = 401;
  error.code = "GOOGLE_TOKEN_INVALID";
  return error;
};

const verifyGoogleIdToken = async (credential) => {
  const clientId = googleClientId();
  if (!clientId) throw configurationError();

  if (typeof credential !== "string" || !credential || credential.length > MAX_TOKEN_LENGTH) {
    throw verificationError("The Google credential is missing or malformed.");
  }

  const decoded = jwt.decode(credential, { complete: true });
  if (!decoded || typeof decoded !== "object" || decoded.header?.alg !== "RS256" || !decoded.header?.kid) {
    throw verificationError("The Google credential is not valid.");
  }

  let keys;
  try {
    keys = await fetchCertificates();
  } catch (error) {
    const unavailable = new Error("Google sign-in is temporarily unavailable. Please try again in a moment.");
    unavailable.statusCode = 502;
    unavailable.code = "GOOGLE_UNAVAILABLE";
    unavailable.cause = error;
    throw unavailable;
  }

  let key = keys.get(decoded.header.kid);
  if (!key) {
    
    certificateCache.expiresAt = 0;
    try {
      keys = await fetchCertificates();
      key = keys.get(decoded.header.kid);
    } catch {
      key = null;
    }
  }
  if (!key) throw verificationError("The Google credential could not be verified. Please try again.");

  let payload;
  try {
    payload = jwt.verify(credential, key, {
      algorithms: ["RS256"],
      audience: clientId,
      issuer: GOOGLE_ISSUERS,
    });
  } catch {
    throw verificationError("The Google credential has expired or is not valid for this hotel.");
  }

  if (!payload || typeof payload !== "object" || !payload.email) {
    throw verificationError("Google did not return an email address for this account.");
  }
  if (payload.email_verified !== true && payload.email_verified !== "true") {
    throw verificationError("Please verify your Google email address before signing in.");
  }

  return payload;
};

module.exports = {
  googleClientId,
  isGoogleConfigured,
  verifyGoogleIdToken,
};
