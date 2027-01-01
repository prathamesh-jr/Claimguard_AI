"""
Generate a realistic synthetic Indian Motor Insurance claims dataset (insurance_claims.csv)
for ClaimGuard AI.

Follows Indian Motor Insurance specifications:
- Currency: INR (₹)
  * Annual OD+TP Premium: ₹6,500 – ₹48,000 (two-wheelers lower, commercial/EV higher)
  * Compulsory/Voluntary Deductible: ₹1,000 / ₹2,000 / ₹5,000
  * Own Damage, Third-Party Property, PA / Third-Party Injury claims in INR
- Vehicle categories: Private Car, Two-Wheeler, Commercial Vehicle, EV / Electric
- Indian States: MH, DL, KA, TN, GJ, UP, TS, RJ, KL, WB, HR
- Indian Registration Numbers (e.g. MH-02-EQ-4821) & Policy numbers (POL-IN-100001)
- Indian Motor narratives referencing FIR / GD entry, surveyor, cashless garage,
  NCB, IDV, FASTag, monsoon waterlogging, MACT injury claims, GST bills, IMPS/UPI payout.

Replace insurance_claims.csv with a real motor insurance CSV anytime and re-run train.py.
"""

from pathlib import Path
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

SEED = 42
N_SAMPLES = 1500
FRAUD_RATE = 0.22

rng = np.random.default_rng(SEED)

NORMAL_TEMPLATES = [
    "Rear-ended at traffic signal during morning commute in city limits. FIR/GD entry filed at local police station; surveyor inspected minor bumper and dicky damage.",
    "Vehicle brushed concrete pillar while parking inside office basement. Clear CCTV footage verified with building security and cashless garage estimate submitted.",
    "Monsoon waterlogging stalled engine near underpass while returning home. Multiple society vehicles affected; RSA tow receipt and workshop inspection photos attached.",
    "Side mirror and door scraped by passing delivery tempo on narrow lane. Both drivers cooperated, GD entry recorded, and independent witness confirmed incident.",
    "Minor fender bender at junction during light rain. Third-party details exchanged, valid DL and RC verified, vehicle towed to authorized network garage.",
    "Stone kicked up by highway truck on NH-48 cracked front windshield. Standard glass replacement estimate from authorized dealer submitted with GST invoice.",
    "Driver braked on wet asphalt and slid into divider at moderate speed. Highway patrol report, FASTag toll timestamp, and repair photos attached.",
    "Parked two-wheeler/car reversed into inside apartment parking lot. Responsible owner left contact details and watchman corroborated incident time.",
    "Tree branch fell on parked vehicle during overnight storm. Municipal cleanup crew documented incident and surveyor completed spot inspection.",
    "Low-speed collision while merging onto ring road during peak traffic. Dashcam video uploaded along with cashless network workshop quote.",
    "Stray cattle crossed state highway at dusk damaging front bumper and headlamp. Police station GD entry filed and dealer parts estimate attached.",
    "Hit minor pothole on service road causing alloy rim bend and suspension damage. Same-day workshop job card and verified odometer reading submitted.",
]

FRAUD_TEMPLATES = [
    "Total loss reported late at night on isolated state highway. No witnesses, no FIR or GD entry lodged, claimant demanded urgent IMPS cash settlement.",
    "Third consecutive severe injury claim this year shortly after enhancing policy IDV. Unverified clinic billed excessive MACT treatment expenses.",
    "Claimant alleges vehicle caught fire spontaneously in empty plot days after policy renewal. Original keys missing and workshop bills appear altered.",
    "Staged multi-vehicle collision at unlit bypass intersection with conflicting driver statements. All occupants visited same clinic within hours for neck injury.",
    "High-value car/SUV allegedly stolen hours before overdue renewal lapse. GPS tracker disabled and claimant refused recorded surveyor statement.",
    "Exaggerated total body denting and painting invoice far above market IDV for minor scrape. Unregistered local workshop lacks valid GST registration.",
    "Late-night hit and run with zero independent witnesses and delayed intimation of twelve days. Photos show pre-existing rust and faded scratches.",
    "Sudden severe bodily injury claimed from barely visible parking lot tap. Same witness and local agent appear across multiple prior flagged claims.",
    "Claimant pressured for immediate NEFT/UPI payout before surveyor inspection citing urgent travel. Repair quotation issued by relative-owned garage.",
    "Duplicate GST invoices submitted for previously claimed bumper and airbag assembly. PDF metadata indicates bills were edited after accident date.",
]

