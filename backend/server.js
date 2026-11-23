require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const helmet = require("helmet");
const {requestContext,requestLogger,validatePayload,apiLimiter,authLimiter,formLimiter} = require("./middleware/securityMiddleware");

const connectDB = require("./config/db");
const { validateEnv } = require("./config/env");

if (process.env.VERCEL === "1") {
  try {
    validateEnv();
  } catch (error) {
    console.error(`[config] ${error.message}`);
  }
}

const authRoutes = require("./routes/authRoutes");
const guestRoutes = require("./routes/guestRoutes");
const roomRoutes = require("./routes/roomRoutes");
const roomTypeRoutes = require("./routes/roomTypeRoutes");
const packageRoutes = require("./routes/packageRoutes");
const offerBookingRoutes = require("./routes/offerBookingRoutes");
const reservationRoutes = require("./routes/reservationRoutes");
const checkInRoutes = require("./routes/checkInRoutes");
const checkOutRoutes = require("./routes/checkOutRoutes");
const billingRoutes = require("./routes/billingRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const housekeepingRoutes = require("./routes/housekeepingRoutes");
const maintenanceRoutes = require("./routes/maintenanceRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const serviceBookingRoutes = require("./routes/serviceBookingRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const reportRoutes = require("./routes/reportRoutes");
const userRoutes = require("./routes/userRoutes");
const activityRoutes = require("./routes/activityRoutes");
const contactRoutes = require("./routes/contactRoutes");
const enquiryRoutes = require("./routes/enquiryRoutes");
const mediaRoutes = require("./routes/mediaRoutes");

const app = express();

app.disable("x-powered-by");
app.use(requestContext);
app.use(requestLogger);
app.use(helmet({contentSecurityPolicy:false,crossOriginResourcePolicy:{policy:"same-site"}}));
app.use("/api", apiLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/google", (req, res, next) => (req.method === "POST" ? authLimiter(req, res, next) : next()));
app.use("/api/contact", (req,res,next)=>req.method==="POST"?formLimiter(req,res,next):next());
app.use("/api/enquiries", (req,res,next)=>req.method==="POST"?formLimiter(req,res,next):next());
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

const allowedOrigins = [...new Set(
  [process.env.FRONTEND_URL, process.env.CLIENT_URL]
    .filter(Boolean)
    .flatMap((value) => String(value).split(","))
    .map((value) => value.trim().replace(/\/$/, ""))
    .filter(Boolean),
)];

app.use(
  cors({
    origin(origin, callback) {
      
      if (!origin) return callback(null, true);
      const cleanOrigin = origin.replace(/\/$/, "");
      if (!allowedOrigins.length) {
        if (process.env.NODE_ENV === "production") {
          return callback(new Error("This origin is not allowed by CORS."));
        }
        return callback(null, true);
      }
      if (allowedOrigins.includes(cleanOrigin)) return callback(null, true);
      const isLocalDevOrigin =
        /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(cleanOrigin) ||
        /^http:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/i.test(cleanOrigin);
      if (process.env.NODE_ENV !== "production" && isLocalDevOrigin) {
        return callback(null, true);
      }
      const isVercelOrigin = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i.test(cleanOrigin);
      if (isVercelOrigin && process.env.ALLOW_VERCEL_ORIGINS !== "false") {
        return callback(null, true);
      }
      return callback(new Error("This origin is not allowed by CORS."));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    maxAge: 86400,
  }),
);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(self)",
  );
  next();
});

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

app.use(validatePayload);
app.use("/api", async (req, res, next) => {
  if (["/live", "/health"].includes(req.path)) return next();
  if (mongoose.connection.readyState === 1) return next();

  
  
  
  try {
    await connectDB();
    if (mongoose.connection.readyState === 1) return next();
  } catch (error) {
    if (process.env.NODE_ENV !== "test") {
      console.error(`[database] Request held until database reconnect: ${error.message}`);
    }
  }

  return res.status(503).json({
    success: false,
    message: "The hotel database is not connected yet. Please try again in a moment.",
  });
});
app.use("/api/site-content", require("./routes/siteContentRoutes"));
app.get("/api/live", (req,res)=>res.json({success:true,status:"alive"}));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "The Grandelle API is running",
    version: "1.0.0",
  });
});

