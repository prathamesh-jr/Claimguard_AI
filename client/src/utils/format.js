export function formatCurrency(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatCompactCurrency(value) {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? "-" : "";
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
  if (abs >= 1_000) return `${sign}₹${(abs / 1_000).toFixed(1)}K`;
  return `${sign}₹${abs.toFixed(0)}`;
}

export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export const MOTOR_CATEGORIES = [
  "Private Car",
  "Two-Wheeler",
  "Commercial Vehicle",
  "EV / Electric",
];

export const POLICY_TYPES = ["Comprehensive", "Zero-Dep", "Third-Party"];

export const INDIAN_STATES = [
  { code: "MH", name: "Maharashtra" },
  { code: "DL", name: "Delhi NCR" },
  { code: "KA", name: "Karnataka" },
  { code: "TN", name: "Tamil Nadu" },
  { code: "GJ", name: "Gujarat" },
  { code: "UP", name: "Uttar Pradesh" },
  { code: "TS", name: "Telangana" },
  { code: "RJ", name: "Rajasthan" },
  { code: "KL", name: "Kerala" },
  { code: "WB", name: "West Bengal" },
  { code: "HR", name: "Haryana" },
];

export const MOTOR_INCIDENT_TYPES = [
  "Own Damage Collision",
  "Multi-Vehicle Highway Collision",
  "Vehicle Theft",
  "Hit & Run / Parked",
  "Monsoon / Flood Damage",
];

export const INDIAN_AUTHORITIES = [
  "Police (FIR)",
  "Fire Brigade",
  "Ambulance (108)",
  "RTO / Highway Patrol",
  "None",
];

export function getRiskMeta(scoreOrStatus) {
  if (typeof scoreOrStatus === "string") {
    if (scoreOrStatus === "Suspicious" || scoreOrStatus === "High Risk") {
      return {
        label: "Suspicious",
        color: "#E11D48",
        barClass: "bg-gradient-to-r from-rose-500 to-red-600",
        textClass: "text-rose-700",
        bgClass: "bg-rose-50 border-rose-200/80",
        dotClass: "bg-rose-500",
      };
    }
    if (scoreOrStatus === "Review") {
      return {
        label: "Review",
        color: "#D97706",
        barClass: "bg-gradient-to-r from-amber-400 to-amber-500",
        textClass: "text-amber-700",
        bgClass: "bg-amber-50 border-amber-200/80",
        dotClass: "bg-amber-500",
      };
    }
    return {
      label: "Approved",
      color: "#059669",
      barClass: "bg-gradient-to-r from-emerald-400 to-emerald-600",
      textClass: "text-emerald-700",
      bgClass: "bg-emerald-50 border-emerald-200/80",
      dotClass: "bg-emerald-500",
    };
  }

  const s = Number(scoreOrStatus || 0);
  if (s >= 70) return getRiskMeta("Suspicious");
  if (s >= 40) return getRiskMeta("Review");
  return getRiskMeta("Approved");
}

export const SAMPLE_HIGH_RISK_CLAIM = {
  policyNumber: "POL-IN-994218",
  vehicleRegNo: "DL-08-CK-9021",
  policyType: "Comprehensive",
  idvAmount: 980000,
  claimantName: "Vikram Singh Rathore",
  claimCategory: "Private Car",
  policyState: "DL",
  monthsAsCustomer: 4,
  age: 29,
  policyDeductible: 1000,
  policyAnnualPremium: 22800,
  incidentDate: new Date().toISOString().slice(0, 10),
  incidentType: "Vehicle Theft",
  collisionType: "Unknown",
  incidentSeverity: "Total Loss",
  authoritiesContacted: "None",
  incidentHourOfTheDay: 2,
  numberOfVehiclesInvolved: 1,
  propertyDamage: "YES",
  bodilyInjuries: 2,
  witnesses: 0,
  policeReportAvailable: "NO",
  injuryClaim: 215000,
  propertyClaim: 118000,
  vehicleClaim: 540000,
  reportDelayDays: 14,
  priorClaimsCount: 4,
  claimDescription:
    "Total loss reported late at night on isolated state highway. No witnesses, no FIR or GD entry lodged, claimant demanded urgent IMPS cash settlement and workshop bills appear altered.",
};

export const SAMPLE_NORMAL_CLAIM = {
  policyNumber: "POL-IN-402819",
  vehicleRegNo: "MH-02-EQ-4821",
  policyType: "Zero-Dep",
  idvAmount: 840000,
  claimantName: "Priya Deshmukh",
  claimCategory: "Private Car",
  policyState: "MH",
  monthsAsCustomer: 72,
  age: 39,
  policyDeductible: 1000,
  policyAnnualPremium: 15200,
  incidentDate: new Date().toISOString().slice(0, 10),
  incidentType: "Own Damage Collision",
  collisionType: "Rear Collision",
  incidentSeverity: "Minor Damage",
  authoritiesContacted: "Police (FIR)",
  incidentHourOfTheDay: 10,
  numberOfVehiclesInvolved: 2,
  propertyDamage: "NO",
  bodilyInjuries: 0,
  witnesses: 2,
  policeReportAvailable: "YES",
  injuryClaim: 0,
  propertyClaim: 6500,
  vehicleClaim: 38000,
  reportDelayDays: 1,
  priorClaimsCount: 0,
  claimDescription:
    "Rear-ended at traffic signal during morning commute in Mumbai. GD entry filed at local police station; surveyor inspected and cashless network garage GST estimate attached.",
};

export const SAMPLE_CSV_TEMPLATE = `policy_number,vehicle_reg_no,vehicle_segment,policy_type,idv_amount,months_as_customer,age,policy_state,policy_deductible,policy_annual_premium,incident_date,incident_type,collision_type,incident_severity,authorities_contacted,incident_hour_of_the_day,number_of_vehicles_involved,property_damage,bodily_injuries,witnesses,police_report_available,total_claim_amount,injury_claim,property_claim,vehicle_claim,report_delay_days,prior_claims_count,claim_description
POL-IN-MTR-101,MH-02-EQ-4821,Private Car,Zero-Dep,840000,72,39,MH,1000,15200,2026-10-12,Own Damage Collision,Rear Collision,Minor Damage,Police (FIR),9,2,NO,0,2,YES,46500,0,8500,38000,1,0,"Rear bumper impact at Mumbai traffic signal. GD entry recorded; surveyor verified authorized cashless workshop GST estimate."
POL-IN-MTR-102,DL-08-CK-9021,Private Car,Comprehensive,980000,5,28,DL,1000,22400,2026-11-03,Vehicle Theft,Unknown,Total Loss,None,2,1,YES,0,0,NO,845000,0,95000,750000,14,4,"SUV reported stolen late at night on isolated highway bypass near Delhi. No FIR/GD entry, GPS disabled, urgent IMPS cash payout demanded."
POL-IN-MTR-103,KA-03-MY-1187,Two-Wheeler,Comprehensive,92000,54,32,KA,1000,3600,2026-10-20,Hit & Run / Parked,Side Collision,Minor Damage,Police (FIR),14,1,NO,0,1,YES,14800,0,2800,12000,1,0,"Parked scooter reversed into inside Bengaluru apartment basement. CCTV footage and watchman confirmed fairing and mirror damage."
POL-IN-MTR-104,UP-16-ZN-2045,Commercial Vehicle,Third-Party,1220000,8,34,UP,2000,34800,2026-11-18,Multi-Vehicle Highway Collision,Unknown,Major Damage,None,23,4,YES,3,0,NO,980000,340000,140000,500000,11,3,"Staged commercial truck collision on unlit bypass near Noida. Conflicting driver statements and exaggerated MACT injury claim submitted."
POL-IN-MTR-105,TN-09-BW-3345,EV / Electric,Zero-Dep,1320000,66,46,TN,2000,19800,2026-11-22,Monsoon / Flood Damage,Front Collision,Minor Damage,RTO / Highway Patrol,11,1,NO,0,1,YES,68000,0,12000,56000,1,0,"Monsoon waterlogging near Chennai underpass stalled electric car. Authorized EV service center inspected battery pack and issued GST bill."
`;
