import express from "express";
import { Claim } from "../models/Claim.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

const SUSPICIOUS_STATUSES = ["Suspicious", "High Risk"];

// GET /api/dashboard/stats — MongoDB Aggregation Pipeline
router.get("/stats", async (_req, res) => {
  try {
    const [result] = await Claim.aggregate([
      {
        $facet: {
          kpis: [
            {
              $group: {
                _id: null,
                totalClaims: { $sum: 1 },
                suspiciousCount: {
                  $sum: { $cond: [{ $in: ["$status", SUSPICIOUS_STATUSES] }, 1, 0] },
                },
                reviewCount: {
                  $sum: { $cond: [{ $eq: ["$status", "Review"] }, 1, 0] },
                },
                approvedCount: {
                  $sum: { $cond: [{ $eq: ["$status", "Approved"] }, 1, 0] },
                },
                avgAnomalyScore: { $avg: "$anomalyScore" },
                totalExposure: { $sum: "$totalClaimAmount" },
                flaggedExposure: {
                  $sum: {
                    $cond: [{ $in: ["$status", SUSPICIOUS_STATUSES] }, "$totalClaimAmount", 0],
                  },
                },
              },
            },
          ],
          statusDistribution: [
            {
              $group: {
                _id: {
                  $cond: [{ $in: ["$status", SUSPICIOUS_STATUSES] }, "Suspicious", "$status"],
                },
                count: { $sum: 1 },
                amount: { $sum: "$totalClaimAmount" },
              },
            },
          ],
          categoryBreakdown: [
            {
              $group: {
                _id: "$claimCategory",
                total: { $sum: 1 },
                suspicious: {
                  $sum: { $cond: [{ $in: ["$status", SUSPICIOUS_STATUSES] }, 1, 0] },
                },
                review: {
                  $sum: { $cond: [{ $eq: ["$status", "Review"] }, 1, 0] },
                },
                approved: {
                  $sum: { $cond: [{ $eq: ["$status", "Approved"] }, 1, 0] },
                },
                avgScore: { $avg: "$anomalyScore" },
              },
            },
            { $sort: { total: -1 } },
          ],
          monthlyTrends: [
            {
              $group: {
                _id: {
                  year: { $year: "$incidentDate" },
                  month: { $month: "$incidentDate" },
                },
                suspicious: {
                  $sum: { $cond: [{ $in: ["$status", SUSPICIOUS_STATUSES] }, 1, 0] },
                },
                review: {
                  $sum: { $cond: [{ $eq: ["$status", "Review"] }, 1, 0] },
                },
                approved: {
                  $sum: { $cond: [{ $eq: ["$status", "Approved"] }, 1, 0] },
                },
                totalAmount: { $sum: "$totalClaimAmount" },
              },
            },
            { $sort: { "_id.year": 1, "_id.month": 1 } },
            { $limit: 12 },
          ],
          topRiskDrivers: [
            { $match: { status: { $in: ["Suspicious", "High Risk", "Review"] } } },
            { $unwind: "$shapReasons" },
            { $match: { "shapReasons.direction": "increases_risk" } },
            {
              $group: {
                _id: "$shapReasons.label",
                occurrences: { $sum: 1 },
                avgImpact: { $avg: "$shapReasons.impact" },
              },
            },
            { $sort: { occurrences: -1, avgImpact: -1 } },
            { $limit: 6 },
          ],
          recentFlagged: [
            { $match: { status: { $in: ["Suspicious", "High Risk", "Review"] } } },
            { $sort: { anomalyScore: -1, createdAt: -1 } },
            { $limit: 5 },
            {
              $project: {
                claimId: 1,
                policyNumber: 1,
                vehicleRegNo: 1,
                policyType: 1,
                idvAmount: 1,
                claimantName: 1,
                claimCategory: 1,
                totalClaimAmount: 1,
                anomalyScore: 1,
                status: {
                  $cond: [{ $in: ["$status", SUSPICIOUS_STATUSES] }, "Suspicious", "$status"],
                },
                reviewState: 1,
                incidentDate: 1,
                shapReasons: 1,
              },
            },
          ],
        },
      },
    ]);

    const rawKpi = result?.kpis?.[0] || {
      totalClaims: 0,
      suspiciousCount: 0,
      reviewCount: 0,
      approvedCount: 0,
      avgAnomalyScore: 0,
      totalExposure: 0,
      flaggedExposure: 0,
    };

    const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthlyTrends = (result?.monthlyTrends || []).map((m) => ({
      label: `${MONTH_NAMES[(m._id.month || 1) - 1]} ${String(m._id.year).slice(-2)}`,
      suspicious: m.suspicious,
      review: m.review,
      approved: m.approved,
      totalAmount: Math.round(m.totalAmount),
    }));

    const statusOrder = ["Approved", "Review", "Suspicious"];
    const statusMap = Object.fromEntries(
      (result?.statusDistribution || []).map((s) => [s._id, { count: s.count, amount: Math.round(s.amount) }])
    );
    const statusDistribution = statusOrder.map((status) => ({
      name: status,
      value: statusMap[status]?.count || 0,
      amount: statusMap[status]?.amount || 0,
    }));

    const categoryBreakdown = (result?.categoryBreakdown || []).map((c) => ({
      category: c._id || "Private Car",
      total: c.total,
      suspicious: c.suspicious,
      review: c.review,
      approved: c.approved,
      avgScore: Number((c.avgScore || 0).toFixed(1)),
    }));

    const topRiskDrivers = (result?.topRiskDrivers || []).map((d) => ({
      label: d._id,
      occurrences: d.occurrences,
      avgImpact: Number((d.avgImpact || 0).toFixed(1)),
    }));

    return res.json({
      kpis: {
        totalClaims: rawKpi.totalClaims,
        suspiciousCount: rawKpi.suspiciousCount,
        reviewCount: rawKpi.reviewCount,
        approvedCount: rawKpi.approvedCount,
        avgAnomalyScore: Number((rawKpi.avgAnomalyScore || 0).toFixed(1)),
        totalExposure: Math.round(rawKpi.totalExposure || 0),
        flaggedExposure: Math.round(rawKpi.flaggedExposure || 0),
        suspiciousRate:
          rawKpi.totalClaims > 0
            ? Number(((rawKpi.suspiciousCount / rawKpi.totalClaims) * 100).toFixed(1))
            : 0,
      },
      statusDistribution,
      categoryBreakdown,
      monthlyTrends,
      topRiskDrivers,
      recentFlagged: result?.recentFlagged || [],
    });
  } catch (error) {
    console.error("Dashboard aggregation error:", error);
    return res.status(500).json({ error: "Failed to aggregate dashboard statistics." });
  }
});

export default router;
