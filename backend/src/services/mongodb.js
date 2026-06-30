import mongoose from "mongoose";
import { logger } from "../utils/logger.js";

export async function connectMongoDB() {
  const uri =
    process.env.MONGODB_URI ||
    "mongodb://logpulse:logpulse_secret@localhost:27017/logpulse?authSource=admin";

  mongoose.set("strictQuery", true);

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected. Attempting to reconnect...");
  });

  mongoose.connection.on("reconnected", () => {
    logger.info("MongoDB reconnected");
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });
}

export async function disconnectMongoDB() {
  await mongoose.connection.close();
}
