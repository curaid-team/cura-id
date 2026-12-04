import { z } from "zod";

export const patientSchema = z.object({
  full_name: z.string().min(2, "Full name is required").max(120),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
  gender: z.enum(["Male", "Female", "Other"]),
  blood_group: z.string().min(1).max(8).optional().default("O+"),
  phone: z.string().max(20).optional().default(""),
  allergies: z.string().max(500).optional().default("None reported"),
});

export const encounterPredictSchema = z.object({
  cura_id: z.string().min(6, "Valid CURA-ID is required"),
  age: z.coerce.number().int().min(1, "Age must be 1–120").max(120),
  bp_sys: z.coerce.number().min(60, "Systolic BP must be 60–260 mmHg").max(260),
  glucose: z.coerce.number().min(40, "Glucose must be 40–600 mg/dL").max(600),
  cholesterol: z.coerce.number().min(80, "Cholesterol must be 80–500 mg/dL").max(500),
  bmi: z.coerce.number().min(10, "BMI must be 10–70").max(70),
  diagnosis: z.string().min(2, "Clinical diagnosis is required").max(500),
  prescription: z.string().max(1000).optional().default(""),
  notes: z.string().max(1000).optional().default(""),
});

export type EncounterPredictInput = z.infer<typeof encounterPredictSchema>;