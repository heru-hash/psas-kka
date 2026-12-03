import React from "react";
import { SCHOOL_INFO } from "../data/defaultData";

interface SchoolLetterheadProps {
  reportTitle: string;
  subtitle?: string;
}

export const SchoolLetterhead: React.FC<SchoolLetterheadProps> = ({
  reportTitle,
  subtitle,
}) => {
  return (
    <div className="flex items-center gap-4 pb-4 border-b-2 border-[#0F2337]">
      <img
        src={SCHOOL_INFO.logoUrl}
        alt={`Logo ${SCHOOL_INFO.nama}`}
        className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
      />
      <div className="flex-1 text-center sm:text-left">
        <p className="text-[11px] font-semibold tracking-wide text-slate-600">
          PEMERINTAH PROVINSI JAWA TIMUR · DINAS PENDIDIKAN
        </p>
        <h2 className="text-lg sm:text-xl font-bold text-[#0F2337] leading-tight">
          {SCHOOL_INFO.nama}
        </h2>
        <p className="text-xs font-semibold text-[#0369A1]">{SCHOOL_INFO.program}</p>
        <p className="text-[11px] text-slate-500">{SCHOOL_INFO.alamat}</p>
        <div className="mt-2 pt-1.5 border-t border-slate-200">
          <p className="text-xs sm:text-sm font-bold text-[#0F2337]">{reportTitle}</p>
          {subtitle && <p className="text-xs text-slate-600">{subtitle}</p>}
        </div>
      </div>
    </div>
  );
};
