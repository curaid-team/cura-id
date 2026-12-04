import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Cpu,
  Database,
  HeartPulse,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import modelMeta from "@/lib/model-metadata.json";

export default function HomePage() {
  const accuracy = (modelMeta.holdoutTest.accuracy * 100).toFixed(1);
  const recall = (modelMeta.holdoutTest.recall * 100).toFixed(1);
  const rocAuc = modelMeta.holdoutTest.rocAuc.toFixed(4);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <nav className="bg-white/90 backdrop-blur-md border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shadow-sm">
              <HeartPulse className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">
                CURA-ID
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs text-slate-500">
                Intelligent EHR &amp; Clinical Decision Support
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-semibold text-slate-700 hover:text-teal-700 px-3 py-2"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-sm font-semibold bg-teal-700 hover:bg-teal-800 text-white px-4 py-2 rounded-xl transition shadow-sm"
            >
              Launch Portal
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Next.js + PostgreSQL RLS + ONNX Random Forest
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
                Portable Electronic Health Records with{" "}
                <span className="text-teal-700">Real-Time Risk Prediction</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                CURA-ID eliminates clinical record fragmentation by assigning every
                patient a scannable QR health identifier while evaluating encounter
                biomarkers in milliseconds using an ensemble Random Forest classifier.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold px-6 py-3 rounded-xl shadow-sm transition"
                >
                  Open Clinical Workspace
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#architecture"
                  className="inline-flex items-center gap-2 bg-white hover:bg-slate-100 text-slate-800 font-semibold px-6 py-3 rounded-xl border border-slate-300 transition"
                >
                  Explore 3-Tier Architecture
                </a>
              </div>
            </div>

            {/* Live Verified Model Card */}
            <div className="lg:col-span-5">
              <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <p className="text-xs font-mono text-teal-400 uppercase">
                      Deployed ONNX Classifier
                    </p>
                    <p className="text-lg font-bold mt-0.5">
                      Random Forest ({modelMeta.nEstimators} Trees)
                    </p>
                  </div>
                  <span className="font-mono text-xs bg-teal-500/20 text-teal-300 border border-teal-500/30 px-2.5 py-1 rounded-lg">
                    {modelMeta.modelSizeKB} KB
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/70">
                    <p className="text-[11px] text-slate-400">Accuracy</p>
                    <p className="text-xl font-mono font-bold text-emerald-400 mt-1">
                      {accuracy}%
                    </p>
                  </div>
                  <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/70">
                    <p className="text-[11px] text-slate-400">Recall</p>
                    <p className="text-xl font-mono font-bold text-teal-300 mt-1">
                      {recall}%
                    </p>
                  </div>
                  <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/70">
                    <p className="text-[11px] text-slate-400">ROC-AUC</p>
                    <p className="text-xl font-mono font-bold text-amber-300 mt-1">
                      {rocAuc}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-300 font-mono bg-slate-950/70 rounded-xl p-3.5 border border-slate-800">
                  <p className="text-teal-400 font-semibold">
                    // Verified ONNX–Scikit Parity
                  </p>
                  <p>max_depth: {modelMeta.maxDepth} | criterion: Gini Impurity</p>
                  <p>parity_diff: {modelMeta.onnxParityMaxDiff.toExponential(2)} (&lt; 1e-5)</p>
                  <p>runtime: onnxruntime-node (sub-50ms CPU)</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Architecture Highlights */}
        <section
          id="architecture"
          className="bg-white border-y border-slate-200 py-14"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-slate-900 text-center mb-10">
              Three-Tier Clinical Engineering Architecture
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
              <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50">
                <QrCode className="w-7 h-7 text-teal-700 mb-3" />
                <h3 className="font-bold text-slate-900 text-sm">
                  QR-Indexed CURA-ID
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Collision-free patient identifiers paired with printable QR cards for
                  instant multi-visit history retrieval.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50">
                <Cpu className="w-7 h-7 text-teal-700 mb-3" />
                <h3 className="font-bold text-slate-900 text-sm">
                  ONNX Random Forest
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  100-tree bagged ensemble trained via Scikit-Learn and executed natively
                  inside Next.js API routes.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50">
                <Lock className="w-7 h-7 text-teal-700 mb-3" />
                <h3 className="font-bold text-slate-900 text-sm">
                  JWT + RBAC + RLS
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Defense-in-depth access control isolating Administrator, Doctor, and
                  Patient records at the PostgreSQL row layer.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50">
                <Database className="w-7 h-7 text-teal-700 mb-3" />
                <h3 className="font-bold text-slate-900 text-sm">
                  3NF Longitudinal Store
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Indexed B-Tree timeline storage tracking vitals, diagnoses,
                  prescriptions, and risk audit logs atomically.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Academic Footer */}
      <footer className="bg-slate-900 text-slate-400 py-8 text-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-200 font-semibold">
            <Activity className="w-4 h-4 text-teal-400" />
            CURA-ID • Department of Computer Engineering, HSBPVT&apos;s GOI FOE, Kashti
          </div>
          <p className="text-center sm:text-right">
            Developed by Ugle Priya, More Priyanka, Madake Gayatri &amp; Nishi Warale
            (A.Y. 2026–27 • Guide: Prof. Joshi G. R.)
          </p>
        </div>
      </footer>
    </div>
  );
}