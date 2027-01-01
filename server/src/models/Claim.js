import mongoose from "mongoose";

const shapReasonSchema = new mongoose.Schema(
  {
    feature: { type: String, required: true },
    label: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed },
    displayValue: { type: String },
    impact: { type: Number, required: true },
    direction: {
      type: String,
      enum: ["increases_risk", "reduces_risk"],
      default: "increases_risk",
    },
    reason: { type: String, required: true },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    claimId: {
      type: String,
      unique: true,
      index: true,
    },
    policyNumber: {
      type: String,
      required: true,
      trim: true,
      default: () => `POL-IN-${Math.floor(100000 + Math.random() * 900000)}`,
    },
    vehicleRegNo: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    policyType: {
      type: String,
      enum: ["Comprehensive", "Zero-Dep", "Third-Party"],
      default: "Comprehensive",
    },
    idvAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    claimantName: {
      type: String,
      trim: true,
      default: "Policyholder",
    },
    claimCategory: {
      type: String,
      enum: ["Private Car", "Two-Wheeler", "Commercial Vehicle", "EV / Electric"],
      default: "Private Car",
    },
    policyState: { type: String, default: "MH", trim: true, uppercase: true },
    monthsAsCustomer: { type: Number, default: 48, min: 0 },
    age: { type: Number, default: 36, min: 18 },
    policyDeductible: { type: Number, default: 2000, min: 0 },
    policyAnnualPremium: { type: Number, default: 15000, min: 0 },

    incidentDate: { type: Date, default: Date.now },
    incidentType: { type: String, default: "Own Damage Collision" },
    collisionType: { type: String, default: "Front Collision" },
    incidentSeverity: { type: String, default: "Minor Damage" },
    authoritiesContacted: { type: String, default: "Police (FIR)" },
    incidentHourOfTheDay: { type: Number, default: 12, min: 0, max: 23 },
    numberOfVehiclesInvolved: { type: Number, default: 1, min: 1 },
    propertyDamage: { type: String, enum: ["YES", "NO"], default: "NO" },
    bodilyInjuries: { type: Number, default: 0, min: 0 },
    witnesses: { type: Number, default: 1, min: 0 },
    policeReportAvailable: { type: String, enum: ["YES", "NO"], default: "YES" },

    injuryClaim: { type: Number, default: 0, min: 0 },
    propertyClaim: { type: Number, default: 0, min: 0 },
    vehicleClaim: { type: Number, default: 0, min: 0 },
    totalClaimAmount: { type: Number, required: true, min: 0 },
    reportDelayDays: { type: Number, default: 1, min: 0 },
    priorClaimsCount: { type: Number, default: 0, min: 0 },
    claimDescription: { type: String, default: "", trim: true },

    // ML Service outputs stored directly in MongoDB
    anomalyScore: { type: Number, required: true, min: 0, max: 100, index: true },
    status: {
      type: String,
      enum: ["Approved", "Review", "Suspicious", "High Risk"],
      required: true,
      index: true,
    },
    reviewState: {
      type: String,
      enum: ["Open", "Escalated", "Cleared", "Confirmed Fraud"],
      default: "Open",
    },
    reconstructionError: { type: Number, default: 0 },
    threshold: { type: Number, default: 0.05 },
    shapReasons: { type: [shapReasonSchema], default: [] },

    notes: { type: String, default: "", trim: true },
    source: { type: String, enum: ["single", "batch", "seed"], default: "single" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

claimSchema.pre("validate", function (next) {
  if (!this.claimId) {
    const suffix = Math.random().toString(36).substring(2, 7).toUpperCase();
    this.claimId = `CLM-${new Date().getFullYear()}-${suffix}`;
  }
  if (!this.totalClaimAmount || this.totalClaimAmount <= 0) {
    this.totalClaimAmount =
      (Number(this.injuryClaim) || 0) +
      (Number(this.propertyClaim) || 0) +
      (Number(this.vehicleClaim) || 0);
  }
  next();
});

export const Claim = mongoose.model("Claim", claimSchema);