INCIDENT_TYPES = [
    "Own Damage Collision",
    "Multi-Vehicle Highway Collision",
    "Vehicle Theft",
    "Hit & Run / Parked",
    "Monsoon / Flood Damage",
]
COLLISION_TYPES = ["Front Collision", "Rear Collision", "Side Collision", "Unknown"]
SEVERITIES = ["Trivial Damage", "Minor Damage", "Major Damage", "Total Loss"]
AUTHORITIES = ["Police (FIR)", "Fire Brigade", "Ambulance (108)", "RTO / Highway Patrol", "None"]
STATES = ["MH", "DL", "KA", "TN", "GJ", "UP", "TS", "RJ", "KL", "WB", "HR"]
CLAIM_CATEGORIES = ["Private Car", "Two-Wheeler", "Commercial Vehicle", "EV / Electric"]
POLICY_TYPES = ["Comprehensive", "Zero-Dep", "Third-Party"]

STATE_RTO = {
    "MH": ["01", "02", "04", "12", "14"],
    "DL": ["01", "03", "04", "08", "10"],
    "KA": ["01", "02", "03", "05", "51"],
    "TN": ["01", "02", "07", "09", "10"],
    "GJ": ["01", "03", "05", "06", "18"],
    "UP": ["14", "16", "32", "70", "80"],
    "TS": ["07", "08", "09", "10"],
    "RJ": ["01", "14", "19", "27"],
    "KL": ["01", "07", "08", "11"],
    "WB": ["01", "02", "06", "12"],
    "HR": ["26", "51", "29", "06"],
}

LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ"


def _make_reg_no(state: str) -> str:
    rto = str(rng.choice(STATE_RTO[state]))
    l1 = LETTERS[int(rng.integers(0, len(LETTERS)))]
    l2 = LETTERS[int(rng.integers(0, len(LETTERS)))]
    num = int(rng.integers(1000, 9999))
    return f"{state}-{rto}-{l1}{l2}-{num}"


def _category_scale(category: str) -> tuple[float, float, float]:
    """Return (premium_mult, claim_mult, base_idv) calibrated for Indian motor segments (INR)."""
    if category == "Two-Wheeler":
        return 0.25, 0.22, 95000.0
    if category == "Commercial Vehicle":
        return 2.1, 1.85, 1150000.0
    if category == "EV / Electric":
        return 1.35, 1.25, 1280000.0
    return 1.0, 1.0, 720000.0


