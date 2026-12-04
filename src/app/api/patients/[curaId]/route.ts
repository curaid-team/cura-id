import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ curaId: string }> }
) {
  const { curaId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: patient, error: patientErr } = await supabase
    .from("patients")
    .select("*")
    .eq("cura_id", curaId)
    .maybeSingle();

  if (patientErr) {
    return NextResponse.json({ error: patientErr.message }, { status: 500 });
  }
  if (!patient) {
    return NextResponse.json(
      { error: "Patient record not found or access restricted by RLS." },
      { status: 404 }
    );
  }

  const { data: encounters, error: encErr } = await supabase
    .from("encounters")
    .select("*, risk_predictions(*), profiles:doctor_id(full_name, specialization)")
    .eq("cura_id", curaId)
    .order("recorded_at", { ascending: false });

  if (encErr) {
    return NextResponse.json({ error: encErr.message }, { status: 500 });
  }

  return NextResponse.json({ patient, encounters: encounters ?? [] });
}