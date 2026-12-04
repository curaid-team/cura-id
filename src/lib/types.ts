export type UserRole = "ADMIN" | "DOCTOR" | "PATIENT";
export type RiskTier = "LOW" | "MODERATE" | "HIGH";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  specialization: string | null;
  created_at: string;
}

export interface Patient {
  cura_id: string;
  user_id: string | null;
  full_name: string;
  dob: string;
  gender: string;
  blood_group: string | null;
  phone: string | null;
  allergies: string | null;
  created_at: string;
}

export interface RiskPredictionRecord {
  id: string;
  encounter_id: string;
  cura_id: string;
  model_version: string;
  predicted_class: number;
  rf_prob: number;
  risk_tier: RiskTier;
  top_features: string[];
  inference_latency_ms: number | null;
  created_at: string;
}

export interface DoctorRef {
  full_name: string;
  specialization: string | null;
}

export interface EncounterWithRelations {
  id: string;
  cura_id: string;
  doctor_id: string;
  age: number;
  bp_sys: number;
  glucose: number;
  cholesterol: number;
  bmi: number;
  diagnosis: string;
  prescription: string | null;
  notes: string | null;
  recorded_at: string;
  risk_predictions: RiskPredictionRecord | RiskPredictionRecord[] | null;
  profiles?: DoctorRef | DoctorRef[] | null;
}

export function normalizePrediction(
  rp: EncounterWithRelations["risk_predictions"]
): RiskPredictionRecord | null {
  if (!rp) return null;
  return Array.isArray(rp) ? rp[0] ?? null : rp;
}

export function normalizeDoctor(
  doc: EncounterWithRelations["profiles"]
): DoctorRef | null {
  if (!doc) return null;
  return Array.isArray(doc) ? doc[0] ?? null : doc;
}