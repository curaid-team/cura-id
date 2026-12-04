"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Activity,
  Calendar,
  FileText,
  Plus,
  QrCode,
  Search,
  Sparkles,
  Stethoscope,
  UserPlus,
  X,
} from "lucide-react";
import { QrCard } from "./QrCard";
import { RiskBadge } from "./RiskBadge";
import {
  normalizeDoctor,
  normalizePrediction,
  type EncounterWithRelations,
  type Patient,
  type RiskTier,
} from "@/lib/types";

interface DoctorWorkspaceProps {
  initialPatients: Patient[];
}

interface LivePredictionBanner {
  curaId: string;
  riskProbability: number;
  riskTier: RiskTier;
  topDrivers: string[];
  inferenceLatencyMs: number;
  modelVersion: string;
}

export function DoctorWorkspace({ initialPatients }: DoctorWorkspaceProps) {
  const [patients, setPatients] = useState<Patient[]>(initialPatients);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCuraId, setSelectedCuraId] = useState<string>(
    initialPatients[0]?.cura_id ?? ""
  );
  const [activePatient, setActivePatient] = useState<Patient | null>(
    initialPatients[0] ?? null
  );
  const [encounters, setEncounters] = useState<EncounterWithRelations[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  // Register Patient Modal
  const [showRegister, setShowRegister] = useState(false);
  const [regForm, setRegForm] = useState({
    full_name: "",
    dob: "1985-06-15",
    gender: "Male",
    blood_group: "B+",
    phone: "",
    allergies: "None reported",
  });
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState("");

  // Encounter + RF Prediction Form
  const [vitalsForm, setVitalsForm] = useState({
    age: "52",
    bp_sys: "146",
    glucose: "158",
    cholesterol: "234",
    bmi: "28.6",
    diagnosis: "",
    prescription: "",
    notes: "",
  });
  const [predictBusy, setPredictBusy] = useState(false);
  const [predictError, setPredictError] = useState("");
  const [latestPrediction, setLatestPrediction] = useState<LivePredictionBanner | null>(
    null
  );
  const [showQrModal, setShowQrModal] = useState(false);

  const fetchPatientDetails = useCallback(
    async (curaId: string, preserveBanner = false) => {
      if (!curaId) return;
      setLoadingTimeline(true);
      if (!preserveBanner) {
        setLatestPrediction(null);
      }
      setPredictError("");
      try {
        const res = await fetch(`/api/patients/${encodeURIComponent(curaId)}`);
        if (!res.ok) return;
        const data = await res.json();
        setActivePatient(data.patient);
        setEncounters(data.encounters ?? []);
      } finally {
        setLoadingTimeline(false);
      }
    },
    []
  );

  useEffect(() => {
    if (selectedCuraId) {
      fetchPatientDetails(selectedCuraId);
    }
  }, [selectedCuraId, fetchPatientDetails]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/patients?q=${encodeURIComponent(searchTerm)}`);
    if (res.ok) {
      const data = await res.json();
      setPatients(data.patients ?? []);
      if (data.patients?.length > 0) {
        setSelectedCuraId(data.patients[0].cura_id);
      }
    }
  }

  async function handleRegisterPatient(e: React.FormEvent) {
    e.preventDefault();
    setRegBusy(true);
    setRegError("");
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setRegError(data.error || "Failed to register patient.");
        return;
      }
      const created: Patient = data.patient;
      setPatients((prev) => [created, ...prev]);
      setSelectedCuraId(created.cura_id);
      setShowRegister(false);
      setRegForm({
        full_name: "",
        dob: "1985-06-15",
        gender: "Male",
        blood_group: "B+",
        phone: "",
        allergies: "None reported",
      });
    } finally {
      setRegBusy(false);
    }
  }

async function handleRunPrediction(e: React.FormEvent) {
    e.preventDefault();
    if (!activePatient) return;
    setPredictBusy(true);
    setPredictError("");

    try {
      const res = await fetch("/api/encounters/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cura_id: activePatient.cura_id,
          age: Number(vitalsForm.age),
          bp_sys: Number(vitalsForm.bp_sys),
          glucose: Number(vitalsForm.glucose),
          cholesterol: Number(vitalsForm.cholesterol),
          bmi: Number(vitalsForm.bmi),
          diagnosis: vitalsForm.diagnosis,
          prescription: vitalsForm.prescription,
          notes: vitalsForm.notes,
        }),
      });

      const rawText = await res.text();
      let data: Record<string, any> = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        setPredictError(`Server returned HTTP ${res.status}: ${rawText.slice(0, 140)}`);
        return;
      }

      if (!res.ok) {
        setPredictError(data.error || "Validation failed. Check clinical vital bounds.");
        return;
      }

      setLatestPrediction({
        curaId: data.curaId,
        riskProbability: data.prediction.riskProbability,
        riskTier: data.prediction.riskTier,
        topDrivers: data.prediction.topDrivers,
        inferenceLatencyMs: data.prediction.inferenceLatencyMs,
        modelVersion: data.prediction.modelVersion,
      });

      setVitalsForm((prev) => ({
        ...prev,
        diagnosis: "",
        prescription: "",
        notes: "",
      }));

      await fetchPatientDetails(activePatient.cura_id, true);
    } catch (err) {
      setPredictError(
        err instanceof Error ? err.message : "Network error while running prediction."
      );
    } finally {
      setPredictBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Patient Directory & CURA-ID Lookup */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Search className="w-4 h-4 text-teal-700" />
              CURA-ID Patient Lookup
            </h2>
            <button
              type="button"
              onClick={() => setShowRegister(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white px-2.5 py-1.5 rounded-lg transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              New Patient
            </button>
          </div>

          <form onSubmit={handleSearch} className="flex gap-2 mb-3">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="CURA-2026-XXXXXX or Name"
              className="flex-1 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
            <button
              type="submit"
              className="px-3 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              Find
            </button>
          </form>

          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {patients.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No patients registered yet. Click <strong>New Patient</strong> to issue
                your first CURA-ID.
              </div>
            ) : (
              patients.map((p) => {
                const isSelected = p.cura_id === selectedCuraId;
                return (
                  <button
                    key={p.cura_id}
                    type="button"
                    onClick={() => setSelectedCuraId(p.cura_id)}
                    className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? "bg-teal-50/80 border-teal-600 shadow-xs"
                        : "bg-white border-slate-200 hover:border-teal-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-teal-800">
                        {p.cura_id}
                      </span>
                      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-100">
                        {p.blood_group || "N/A"}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1">
                      {p.full_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.gender} • DOB: {p.dob}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Right Column: Active Patient Banner + RF Risk Engine + Timeline */}
      <section className="lg:col-span-8 space-y-6">
        {!activePatient ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <Stethoscope className="w-10 h-10 text-teal-600 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-900">
              Select or Register a Patient
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Choose a patient from the CURA-ID directory or register a new patient to
              generate their QR Health Card and run real-time Random Forest risk
              assessment.
            </p>
          </div>
        ) : (
          <>
            {/* Pinned Clinical Patient Banner */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-teal-100 text-teal-900 px-2.5 py-1 rounded-md">
                      {activePatient.cura_id}
                    </span>
                    <span className="text-xs font-semibold bg-rose-100 text-rose-800 px-2 py-1 rounded-md">
                      Blood: {activePatient.blood_group || "N/A"}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 mt-2">
                    {activePatient.full_name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activePatient.gender} • DOB: {activePatient.dob}
                    {activePatient.phone ? ` • Phone: ${activePatient.phone}` : ""}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQrModal((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-lg transition cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  {showQrModal ? "Hide QR Card" : "Show QR Health Card"}
                </button>
              </div>

              <div className="mt-3 px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900">
                <strong className="font-bold">Allergy Alert: </strong>
                {activePatient.allergies || "None reported"}
              </div>

              {showQrModal && (
                <div className="mt-4">
                  <QrCard patient={activePatient} />
                </div>
              )}
            </div>

            {/* Clinical Encounter & ONNX Random Forest Risk Engine */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-700" />
                    Log Encounter &amp; Run Random Forest Risk Prediction
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Evaluates physiological biomarkers via ONNX Runtime (B=100 trees,
                    max depth 12) and commits atomically to PostgreSQL.
                  </p>
                </div>
              </div>

              {predictError && (
                <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
                  {predictError}
                </div>
              )}

              {latestPrediction && (
                <div className="mb-4">
                  <RiskBadge
                    tier={latestPrediction.riskTier}
                    probability={latestPrediction.riskProbability}
                    topDrivers={latestPrediction.topDrivers}
                    latencyMs={latestPrediction.inferenceLatencyMs}
                  />
                </div>
              )}

              <form onSubmit={handleRunPrediction} className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Age (yrs)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={120}
                      value={vitalsForm.age}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, age: e.target.value })
                      }
                      className="w-full text-sm px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Systolic BP
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      min={60}
                      max={260}
                      value={vitalsForm.bp_sys}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, bp_sys: e.target.value })
                      }
                      className="w-full text-sm px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Glucose (mg/dL)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      min={40}
                      max={600}
                      value={vitalsForm.glucose}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, glucose: e.target.value })
                      }
                      className="w-full text-sm px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cholesterol
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      min={80}
                      max={500}
                      value={vitalsForm.cholesterol}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, cholesterol: e.target.value })
                      }
                      className="w-full text-sm px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      BMI (kg/m²)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      min={10}
                      max={70}
                      value={vitalsForm.bmi}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, bmi: e.target.value })
                      }
                      className="w-full text-sm px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Clinical Diagnosis *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Stage 1 Hypertension / Metabolic Checkup"
                      value={vitalsForm.diagnosis}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, diagnosis: e.target.value })
                      }
                      className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Prescription
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Metformin 500mg OD, Amlodipine 5mg"
                      value={vitalsForm.prescription}
                      onChange={(e) =>
                        setVitalsForm({ ...vitalsForm, prescription: e.target.value })
                      }
                      className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Consultation Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Follow-up recommendations, diet guidance, lab orders..."
                    value={vitalsForm.notes}
                    onChange={(e) =>
                      setVitalsForm({ ...vitalsForm, notes: e.target.value })
                    }
                    className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>

                <button
                  type="submit"
                  disabled={predictBusy}
                  className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition cursor-pointer"
                >
                  <Activity className="w-4 h-4" />
                  {predictBusy
                    ? "Running ONNX Random Forest..."
                    : "Save Encounter & Predict Risk"}
                </button>
              </form>
            </div>

            {/* Longitudinal Health Timeline */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-4">
                <Calendar className="w-4 h-4 text-teal-700" />
                Longitudinal EHR Timeline ({encounters.length})
              </h3>

              {loadingTimeline ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Loading medical timeline...
                </p>
              ) : encounters.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  No encounters recorded yet for {activePatient.cura_id}.
                </p>
              ) : (
                <div className="space-y-4">
                  {encounters.map((enc) => {
                    const pred = normalizePrediction(enc.risk_predictions);
                    const doc = normalizeDoctor(enc.profiles);
                    return (
                      <div
                        key={enc.id}
                        className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {enc.diagnosis}
                            </p>
                            <p className="text-xs text-slate-500">
                              {new Date(enc.recorded_at).toLocaleString()} •{" "}
                              {doc ? `Dr. ${doc.full_name}` : "Attending Clinician"}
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

                        <div className="grid grid-cols-5 gap-2 text-center font-mono text-xs">
                          <div className="bg-white rounded-lg p-2 border border-slate-200">
                            <span className="block text-[10px] text-slate-400">AGE</span>
                            <span className="font-bold">{enc.age}</span>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-slate-200">
                            <span className="block text-[10px] text-slate-400">BP</span>
                            <span className="font-bold">{enc.bp_sys}</span>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-slate-200">
                            <span className="block text-[10px] text-slate-400">GLU</span>
                            <span className="font-bold">{enc.glucose}</span>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-slate-200">
                            <span className="block text-[10px] text-slate-400">CHOL</span>
                            <span className="font-bold">{enc.cholesterol}</span>
                          </div>
                          <div className="bg-white rounded-lg p-2 border border-slate-200">
                            <span className="block text-[10px] text-slate-400">BMI</span>
                            <span className="font-bold">{enc.bmi}</span>
                          </div>
                        </div>

                        {enc.prescription && (
                          <p className="text-xs text-slate-700 flex items-start gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                            <span>
                              <strong>Rx:</strong> {enc.prescription}
                            </span>
                          </p>
                        )}
                        {enc.notes && (
                          <p className="text-xs text-slate-600 italic">{enc.notes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {/* Register New Patient Modal */}
      {showRegister && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal-700" />
                Register Patient &amp; Issue CURA-ID
              </h3>
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {regError && (
              <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {regError}
              </div>
            )}

            <form onSubmit={handleRegisterPatient} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={regForm.full_name}
                  onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth *
                  </label>
                  <input
                    type="date"
                    required
                    value={regForm.dob}
                    onChange={(e) => setRegForm({ ...regForm, dob: e.target.value })}
                    className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender *
                  </label>
                  <select
                    value={regForm.gender}
                    onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}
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
                    value={regForm.blood_group}
                    onChange={(e) =>
                      setRegForm({ ...regForm, blood_group: e.target.value })
                    }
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
                    Contact Number
                  </label>
                  <input
                    type="text"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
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
                  value={regForm.allergies}
                  onChange={(e) => setRegForm({ ...regForm, allergies: e.target.value })}
                  className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <button
                type="submit"
                disabled={regBusy}
                className="w-full bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-xl transition cursor-pointer mt-2"
              >
                {regBusy ? "Issuing CURA-ID..." : "Create Patient Record & QR"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}