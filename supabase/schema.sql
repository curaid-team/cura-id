-- ============================================================
-- CURA-ID: 3NF Electronic Health Record Schema + RLS Policies
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Custom Enums
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('ADMIN', 'DOCTOR', 'PATIENT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE risk_tier_enum AS ENUM ('LOW', 'MODERATE', 'HIGH');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Profiles Table (Linked 1:1 with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'PATIENT',
  specialization TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Collision-Free CURA-ID Generator (Format: CURA-2026-XXXXXX)
CREATE OR REPLACE FUNCTION public.generate_cura_id()
RETURNS TEXT AS $$
DECLARE
  new_id TEXT;
  exists_check BOOLEAN;
BEGIN
  LOOP
    new_id := 'CURA-2026-' || LPAD(FLOOR(RANDOM() * 900000 + 100000)::TEXT, 6, '0');
    SELECT EXISTS(SELECT 1 FROM public.patients WHERE cura_id = new_id) INTO exists_check;
    EXIT WHEN NOT exists_check;
  END LOOP;
  RETURN new_id;
END;
$$ LANGUAGE plpgsql;

-- 4. Patients Table (Indexed by CURA-ID)
CREATE TABLE IF NOT EXISTS public.patients (
  cura_id VARCHAR(24) PRIMARY KEY DEFAULT public.generate_cura_id(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  dob DATE NOT NULL,
  gender VARCHAR(16) NOT NULL,
  blood_group VARCHAR(8),
  phone VARCHAR(20),
  allergies TEXT DEFAULT 'None reported',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Clinical Encounters Table (Longitudinal Vitals & Notes)
CREATE TABLE IF NOT EXISTS public.encounters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cura_id VARCHAR(24) NOT NULL REFERENCES public.patients(cura_id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  age INT NOT NULL CHECK (age BETWEEN 1 AND 120),
  bp_sys NUMERIC(5,1) NOT NULL CHECK (bp_sys BETWEEN 60 AND 260),
  glucose NUMERIC(5,1) NOT NULL CHECK (glucose BETWEEN 40 AND 600),
  cholesterol NUMERIC(5,1) NOT NULL CHECK (cholesterol BETWEEN 80 AND 500),
  bmi NUMERIC(4,1) NOT NULL CHECK (bmi BETWEEN 10 AND 70),
  diagnosis TEXT NOT NULL,
  prescription TEXT,
  notes TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Random Forest Risk Predictions Table
CREATE TABLE IF NOT EXISTS public.risk_predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  encounter_id UUID UNIQUE NOT NULL REFERENCES public.encounters(id) ON DELETE CASCADE,
  cura_id VARCHAR(24) NOT NULL REFERENCES public.patients(cura_id) ON DELETE CASCADE,
  model_version VARCHAR(32) NOT NULL DEFAULT 'rf_v1.2_onnx',
  predicted_class INT NOT NULL CHECK (predicted_class IN (0, 1)),
  rf_prob NUMERIC(5,4) NOT NULL CHECK (rf_prob BETWEEN 0 AND 1),
  risk_tier risk_tier_enum NOT NULL,
  top_features JSONB NOT NULL DEFAULT '[]'::jsonb,
  inference_latency_ms NUMERIC(6,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Lab Documents Table
CREATE TABLE IF NOT EXISTS public.lab_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cura_id VARCHAR(24) NOT NULL REFERENCES public.patients(cura_id) ON DELETE CASCADE,
  encounter_id UUID REFERENCES public.encounters(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  doc_type VARCHAR(64) NOT NULL DEFAULT 'Lab Report',
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. B-Tree Performance Indexes
CREATE INDEX IF NOT EXISTS idx_encounters_cura_recorded
  ON public.encounters (cura_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_predictions_cura_created
  ON public.risk_predictions (cura_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_docs_cura
  ON public.lab_documents (cura_id, uploaded_at DESC);

-- 9. Auto-create Profile on Supabase Auth Signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'PATIENT')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 10. Helper Function for RLS Role Lookup
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================
-- ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encounters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.risk_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_documents ENABLE ROW LEVEL SECURITY;

-- Profiles: Users read own profile; Doctors/Admins read all profiles
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.current_user_role() IN ('DOCTOR', 'ADMIN'));

CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE USING (public.current_user_role() = 'ADMIN');

-- Patients: Patients read strictly own row; Doctors/Admins full access
CREATE POLICY "patients_select" ON public.patients
  FOR SELECT USING (user_id = auth.uid() OR public.current_user_role() IN ('DOCTOR', 'ADMIN'));

CREATE POLICY "patients_insert_clinical" ON public.patients
  FOR INSERT WITH CHECK (public.current_user_role() IN ('DOCTOR', 'ADMIN'));

CREATE POLICY "patients_update_clinical" ON public.patients
  FOR UPDATE USING (public.current_user_role() IN ('DOCTOR', 'ADMIN'));

-- Encounters: Patients read own timeline; Doctors/Admins read & insert
CREATE POLICY "encounters_select" ON public.encounters
  FOR SELECT USING (
    public.current_user_role() IN ('DOCTOR', 'ADMIN')
    OR EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.cura_id = encounters.cura_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "encounters_insert_clinical" ON public.encounters
  FOR INSERT WITH CHECK (public.current_user_role() IN ('DOCTOR', 'ADMIN'));

-- Risk Predictions: Same strict isolation as Encounters
CREATE POLICY "predictions_select" ON public.risk_predictions
  FOR SELECT USING (
    public.current_user_role() IN ('DOCTOR', 'ADMIN')
    OR EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.cura_id = risk_predictions.cura_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "predictions_insert_clinical" ON public.risk_predictions
  FOR INSERT WITH CHECK (public.current_user_role() IN ('DOCTOR', 'ADMIN'));

-- Lab Documents: Patients read own docs; Doctors/Admins read & upload
CREATE POLICY "lab_docs_select" ON public.lab_documents
  FOR SELECT USING (
    public.current_user_role() IN ('DOCTOR', 'ADMIN')
    OR EXISTS (
      SELECT 1 FROM public.patients p
      WHERE p.cura_id = lab_documents.cura_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "lab_docs_insert_clinical" ON public.lab_documents
  FOR INSERT WITH CHECK (public.current_user_role() IN ('DOCTOR', 'ADMIN'));

-- Storage Bucket for Lab PDFs
INSERT INTO storage.buckets (id, name, public)
VALUES ('lab-reports', 'lab-reports', false)
ON CONFLICT (id) DO NOTHING;