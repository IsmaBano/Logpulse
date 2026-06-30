import mongoose from "mongoose";

const logSchema = new mongoose.Schema(
  {
    serviceId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    level: {
      type: String,
      enum: ["trace", "debug", "info", "warn", "error", "fatal"],
      default: "info",
      index: true,
    },
    message: { type: String, required: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    traceId: { type: String, index: true },
    spanId: { type: String },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
  }
);

logSchema.index({ serviceId: 1, timestamp: -1 });
logSchema.index({ level: 1, timestamp: -1 });
logSchema.index({ timestamp: -1 });

export const Log = mongoose.model("Log", logSchema);
