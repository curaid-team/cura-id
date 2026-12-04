"use client";

import { useState } from "react";
import { Calendar, FileText, ShieldCheck } from "lucide-react";
import { QrCard } from "./QrCard";
import { RiskBadge } from "./RiskBadge";
import {
  normalizeDoctor,
  normalizePrediction,
  type EncounterWithRelations,
  type Patient,
} from "@/lib/types";

interface PatientWorkspaceProps {
  defaultName: string;
  initialPatient: Patient | null;
  initialEncounters: EncounterWithRelations[];
}

export function PatientWorkspace({
  defaultName,
  initialPatient,
  initialEncounters,
}: PatientWorkspaceProps) {
  const [patient, setPatient] = useState<Patient | null>(initialPatient);
  const [encounters] = useState<EncounterWithRelations[]>(initialEncounters);
  const [form, setForm] = useState({
    full_name: defaultName,
    dob: "2000-01-15",
    gender: "Female",
    blood_group: "O+",
    phone: "",
    allergies: "None reported",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/patients/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not activate CURA-ID profile.");
        return;
      }
      setPatient(data.patient);
    } finally {
      setBusy(false);
    }
  }

  if (!patient) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 text-teal-700 mb-2">
          <ShieldCheck className="w-5 h-5" />
          <h2 className="text-lg font-bold text-slate-900">
            Activate Your CURA-ID Health Card
          </h2>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Complete your clinical baseline once to generate your collision-free CURA-ID
          and printable QR code.
        </p>

        {error && (
          <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleActivate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date of Birth
              </label>
              <input
                type="date"
                required
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gender
              </label>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Blood Group
              </label>
              <select
                value={form.blood_group}
                onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Known Allergies
            </label>
            <input
              type="text"
              value={form.allergies}
              onChange={(e) => setForm({ ...form, allergies: e.target.value })}
              className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-xl transition cursor-pointer"
          >
            {busy ? "Generating CURA-ID..." : "Generate My CURA-ID & QR Card"}
          </button>
        </form>
      </div>
    );
  }

  const latestPred =
    encounters.length > 0 ? normalizePrediction(encounters[0].risk_predictions) : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <QrCard patient={patient} />

      {latestPred && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Latest Random Forest Clinical Risk Screening
          </h3>
          <RiskBadge
            tier={latestPred.risk_tier}
            probability={Number(latestPred.rf_prob)}
            topDrivers={latestPred.top_features ?? []}
            latencyMs={latestPred.inference_latency_ms}
          />
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
          <Calendar className="w-4 h-4 text-teal-700" />
          My Verified Health Timeline ({encounters.length})
        </h3>

        {encounters.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No clinical encounters recorded yet. Share your CURA-ID (
            <span className="font-mono font-bold text-teal-800">{patient.cura_id}</span>)
            with your doctor during your next consultation.
          </p>
        ) : (
          <div className="space-y-4">
            {encounters.map((enc) => {
              const pred = normalizePrediction(enc.risk_predictions);
              const doc = normalizeDoctor(enc.profiles);
              return (
                <div
                  key={enc.id}
                  className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{enc.diagnosis}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(enc.recorded_at).toLocaleString()} •{" "}
                        {doc ? `Dr. ${doc.full_name}` : "Clinician"}
                      </p>
                    </div>
                    {pred && (
                      <RiskBadge
                        tier={pred.risk_tier}
                        probability={Number(pred.rf_prob)}
                        compact
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 font-mono text-xs text-slate-700">
                    <span className="bg-white px-2 py-1 rounded border border-slate-200">
                      BP: {enc.bp_sys} mmHg
                    </span>
                    <span className="bg-white px-2 py-1 rounded border border-slate-200">
                      Glucose: {enc.glucose} mg/dL
                    </span>
                    <span className="bg-white px-2 py-1 rounded border border-slate-200">
                      Cholesterol: {enc.cholesterol} mg/dL
                    </span>
                    <span className="bg-white px-2 py-1 rounded border border-slate-200">
                      BMI: {enc.bmi}
                    </span>
                  </div>
                  {enc.prescription && (
                    <p className="text-xs text-slate-700 flex items-start gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                      <span>
                        <strong>Prescription:</strong> {enc.prescription}
                      </span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}