def generate_dataset(output_path: Path) -> pd.DataFrame:
    rows = []
    base_date = datetime(2025, 1, 1)

    for i in range(N_SAMPLES):
        is_fraud = rng.random() < FRAUD_RATE
        incident_date = base_date + timedelta(days=int(rng.integers(0, 680)))
        state = str(rng.choice(STATES))
        claim_category = str(rng.choice(CLAIM_CATEGORIES, p=[0.48, 0.26, 0.16, 0.10]))
        policy_type = str(rng.choice(POLICY_TYPES, p=[0.50, 0.35, 0.15]))
        prem_mult, claim_mult, base_idv = _category_scale(claim_category)

        idv_amount = round(float(np.clip(rng.normal(base_idv, base_idv * 0.22), base_idv * 0.45, base_idv * 1.9)), -3)

        if is_fraud:
            months_as_customer = int(rng.integers(1, 20))
            age = int(rng.integers(21, 50))
            policy_deductible = int(rng.choice([1000, 2000, 5000], p=[0.60, 0.28, 0.12]))
            policy_annual_premium = round(float(np.clip(rng.normal(19500 * prem_mult, 4200 * prem_mult), 2200, 88000)), 0)
            incident_type = str(rng.choice(INCIDENT_TYPES, p=[0.20, 0.34, 0.28, 0.10, 0.08]))
            collision_type = str(rng.choice(COLLISION_TYPES, p=[0.22, 0.23, 0.15, 0.40]))
            incident_severity = str(rng.choice(SEVERITIES, p=[0.03, 0.12, 0.42, 0.43]))
            authorities_contacted = str(rng.choice(AUTHORITIES, p=[0.16, 0.04, 0.10, 0.08, 0.62]))
            incident_hour = int(rng.choice([0, 1, 2, 3, 4, 21, 22, 23, 14, 17], p=[0.14, 0.15, 0.14, 0.12, 0.08, 0.08, 0.10, 0.11, 0.04, 0.04]))
            number_of_vehicles = int(rng.choice([1, 2, 3, 4], p=[0.28, 0.22, 0.30, 0.20]))
            property_damage = str(rng.choice(["YES", "NO"], p=[0.80, 0.20]))
            bodily_injuries = int(rng.choice([0, 1, 2, 3], p=[0.12, 0.28, 0.38, 0.22]))
            witnesses = int(rng.choice([0, 1, 2, 3], p=[0.70, 0.18, 0.08, 0.04]))
            police_report_available = str(rng.choice(["YES", "NO"], p=[0.18, 0.82]))

            injury_claim = round(float(np.clip(rng.normal(185000 * claim_mult, 62000 * claim_mult), 18000, 750000)), -2)
            property_claim = round(float(np.clip(rng.normal(115000 * claim_mult, 38000 * claim_mult), 12000, 480000)), -2)
            vehicle_claim = round(float(np.clip(rng.normal(425000 * claim_mult, 115000 * claim_mult), 48000, 1650000)), -2)
            report_delay_days = int(np.clip(rng.normal(12, 4.8), 3, 30))
            prior_claims_count = int(rng.choice([1, 2, 3, 4, 5], p=[0.10, 0.24, 0.32, 0.24, 0.10]))
            base_desc = str(rng.choice(FRAUD_TEMPLATES))
            extra = str(rng.choice([
                " Claimant requested urgent IMPS/UPI payout.",
                " Duplicate GST invoice metadata detected.",
                " No independent witness or GD entry available.",
                " IDV was enhanced shortly before policy renewal.",
            ]))
            description = base_desc + extra
        else:
            months_as_customer = int(rng.integers(18, 180))
            age = int(rng.integers(23, 68))
            policy_deductible = int(rng.choice([1000, 2000, 5000], p=[0.35, 0.45, 0.20]))
            policy_annual_premium = round(float(np.clip(rng.normal(14500 * prem_mult, 2900 * prem_mult), 1800, 58000)), 0)
            incident_type = str(rng.choice(INCIDENT_TYPES, p=[0.36, 0.22, 0.04, 0.24, 0.14]))
            collision_type = str(rng.choice(COLLISION_TYPES, p=[0.30, 0.34, 0.30, 0.06]))
            incident_severity = str(rng.choice(SEVERITIES, p=[0.26, 0.48, 0.22, 0.04]))
            authorities_contacted = str(rng.choice(AUTHORITIES, p=[0.62, 0.06, 0.08, 0.12, 0.12]))
            incident_hour = int(rng.integers(6, 21))
            number_of_vehicles = int(rng.choice([1, 2, 3], p=[0.50, 0.42, 0.08]))
            property_damage = str(rng.choice(["YES", "NO"], p=[0.48, 0.52]))
            bodily_injuries = int(rng.choice([0, 1, 2], p=[0.68, 0.25, 0.07]))
            witnesses = int(rng.choice([0, 1, 2, 3], p=[0.12, 0.38, 0.32, 0.18]))
            police_report_available = str(rng.choice(["YES", "NO"], p=[0.84, 0.16]))

            injury_claim = round(float(np.clip(rng.normal(18000 * claim_mult, 14000 * claim_mult), 0, 140000)), -2)
            property_claim = round(float(np.clip(rng.normal(16000 * claim_mult, 11000 * claim_mult), 1000, 110000)), -2)
            vehicle_claim = round(float(np.clip(rng.normal(52000 * claim_mult, 26000 * claim_mult), 3500, 290000)), -2)
            report_delay_days = int(np.clip(rng.normal(1.4, 1.3), 0, 5))
            prior_claims_count = int(rng.choice([0, 1, 2], p=[0.70, 0.24, 0.06]))
            base_desc = str(rng.choice(NORMAL_TEMPLATES))
            extra = str(rng.choice([
                " Authorized network garage GST bill attached.",
                " Spot surveyor inspection completed cleanly.",
                " RC, valid DL, and NCB records match.",
                " Incident corroborated by witness statement.",
            ]))
            description = base_desc + extra

        total_claim_amount = round(injury_claim + property_claim + vehicle_claim, 0)

        rows.append({
            "policy_number": f"POL-IN-{100000 + i}",
            "vehicle_reg_no": _make_reg_no(state),
            "policy_type": policy_type,
            "idv_amount": idv_amount,
            "months_as_customer": months_as_customer,
            "age": age,
            "policy_state": state,
            "policy_deductible": policy_deductible,
            "policy_annual_premium": policy_annual_premium,
            "claim_category": claim_category,
            "incident_date": incident_date.strftime("%Y-%m-%d"),
            "incident_type": incident_type,
            "collision_type": collision_type,
            "incident_severity": incident_severity,
            "authorities_contacted": authorities_contacted,
            "incident_hour_of_the_day": incident_hour,
            "number_of_vehicles_involved": number_of_vehicles,
            "property_damage": property_damage,
            "bodily_injuries": bodily_injuries,
            "witnesses": witnesses,
            "police_report_available": police_report_available,
            "total_claim_amount": total_claim_amount,
            "injury_claim": injury_claim,
            "property_claim": property_claim,
            "vehicle_claim": vehicle_claim,
            "report_delay_days": report_delay_days,
            "prior_claims_count": prior_claims_count,
            "claim_description": description,
            "fraud_reported": "Y" if is_fraud else "N",
        })

    df = pd.DataFrame(rows)
    df.to_csv(output_path, index=False)
    print(
        f"Generated {len(df)} Indian motor insurance claims "
        f"({(df['fraud_reported'] == 'Y').sum()} fraud, {(df['fraud_reported'] == 'N').sum()} legitimate) -> {output_path}"
    )
    return df


if __name__ == "__main__":
    out_file = Path(__file__).parent / "insurance_claims.csv"
    generate_dataset(out_file)
