import express from "express";
import multer from "multer";
import mongoose from "mongoose";
import { Claim } from "../models/Claim.js";
import { requireAuth } from "../middleware/auth.js";
import { predictBatchCsv, predictSingleClaim } from "../services/mlClient.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.includes("csv") || file.originalname.toLowerCase().endsWith(".csv")) {
      cb(null, true);
    } else {
      cb(new Error("Only CSV files are accepted for batch upload."));
    }
  },
});

function normalizeStatus(status) {
  if (status === "High Risk" || status === "Suspicious") return "Suspicious";
  if (status === "Review") return "Review";
  return "Approved";
}

function presentClaim(doc) {
  if (!doc) return doc;
  return { ...doc, status: normalizeStatus(doc.status) };
}

function buildFilter(query) {
  const filter = {};
  if (query.status === "Suspicious" || query.status === "High Risk") {
    filter.status = { $in: ["Suspicious", "High Risk"] };
  } else if (query.status === "Suspicious,Review") {
    filter.status = { $in: ["Suspicious", "High Risk", "Review"] };
  } else if (query.status && ["Approved", "Review"].includes(query.status)) {
    filter.status = query.status;
  }
  if (query.category && ["Private Car", "Two-Wheeler", "Commercial Vehicle", "EV / Electric"].includes(query.category)) {
    filter.claimCategory = query.category;
  }
  if (query.reviewState && ["Open", "Escalated", "Cleared", "Confirmed Fraud"].includes(query.reviewState)) {
    filter.reviewState = query.reviewState;
  }
  if (query.minScore !== undefined && query.minScore !== "") {
    filter.anomalyScore = { ...(filter.anomalyScore || {}), $gte: Number(query.minScore) };
  }
  if (query.maxScore !== undefined && query.maxScore !== "") {
    filter.anomalyScore = { ...(filter.anomalyScore || {}), $lte: Number(query.maxScore) };
  }
  if (query.search && String(query.search).trim()) {
    const escaped = String(query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [
      { claimId: regex },
      { policyNumber: regex },
      { vehicleRegNo: regex },
      { claimantName: regex },
      { incidentType: regex },
      { claimDescription: regex },
    ];
  }
  return filter;
}

function csvEscape(value) {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function normalizeClaimFromRaw(raw, userId, mlResult, source = "single") {
  const injury = Number(raw.injuryClaim ?? raw.injury_claim ?? 0);
  const property = Number(raw.propertyClaim ?? raw.property_claim ?? 0);
  const vehicle = Number(raw.vehicleClaim ?? raw.vehicle_claim ?? 0);
  const totalRaw = Number(raw.totalClaimAmount ?? raw.total_claim_amount ?? 0);
  const totalClaimAmount = totalRaw > 0 ? totalRaw : injury + property + vehicle;

  const policeFlag = String(raw.policeReportAvailable ?? raw.police_report_available ?? "YES").toUpperCase();
  const propDmgFlag = String(raw.propertyDamage ?? raw.property_damage ?? "NO").toUpperCase();
  const categoryRaw = String(raw.vehicle_segment ?? raw.claimCategory ?? raw.claim_category ?? "Private Car").trim();
  const validCategory = ["Private Car", "Two-Wheeler", "Commercial Vehicle", "EV / Electric"].includes(categoryRaw) ? categoryRaw : "Private Car";
  const policyTypeRaw = String(raw.policyType ?? raw.policy_type ?? "Comprehensive");
  const validPolicyType = ["Comprehensive", "Zero-Dep", "Third-Party"].includes(policyTypeRaw) ? policyTypeRaw : "Comprehensive";

  const parsedDate = raw.incidentDate || raw.incident_date ? new Date(raw.incidentDate || raw.incident_date) : new Date();
  const incidentDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  return {
    policyNumber: String(raw.policyNumber ?? raw.policy_number ?? `POL-IN-${Math.floor(100000 + Math.random() * 900000)}`).trim(),
    vehicleRegNo: String(raw.vehicleRegNo ?? raw.vehicle_reg_no ?? "").trim().toUpperCase(),
    policyType: validPolicyType,
    idvAmount: Number(raw.idvAmount ?? raw.idv_amount ?? 0),
    claimantName: String(raw.claimantName ?? raw.claimant_name ?? "Policyholder").trim(),
    claimCategory: validCategory,
    policyState: String(raw.policyState ?? raw.policy_state ?? "MH").trim().toUpperCase(),
    monthsAsCustomer: Number(raw.monthsAsCustomer ?? raw.months_as_customer ?? 48),
    age: Number(raw.age ?? 36),
    policyDeductible: Number(raw.policyDeductible ?? raw.policy_deductible ?? 2000),
    policyAnnualPremium: Number(raw.policyAnnualPremium ?? raw.policy_annual_premium ?? 15000),
    incidentDate,
    incidentType: String(raw.incidentType ?? raw.incident_type ?? "Own Damage Collision"),
    collisionType: String(raw.collisionType ?? raw.collision_type ?? "Front Collision"),
    incidentSeverity: String(raw.incidentSeverity ?? raw.incident_severity ?? "Minor Damage"),
    authoritiesContacted: String(raw.authoritiesContacted ?? raw.authorities_contacted ?? "Police (FIR)"),
    incidentHourOfTheDay: Number(raw.incidentHourOfTheDay ?? raw.incident_hour_of_the_day ?? 12),
    numberOfVehiclesInvolved: Number(raw.numberOfVehiclesInvolved ?? raw.number_of_vehicles_involved ?? 1),
    propertyDamage: ["YES", "Y", "TRUE", "1"].includes(propDmgFlag) ? "YES" : "NO",
    bodilyInjuries: Number(raw.bodilyInjuries ?? raw.bodily_injuries ?? 0),
    witnesses: Number(raw.witnesses ?? 1),
    policeReportAvailable: ["YES", "Y", "TRUE", "1"].includes(policeFlag) ? "YES" : "NO",
    injuryClaim: injury,
    propertyClaim: property,
    vehicleClaim: vehicle,
    totalClaimAmount,
    reportDelayDays: Number(raw.reportDelayDays ?? raw.report_delay_days ?? 1),
    priorClaimsCount: Number(raw.priorClaimsCount ?? raw.prior_claims_count ?? 0),
    claimDescription: String(raw.claimDescription ?? raw.claim_description ?? raw.surveyor_notes ?? "").trim(),
    anomalyScore: Number(mlResult.anomalyScore),
    status: normalizeStatus(mlResult.status),
    reviewState: normalizeStatus(mlResult.status) === "Suspicious" ? "Escalated" : normalizeStatus(mlResult.status) === "Approved" ? "Cleared" : "Open",
    reconstructionError: Number(mlResult.reconstructionError ?? 0),
    threshold: Number(mlResult.threshold ?? 0.05),
    shapReasons: Array.isArray(mlResult.shapReasons) ? mlResult.shapReasons : [],
    source,
    createdBy: userId,
  };
}

// Require JWT for all claim endpoints
router.use(requireAuth);

// GET /api/claims/export (must be declared before /:id)
router.get("/export", async (req, res) => {
  try {
    const filter = buildFilter(req.query);
    const claims = await Claim.find(filter).sort({ createdAt: -1 }).lean();

    const headers = [
      "Claim ID",
      "Policy Number",
      "Vehicle Reg No",
      "Vehicle Segment",
      "Policy Type",
      "Insured Name",
      "RTO State",
      "IDV (INR)",
      "Own Damage Claim (INR)",
      "TP Property Claim (INR)",
      "PA / TP Injury Claim (INR)",
      "Total Claim Amount (INR)",
      "FIR / GD Available",
      "Incident Date",
      "Incident Type",
      "Damage Severity",
      "Anomaly Score",
      "Risk Status",
      "Case Status",
      "Top SHAP Factor",
      "Source",
    ];

    const rows = claims.map((c) => [
      c.claimId,
      c.policyNumber,
      c.vehicleRegNo || "",
      c.claimCategory,
      c.policyType || "Comprehensive",
      c.claimantName,
      c.policyState,
      c.idvAmount || 0,
      c.vehicleClaim || 0,
      c.propertyClaim || 0,
      c.injuryClaim || 0,
      c.totalClaimAmount,
      c.policeReportAvailable || "YES",
      c.incidentDate ? new Date(c.incidentDate).toISOString().slice(0, 10) : "",
      c.incidentType,
      c.incidentSeverity,
      c.anomalyScore,
      normalizeStatus(c.status),
      c.reviewState,
      c.shapReasons?.[0]?.reason || "",
      c.source,
    ]);

    const csv = [headers, ...rows].map((row) => row.map(csvEscape).join(",")).join("\r\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="claimguard_india_motor_claims.csv"`);
    return res.send(csv);
  } catch (error) {
    console.error("CSV export error:", error);
    return res.status(500).json({ error: "Failed to export claims CSV." });
  }
});

// GET /api/claims
router.get("/", async (req, res) => {
  try {
    const filter = buildFilter(req.query);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const allowedSorts = {
      createdAt: "createdAt",
      anomalyScore: "anomalyScore",
      totalClaimAmount: "totalClaimAmount",
      incidentDate: "incidentDate",
      status: "status",
    };
    const sortField = allowedSorts[req.query.sortBy] || "createdAt";
    const sortDir = req.query.sortOrder === "asc" ? 1 : -1;

    const [items, total] = await Promise.all([
      Claim.find(filter)
        .sort({ [sortField]: sortDir })
        .skip(skip)
        .limit(limit)
        .lean(),
      Claim.countDocuments(filter),
    ]);

    return res.json({
      items: items.map(presentClaim),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("List claims error:", error);
    return res.status(500).json({ error: "Failed to retrieve claims." });
  }
});

// GET /api/claims/:id
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid claim ID format." });
    }
    const claim = await Claim.findById(req.params.id).lean();
    if (!claim) {
      return res.status(404).json({ error: "Claim not found." });
    }
    return res.json({ claim: presentClaim(claim) });
  } catch (error) {
    console.error("Get claim error:", error);
    return res.status(500).json({ error: "Failed to retrieve claim." });
  }
});

// POST /api/claims (calls local Python ML /predict first, then persists in MongoDB)
router.post("/", async (req, res) => {
  try {
    const body = req.body || {};
    const totalAmount =
      Number(body.totalClaimAmount || 0) ||
      Number(body.injuryClaim || 0) + Number(body.propertyClaim || 0) + Number(body.vehicleClaim || 0);

    if (totalAmount <= 0) {
      return res.status(400).json({ error: "Please provide a positive claim amount." });
    }

    const mlResult = await predictSingleClaim({ ...body, totalClaimAmount: totalAmount });
    const claimDoc = normalizeClaimFromRaw(
      { ...body, totalClaimAmount: totalAmount },
      req.user._id,
      mlResult,
      "single"
    );

    const saved = await Claim.create(claimDoc);
    return res.status(201).json({ claim: saved });
  } catch (error) {
    console.error("Create claim error:", error.message);
    if (error.code === "ECONNREFUSED" || error.cause?.code === "ECONNREFUSED") {
      return res.status(503).json({
        error: "ML microservice at http://127.0.0.1:5001 is unreachable. Start ml-service/app.py and retry.",
      });
    }
    return res.status(error.status || 500).json({
      error: error.message || "Failed to score and save claim.",
    });
  }
});

// POST /api/claims/batch (uploads CSV -> ML /predict-batch -> bulk saves to MongoDB)
router.post("/batch", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Please attach a CSV file under field 'file'." });
    }

    const mlResponse = await predictBatchCsv(req.file.buffer, req.file.originalname);
    const predictions = Array.isArray(mlResponse.predictions) ? mlResponse.predictions : [];
    if (predictions.length === 0) {
      return res.status(400).json({ error: "ML service returned zero predictions for this CSV." });
    }

    const docsToInsert = predictions.map((entry) =>
      normalizeClaimFromRaw(entry.claim || {}, req.user._id, entry, "batch")
    );

    // Save individually with pre-validate claimId generation safely
    const savedClaims = await Promise.all(docsToInsert.map((doc) => Claim.create(doc)));

    return res.status(201).json({
      summary: mlResponse.summary
        ? {
            total: mlResponse.summary.total,
            suspicious: mlResponse.summary.suspicious ?? mlResponse.summary.highRisk ?? 0,
            review: mlResponse.summary.review ?? 0,
            approved: mlResponse.summary.approved ?? 0,
            averageScore: mlResponse.summary.averageScore ?? 0,
          }
        : null,
      claims: savedClaims,
    });
  } catch (error) {
    console.error("Batch upload error:", error.message);
    if (error.code === "ECONNREFUSED" || error.cause?.code === "ECONNREFUSED") {
      return res.status(503).json({
        error: "ML microservice at http://127.0.0.1:5001 is unreachable. Start ml-service/app.py and retry.",
      });
    }
    return res.status(error.status || 500).json({
      error: error.message || "Batch claim scoring failed.",
    });
  }
});

// PATCH /api/claims/:id
router.patch("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid claim ID format." });
    }
    const allowedUpdates = {};
    if (req.body.reviewState && ["Open", "Escalated", "Cleared", "Confirmed Fraud"].includes(req.body.reviewState)) {
      allowedUpdates.reviewState = req.body.reviewState;
    }
    if (typeof req.body.notes === "string") {
      allowedUpdates.notes = req.body.notes.trim().slice(0, 1000);
    }

    const updated = await Claim.findByIdAndUpdate(
      req.params.id,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    );
    if (!updated) {
      return res.status(404).json({ error: "Claim not found." });
    }
    return res.json({ claim: updated });
  } catch (error) {
    console.error("Update claim error:", error);
    return res.status(500).json({ error: "Failed to update claim." });
  }
});

// DELETE /api/claims/:id
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid claim ID format." });
    }
    const deleted = await Claim.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Claim not found." });
    }
    return res.json({ message: "Claim deleted successfully.", id: req.params.id });
  } catch (error) {
    console.error("Delete claim error:", error);
    return res.status(500).json({ error: "Failed to delete claim." });
  }
});

export default router;
