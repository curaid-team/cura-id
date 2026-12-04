"use client";

import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, Droplets, Printer, ShieldCheck } from "lucide-react";
import type { Patient } from "@/lib/types";

interface QrCardProps {
  patient: Patient;
}

export function QrCard({ patient }: QrCardProps) {
  const qrPayload = JSON.stringify({
    cura_id: patient.cura_id,
    name: patient.full_name,
    blood_group: patient.blood_group ?? "N/A",
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-teal-700 to-slate-900 px-5 py-3.5 flex items-center justify-between text-white">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-teal-300" />
          <div>
            <p className="text-xs uppercase tracking-wider text-teal-200 font-semibold">
              CURA-ID Digital Health Card
            </p>
            <p className="font-mono text-sm font-bold">{patient.cura_id}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 text-xs bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-lg transition cursor-pointer print:hidden"
        >
          <Printer className="w-3.5 h-3.5" />
          Print Card
        </button>
      </div>

      <div className="p-5 flex flex-col sm:flex-row items-center gap-5">
        <div className="p-3 bg-white rounded-xl border-2 border-teal-600/20 shadow-inner shrink-0">
          <QRCodeSVG value={qrPayload} size={118} level="M" />
        </div>

        <div className="flex-1 w-full space-y-2 text-sm">
          <div>
            <p className="text-xs text-slate-500">Patient Full Name</p>
            <p className="text-base font-bold text-slate-900">{patient.full_name}</p>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
              <p className="text-[11px] text-slate-500">DOB</p>
              <p className="font-semibold text-slate-800 text-xs">{patient.dob}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
              <p className="text-[11px] text-slate-500">Gender</p>
              <p className="font-semibold text-slate-800 text-xs">{patient.gender}</p>
            </div>
            <div className="bg-rose-50 rounded-lg p-2 border border-rose-100">
              <p className="text-[11px] text-rose-600 flex items-center gap-1">
                <Droplets className="w-3 h-3" /> Blood
              </p>
              <p className="font-bold text-rose-700 text-xs">
                {patient.blood_group || "N/A"}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Allergies: </span>
              <span>{patient.allergies || "None reported"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}