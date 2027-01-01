const ML_BASE_URL = () => (process.env.ML_SERVICE_URL || "http://127.0.0.1:5001").replace(/\/$/, "");

/**
 * Convert camelCase claim object to the snake_case payload expected by /ml-service.
 */
export function toMlPayload(claim) {
  const injury = Number(claim.injuryClaim ?? claim.injury_claim ?? 0);
  const property = Number(claim.propertyClaim ?? claim.property_claim ?? 0);
  const vehicle = Number(claim.vehicleClaim ?? claim.vehicle_claim ?? 0);
  const total = Number(claim.totalClaimAmount ?? claim.total_claim_amount ?? injury + property + vehicle);

  return {
    policy_number: claim.policyNumber ?? claim.policy_number ?? "POL-IN-NEW",
    vehicle_reg_no: claim.vehicleRegNo ?? claim.vehicle_reg_no ?? "",
    policy_type: claim.policyType ?? claim.policy_type ?? "Comprehensive",
    idv_amount: Number(claim.idvAmount ?? claim.idv_amount ?? 0),
    months_as_customer: Number(claim.monthsAsCustomer ?? claim.months_as_customer ?? 48),
    age: Number(claim.age ?? 36),
    policy_state: claim.policyState ?? claim.policy_state ?? "MH",
    policy_deductible: Number(claim.policyDeductible ?? claim.policy_deductible ?? 2000),
    policy_annual_premium: Number(claim.policyAnnualPremium ?? claim.policy_annual_premium ?? 15000),
    claim_category: claim.claimCategory ?? claim.claim_category ?? "Private Car",
    incident_date: claim.incidentDate ?? claim.incident_date ?? new Date().toISOString().slice(0, 10),
    incident_type: claim.incidentType ?? claim.incident_type ?? "Own Damage Collision",
    collision_type: claim.collisionType ?? claim.collision_type ?? "Front Collision",
    incident_severity: claim.incidentSeverity ?? claim.incident_severity ?? "Minor Damage",
    authorities_contacted: claim.authoritiesContacted ?? claim.authorities_contacted ?? "Police (FIR)",
    incident_hour_of_the_day: Number(claim.incidentHourOfTheDay ?? claim.incident_hour_of_the_day ?? 12),
    number_of_vehicles_involved: Number(claim.numberOfVehiclesInvolved ?? claim.number_of_vehicles_involved ?? 1),
    property_damage: String(claim.propertyDamage ?? claim.property_damage ?? "NO").toUpperCase(),
    bodily_injuries: Number(claim.bodilyInjuries ?? claim.bodily_injuries ?? 0),
    witnesses: Number(claim.witnesses ?? 1),
    police_report_available: String(claim.policeReportAvailable ?? claim.police_report_available ?? "YES").toUpperCase(),
    injury_claim: injury,
    property_claim: property,
    vehicle_claim: vehicle,
    total_claim_amount: total,
    report_delay_days: Number(claim.reportDelayDays ?? claim.report_delay_days ?? 1),
    prior_claims_count: Number(claim.priorClaimsCount ?? claim.prior_claims_count ?? 0),
    claim_description: claim.claimDescription ?? claim.claim_description ?? "",
  };
}

export async function predictSingleClaim(claimInput) {
  const url = `${ML_BASE_URL()}/predict`;
  const payload = toMlPayload(claimInput);

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `ML service responded with HTTP ${response.status}`);
    err.status = response.status === 503 ? 503 : 502;
    throw err;
  }
  return data;
}

export async function predictBatchCsv(fileBuffer, originalName) {
  const url = `${ML_BASE_URL()}/predict-batch`;
  const formData = new FormData();
  const blob = new Blob([fileBuffer], { type: "text/csv" });
  formData.append("file", blob, originalName || "claims.csv");

  const response = await fetch(url, {
    method: "POST",
    body: formData,
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `ML batch service responded with HTTP ${response.status}`);
    err.status = response.status === 503 ? 503 : 502;
    throw err;
  }
  return data;
}
