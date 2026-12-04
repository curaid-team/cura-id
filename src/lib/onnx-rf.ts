import path from "path";
import modelMeta from "./model-metadata.json";
import rfTreesData from "./rf-trees.json";

export interface RiskPredictionResult {
  modelVersion: string;
  predictedClass: 0 | 1;
  riskProbability: number;
  riskTier: "LOW" | "MODERATE" | "HIGH";
  inferenceLatencyMs: number;
  topDrivers: string[];
}

interface ExportedTree {
  l: number[];
  r: number[];
  f: number[];
  t: number[];
  p: number[];
}

const RF_TREES = rfTreesData as ExportedTree[];

const CLINICAL_BASELINES: Record<
  string,
  { label: string; threshold: number; scale: number }
> = {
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

function evaluateExportedForest(features: number[]): { label: 0 | 1; prob: number } {
  let probSum = 0;
  for (let i = 0; i < RF_TREES.length; i++) {
    const tr = RF_TREES[i];
    let idx = 0;
    while (tr.l[idx] !== -1) {
      idx = features[tr.f[idx]] <= tr.t[idx] ? tr.l[idx] : tr.r[idx];
    }
    probSum += tr.p[idx];
  }
  const prob = probSum / RF_TREES.length;
  return { label: prob >= 0.5 ? 1 : 0, prob };
}

let cachedOnnxSession: unknown = null;
let onnxUnavailable = false;

async function tryOnnxInference(
  features: number[]
): Promise<{ label: 0 | 1; prob: number } | null> {
  if (onnxUnavailable) return null;
  try {
    const ort = await import("onnxruntime-node");
    if (!cachedOnnxSession) {
      const modelPath = path.join(
        process.cwd(),
        "public",
        "models",
        "cura_rf_model.onnx"
      );
      cachedOnnxSession = await ort.InferenceSession.create(modelPath, {
        executionProviders: ["cpu"],
      });
    }
    const session = cachedOnnxSession as import("onnxruntime-node").InferenceSession;
    const tensor = new ort.Tensor("float32", Float32Array.from(features), [1, 5]);
    const outputs = await session.run({ [session.inputNames[0]]: tensor });
    const rawLabel = Number(outputs[session.outputNames[0]].data[0]);
    const probData = outputs[session.outputNames[1]].data as Float32Array;
    return { label: rawLabel === 1 ? 1 : 0, prob: Number(probData[1]) };
  } catch {
    onnxUnavailable = true;
    return null;
  }
}

export async function runRandomForestInference(vitals: {
  age: number;
  bp_sys: number;
  glucose: number;
  cholesterol: number;
  bmi: number;
}): Promise<RiskPredictionResult> {
  const start = performance.now();
  const featureVector = [
    vitals.age,
    vitals.bp_sys,
    vitals.glucose,
    vitals.cholesterol,
    vitals.bmi,
  ];

  // Attempt native ONNX Runtime first; seamlessly fall back to exact exported CART forest
  const onnxResult = await tryOnnxInference(featureVector);
  const { label, prob } = onnxResult ?? evaluateExportedForest(featureVector);

  const riskProbability = Number(Math.min(1, Math.max(0, prob)).toFixed(4));
  const riskTier: "LOW" | "MODERATE" | "HIGH" =
    riskProbability >= 0.7 ? "HIGH" : riskProbability >= 0.35 ? "MODERATE" : "LOW";

  const inferenceLatencyMs = Number(Math.max(0.4, performance.now() - start).toFixed(2));

  const topDrivers = computeTopDrivers({
    age: vitals.age,
    systolic_bp: vitals.bp_sys,
    fasting_glucose: vitals.glucose,
    cholesterol: vitals.cholesterol,
    bmi: vitals.bmi,
  });

  return {
    modelVersion: modelMeta.modelVersion,
    predictedClass: label,
    riskProbability,
    riskTier,
    inferenceLatencyMs,
    topDrivers,
  };
}