app.get("/api/health", async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch {
      void 0;
    }
  }
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  const dbState = mongoose.connection.readyState;
  const healthy = dbState === 1;

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: "the-grandelle-api",
    status: healthy ? "ok" : "degraded",
    database: states[dbState] || "unknown",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/guests", guestRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/room-types", roomTypeRoutes);
app.use("/api/packages", packageRoutes);
app.use("/api/offer-bookings", offerBookingRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/check-in", checkInRoutes);
app.use("/api/check-out", checkOutRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/housekeeping", housekeepingRoutes);
app.use("/api/maintenance", maintenanceRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/service-bookings", serviceBookingRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/users", userRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/enquiries", enquiryRoutes);
app.use("/api/media", mediaRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "API route not found." });
});

app.use((err, req, res, next) => {
  if (process.env.NODE_ENV !== "test") {
    console.error(`[${new Date().toISOString()}]`, err.message);
  }

  if (err.message === "This origin is not allowed by CORS.") {
    return res.status(403).json({ success: false, message: err.message });
  }
  if (err.name === "CastError") {
    return res
      .status(400)
      .json({ success: false, message: "Invalid resource ID." });
  }
  if (err.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ success: false, message: "Invalid JSON payload." });
  }
  if (err.status === 400 || err.status === 415 || err.status === 413) {
    return res.status(err.status).json({success:false,message:err.message});
  }
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: "Image is too large. Please use a file under 5 MB.",
    });
  }
  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      success: false,
      message: "Unexpected file field. Please upload a single image.",
    });
  }
  if (err.name === "ValidationError") {
    const first = Object.values(err.errors || {})[0];
    return res.status(400).json({
      success: false,
      message: first?.message || "Please check the submitted information.",
    });
  }
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "This record already exists.",
    });
  }

  return res
    .status(500)
    .json({ success: false, message: "Internal server error." });
});

const PORT = Number(process.env.PORT) || 5000;

let server;
let retryTimer = null;
let shuttingDown = false;


const connectDatabaseWithRetry = async () => {
  if (!String(process.env.MONGO_URI || process.env.MONGODB_URI || "").trim()) {
    console.warn("MongoDB is not configured. API is running in degraded mode; set MONGO_URI to enable hotel data.");
    return;
  }

  let retryDelay = 2000;
  const attempt = async () => {
    if (shuttingDown) return;
    try {
      await connectDB();
      retryDelay = 2000;
    } catch (error) {
      if (shuttingDown) return;
      console.error(`[database] ${error.message}. Retrying in ${Math.round(retryDelay / 1000)}s.`);
      retryTimer = setTimeout(attempt, retryDelay);
      retryTimer.unref();
      retryDelay = Math.min(retryDelay * 2, 30000);
    }
  };

  await attempt();
};

const startServer = async () => {
  validateEnv();

  
  
  if (process.env.NODE_ENV === "production") {
    await connectDB().catch((error) => {
      console.error(`[database] Initial connection failed: ${error.message}. Retrying in the background.`);
    });
  }

  server = app.listen(PORT, () => {
    console.log(`The Grandelle API listening on port ${PORT} (${process.env.NODE_ENV || "development"})`);
    void connectDatabaseWithRetry();
  });

  mongoose.connection.on("error", (error) => {
    if (process.env.NODE_ENV !== "test") {
      console.error(`[database] ${error.message}`);
    }
  });

  const onDatabaseDisconnected = () => {
    if (shuttingDown || retryTimer) return;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      void connectDatabaseWithRetry();
    }, 2000);
    retryTimer.unref();
  };
  mongoose.connection.on("disconnected", onDatabaseDisconnected);

  server.requestTimeout = 30000;
  server.headersTimeout = 66000;
  server.keepAliveTimeout = 65000;

  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    if (retryTimer) clearTimeout(retryTimer);
    mongoose.connection.off("disconnected", onDatabaseDisconnected);
    console.log(`${signal} received. Shutting down gracefully...`);

    const forceExit = setTimeout(() => process.exit(1), 10000);
    forceExit.unref();

    server.close(async () => {
      const { disconnectDB } = require("./config/db");
      await disconnectDB().catch(() => {});
      clearTimeout(forceExit);
      process.exit(0);
    });
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
  return server;
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  });
}

module.exports = app;
module.exports.startServer = startServer;
