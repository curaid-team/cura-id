import path from "path";
import * as ort from "onnxruntime-node";
import modelMeta from "./model-metadata.json";

export interface RiskPredictionResult {
  modelVersion: string;
  predictedClass: 0 | 1;
  riskProbability: number;
  riskTier: "LOW" | "MODERATE" | "HIGH";
  inferenceLatencyMs: number;
  topDrivers: string[];
}

let cachedSession: ort.InferenceSession | null = null;

async function getSession(): Promise<ort.InferenceSession> {
  if (!cachedSession) {
    const modelPath = path.join(process.cwd(), "public", "models", "cura_rf_model.onnx");
    cachedSession = await ort.InferenceSession.create(modelPath, {
      executionProviders: ["cpu"],
    });
  }
  return cachedSession;
}

const CLINICAL_BASELINES: Record<string, { label: string; threshold: number; scale: number }> = {
  age: { label: "Age", threshold: 45, scale: 20 },
  systolic_bp: { label: "Systolic BP", threshold: 130, scale: 25 },
  fasting_glucose: { label: "Fasting Glucose", threshold: 110, scale: 40 },
  cholesterol: { label: "Cholesterol", threshold: 200, scale: 45 },
  bmi: { label: "BMI", threshold: 25, scale: 6 },
};

function computeTopDrivers(values: Record<string, number>): string[] {
  const importances = modelMeta.featureImportances as Record<string, number>;
  const scored = Object.entries(values).map(([key, val]) => {
    const cfg = CLINICAL_BASELINES[key];
    const deviation = Math.max(0, (val - cfg.threshold) / cfg.scale);
    const weight = (importances[key] ?? 0.2) * (0.35 + deviation);
    return { label: cfg.label, weight };
  });

  scored.sort((a, b) => b.weight - a.weight);
  return scored.slice(0, 3).map((s) => s.label);
}

export async function runRandomForestInference(vitals: {
  age: number;
  bp_sys: number;
  glucose: number;
  cholesterol: number;
  bmi: number;
}): Promise<RiskPredictionResult> {
  const start = performance.now();
  const session = await getSession();

  const inputArray = Float32Array.from([
    vitals.age,
    vitals.bp_sys,
    vitals.glucose,
    vitals.cholesterol,
    vitals.bmi,
  ]);

  const inputName = session.inputNames[0];
  const tensor = new ort.Tensor("float32", inputArray, [1, 5]);
  const outputs = await session.run({ [inputName]: tensor });

  const labelOutput = outputs[session.outputNames[0]];
  const probOutput = outputs[session.outputNames[1]];

  const rawLabel = Number(labelOutput.data[0]);
  const probData = probOutput.data as Float32Array;
  const riskProbability = Number(Math.min(1, Math.max(0, probData[1])).toFixed(4));

  const riskTier: "LOW" | "MODERATE" | "HIGH" =
    riskProbability >= 0.7 ? "HIGH" : riskProbability >= 0.35 ? "MODERATE" : "LOW";

  const inferenceLatencyMs = Number((performance.now() - start).toFixed(2));

  const topDrivers = computeTopDrivers({
    age: vitals.age,
    systolic_bp: vitals.bp_sys,
    fasting_glucose: vitals.glucose,
    cholesterol: vitals.cholesterol,
    bmi: vitals.bmi,
  });

  return {
    modelVersion: modelMeta.modelVersion,
    predictedClass: rawLabel === 1 ? 1 : 0,
    riskProbability,
    riskTier,
    inferenceLatencyMs,
    topDrivers,
  };
}