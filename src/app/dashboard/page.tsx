import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardHeader } from "@/components/DashboardHeader";
import { DoctorWorkspace } from "@/components/DoctorWorkspace";
import { PatientWorkspace } from "@/components/PatientWorkspace";
import modelMeta from "@/lib/model-metadata.json";
import type { EncounterWithRelations, Patient, Profile } from "@/lib/types";

async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const profile: Profile = profileData ?? {
    id: user.id,
    email: user.email ?? "",
    full_name: user.user_metadata?.full_name ?? "CURA-ID User",
    role: user.user_metadata?.role ?? "PATIENT",
    specialization: null,
    created_at: new Date().toISOString(),
  };

  if (profile.role === "PATIENT") {
    const { data: myPatient } = await supabase
      .from("patients")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    let myEncounters: EncounterWithRelations[] = [];
    if (myPatient) {
      const { data: encData } = await supabase
        .from("encounters")
        .select("*, risk_predictions(*), profiles:doctor_id(full_name, specialization)")
        .eq("cura_id", myPatient.cura_id)
        .order("recorded_at", { ascending: false });
      myEncounters = (encData as EncounterWithRelations[] | null) ?? [];
    }

    return (
      <div className="min-h-screen bg-slate-50">
        <DashboardHeader profile={profile} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <PatientWorkspace
            defaultName={profile.full_name}
            initialPatient={(myPatient as Patient | null) ?? null}
            initialEncounters={myEncounters}
          />
        </main>
      </div>
    );
  }

  // DOCTOR or ADMIN workspace
  const { data: patientsData } = await supabase
    .from("patients")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  const initialPatients = (patientsData as Patient[] | null) ?? [];

  let totalEncounters = 0;
  let totalUsers = 0;
  if (profile.role === "ADMIN") {
    const [encCount, userCount] = await Promise.all([
      supabase.from("encounters").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
    ]);
    totalEncounters = encCount.count ?? 0;
    totalUsers = userCount.count ?? 0;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <DashboardHeader profile={profile} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {profile.role === "ADMIN" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Registered Accounts</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalUsers}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Issued CURA-IDs</p>
              <p className="text-2xl font-bold text-teal-700 mt-1">
                {initialPatients.length}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">Logged Encounters</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalEncounters}</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <p className="text-xs text-slate-500">RF Holdout Recall</p>
              <p className="text-2xl font-mono font-bold text-emerald-700 mt-1">
                {(modelMeta.holdoutTest.recall * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        )}

        <DoctorWorkspace initialPatients={initialPatients} />
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Loading CURA-ID clinical workspace...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}