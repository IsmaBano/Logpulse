import mongoose from "mongoose";

const anomalySchema = new mongoose.Schema(
  {
    logId: { type: mongoose.Schema.Types.ObjectId, ref: "Log", index: true },
    serviceId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      required: true,
      index: true,
    },
    score: { type: Number, min: 0, max: 1, required: true },
    category: {
      type: String,
      enum: [
        "latency_spike",
        "error_rate",
        "memory_leak",
        "cpu_spike",
        "network_issue",
        "database_error",
        "authentication_failure",
        "service_crash",
        "unusual_pattern",
        "other",
      ],
      default: "other",
    },
    description: { type: String, required: true },
    rootCause: { type: String },
    suggestions: [{ type: String }],
    affectedMetrics: [{ type: String }],
    resolved: { type: Boolean, default: false, index: true },
    resolvedAt: { type: Date },
    resolvedBy: { type: String },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
  }
);

anomalySchema.index({ serviceId: 1, timestamp: -1 });
anomalySchema.index({ severity: 1, resolved: 1, timestamp: -1 });

export const Anomaly = mongoose.model("Anomaly", anomalySchema);
