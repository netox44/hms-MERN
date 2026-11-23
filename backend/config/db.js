const mongoose = require("mongoose");

try {
  require("node:dns").setDefaultResultOrder("ipv4first");
} catch {
  void 0;
}

let cached = global.__theGrandelleMongoose;
if (!cached) {
  cached = global.__theGrandelleMongoose = { conn: null, promise: null };
}

const readMongoUri = () => String(process.env.MONGO_URI || process.env.MONGODB_URI || "").trim();

const connectDB = async () => {
  const mongoUri = readMongoUri();
  if (!mongoUri) {
    throw new Error("MongoDB is not configured. Add MONGO_URI to backend/.env.");
  }

  if (mongoose.connection.readyState === 1) {
    cached.conn = mongoose.connection;
    return cached.conn;
  }

  if (cached.promise) {
    return cached.promise;
  }

  cached.conn = null;
  mongoose.set("strictQuery", true);
  mongoose.set("bufferCommands", false);

  const isServerless = Boolean(process.env.VERCEL);

  cached.promise = mongoose.connect(mongoUri, {
    appName: "the-grandelle-api",
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    heartbeatFrequencyMS: 10000,
    maxPoolSize: isServerless ? 5 : 10,
    minPoolSize: isServerless ? 0 : 2,
    maxIdleTimeMS: isServerless ? 30000 : 60000,
    waitQueueTimeoutMS: 8000,
    retryWrites: true,
    retryReads: true,
    compressors: ["zlib"],
  }).then(() => {
    cached.conn = mongoose.connection;
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
    return cached.conn;
  }).catch((error) => {
    cached.conn = null;
    throw new Error(`MongoDB connection failed: ${error.message}`);
  }).finally(() => {
    cached.promise = null;
  });

  return cached.promise;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  cached.conn = null;
  cached.promise = null;
};

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;
