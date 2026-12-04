import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { encounterPredictSchema } from "@/lib/validation";
import { runRandomForestInference } from "@/lib/onnx-rf";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || !["DOCTOR", "ADMIN"].includes(profile.role)) {
      return NextResponse.json(
        { error: "Forbidden: Clinical encounter logging requires DOCTOR or ADMIN privileges." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = encounterPredictSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Physiological biomarker validation failed",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 422 }
      );
    }

    const input = parsed.data;

    const { data: patient } = await supabase
      .from("patients")
      .select("cura_id")
      .eq("cura_id", input.cura_id)
      .maybeSingle();

    if (!patient) {
      return NextResponse.json({ error: "CURA-ID not found." }, { status: 404 });
    }

    const prediction = await runRandomForestInference({
      age: input.age,
      bp_sys: input.bp_sys,
      glucose: input.glucose,
      cholesterol: input.cholesterol,
      bmi: input.bmi,
    });

    const { data: encounter, error: encError } = await supabase
      .from("encounters")
      .insert({
        cura_id: input.cura_id,
        doctor_id: user.id,
        age: input.age,
        bp_sys: input.bp_sys,
        glucose: input.glucose,
        cholesterol: input.cholesterol,
        bmi: input.bmi,
        diagnosis: input.diagnosis,
        prescription: input.prescription,
        notes: input.notes,
      })
      .select()
      .single();

    if (encError || !encounter) {
      return NextResponse.json(
        { error: encError?.message ?? "Failed to save clinical encounter." },
        { status: 500 }
      );
    }

    const { error: predError } = await supabase.from("risk_predictions").insert({
      encounter_id: encounter.id,
      cura_id: input.cura_id,
      model_version: prediction.modelVersion,
      predicted_class: prediction.predictedClass,
      rf_prob: prediction.riskProbability,
      risk_tier: prediction.riskTier,
      top_features: prediction.topDrivers,
      inference_latency_ms: prediction.inferenceLatencyMs,
    });

    if (predError) {
      return NextResponse.json({ error: predError.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        curaId: input.cura_id,
        encounterId: encounter.id,
        recordedAt: encounter.recorded_at,
        vitals: {
          age: input.age,
          systolicBP: input.bp_sys,
          fastingGlucose: input.glucose,
          cholesterol: input.cholesterol,
          bmi: input.bmi,
        },
        prediction,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected prediction error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}