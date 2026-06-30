import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    serviceId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String },
    environment: {
      type: String,
      enum: ["development", "staging", "production"],
      default: "production",
    },
    status: {
      type: String,
      enum: ["healthy", "degraded", "down", "unknown"],
      default: "unknown",
    },
    tags: [{ type: String }],
    endpoint: { type: String },
    lastSeen: { type: Date, default: Date.now },
    errorRate: { type: Number, default: 0 },
    avgLatency: { type: Number, default: 0 },
    anomalyCount: { type: Number, default: 0 },
  },
  { timestamps: true, toObject: { virtuals: true }, toJSON: { virtuals: true } }
);

export const Service = mongoose.model("Service", serviceSchema);
