import React from 'react';
import { ArrowUpRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { ScreenId } from '../types';

interface Props {
  onNavigate: (screen: ScreenId) => void;
}

export const OverviewScreen: React.FC<Props> = ({ onNavigate }) => {
  const standards = [
    'FDA 21 CFR 801',
    'EU MDR 2017/745',
    'ISO 15223-1',
    'ISO 20417',
    'GS1 UDI',
    '21 CFR PART 11',
  ];

  const pillars = [
    {
      num: '01',
      tag: 'KNOWLEDGE GRAPH',
      title: 'Smart Change Impact Graph',
      desc: 'Trace PLM & ERP dependencies across medical device SKUs, target markets, and official languages in seconds.',
      target: 'intake' as ScreenId,
    },
    {
      num: '02',
      tag: 'LOCAL QWEN RAG + GUARD',
      title: 'Clause-Cited AI & Numeric Guard',
      desc: 'Draft warnings from verified regulatory clauses with deterministic unit & numeric locks (°C, mm, GTIN) across translations.',
      target: 'studio' as ScreenId,
    },
    {
      num: '03',
      tag: 'COMPUTER VISION',
      title: '4-Stage CV Self-Validation',
      desc: 'OpenCV SSIM redline diffing, ISO 15223-1 symbol detection, PLM text cross-check, and ISO 15415 DataMatrix UDI grading.',
      target: 'inspector' as ScreenId,
    },
  ];

  return (
    <div className="w-full">
      {/* Hero Section (Alabaster #F3F4F6) */}
      <section className="bg-[#F3F4F6] border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E5E7EB] micro-tag text-[#2E477D]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#2E477D]" />
              NEURO-SYMBOLIC REGULATORY AI
            </span>

            <h1 className="text-4xl lg:text-[52px] font-semibold tracking-[-0.03em] leading-[1.06] text-[#111827]">
              Precision Labeling for Global Compliance
            </h1>

            <p className="text-base lg:text-lg text-[#4B5563] leading-relaxed max-w-xl">
              End-to-end medical device labeling automation combining local Qwen RAG drafting,
              parametric SVG/PDF compilation, and 4-stage computer vision self-validation with 21 CFR Part 11 traceability.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={() => onNavigate('intake')}
                className="inline-flex items-center gap-3 pl-5 pr-2 py-2 rounded-full bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065] transition-colors"
              >
                <span>Start Change Order</span>
                <span className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </button>

              <button
                onClick={() => onNavigate('inspector')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-[#E5E7EB] text-sm font-medium text-[#111827] hover:border-[#2E477D] transition-colors"
              >
                <span>Inspect Live Label</span>
              </button>
            </div>
          </div>

          {/* Centerpiece Parametric Label Card */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-[#E5E7EB] rounded-lg p-6">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E5E7EB]">
                <div>
                  <span className="micro-tag text-[#6B7280]">LIVE PARAMETRIC ARTWORK SPEC</span>
                  <h3 className="text-base font-semibold text-[#111827] mt-0.5">
                    CardioStent Pro — Class III (REF CS-402)
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F3FF] border border-[#DCE2F7] micro-tag text-[#143065]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  ISO 15415 GRADE A
                </span>
              </div>

              <div className="border-2 border-[#141B2B] rounded p-4 bg-white space-y-4">
                <div className="flex items-center justify-between bg-[#143065] text-white px-4 py-2.5 rounded-sm">
                  <div>
                    <div className="text-sm font-semibold">CardioStent Pro — Class III</div>
                    <div className="text-[11px] text-[#DCE2F7]">ApexMed Devices Pvt Ltd • 3.0 mm × 18 mm</div>
                  </div>
                  <span className="font-mono-code text-xs text-[#9FB7F4]">v2.4-RC1</span>
                </div>

                <div className="grid grid-cols-12 gap-4 items-center">
                  <div className="col-span-8 space-y-2.5">
                    <div className="flex flex-wrap gap-2 text-xs font-bold text-[#141B2B]">
                      <span className="border border-[#141B2B] px-2 py-0.5">REF SKU-CS-402</span>
                      <span className="border border-[#141B2B] px-2 py-0.5">LOT 2026A04</span>
                      <span className="border border-[#141B2B] px-2 py-0.5">EXP 2029-12-31</span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs font-bold">
                      <span className="border border-[#141B2B] px-2 py-1 text-[#141B2B]">STERILE | EO</span>
                      <span className="border border-[#141B2B] px-2 py-1 text-[#141B2B]">MD</span>
                      <span className="border border-[#141B2B] px-2 py-1 text-[#141B2B]">CE 0123</span>
                      <span className="border border-[#2E477D] bg-[#F1F3FF] px-2 py-1 text-[#143065]">MAX 20°C</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#374151] bg-[#F9FAFB] border border-[#E5E7EB] p-2.5 rounded">
                      Single use only. Store below 20°C in a dry place [EU MDR Annex I §23.2]. Sterilized using ethylene oxide (EO).
                    </p>
                  </div>

                  <div className="col-span-4 border border-[#141B2B] p-2.5 rounded flex flex-col items-center justify-center text-center bg-[#FAFAFA]">
                    {/* Deterministic DataMatrix visual */}
                    <div className="w-20 h-20 grid grid-cols-8 gap-0.5 p-1 bg-white border border-[#141B2B]">
                      {Array.from({ length: 64 }).map((_, i) => {
                        const row = Math.floor(i / 8);
                        const col = i % 8;
                        const finder = col === 0 || row === 7 || (row === 0 && col % 2 === 0) || (col === 7 && row % 2 === 1);
                        const data = (i * 17 + row * 5) % 3 === 0;
                        return (
                          <div
                            key={i}
                            className={finder || data ? 'bg-[#141B2B]' : 'bg-white'}
                          />
                        );
                      })}
                    </div>
                    <span className="font-mono-code text-[9px] text-[#111827] mt-2 break-all">
                      (01)08901234560017(17)291231
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Regulatory Trust Strip */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-6">
          <span className="micro-tag text-[#6B7280] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#2E477D]" />
            COMPLIANCE STANDARDS
          </span>
          <div className="flex flex-wrap items-center gap-6 lg:gap-10">
            {standards.map((std) => (
              <span
                key={std}
                className="text-xs font-semibold tracking-wider text-[#2E477D] opacity-85"
              >
                {std}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Numbered Core Pillars (01, 02, 03) */}
      <section className="bg-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <span className="inline-block px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#2E477D]">
              END-TO-END AUTOMATION
            </span>
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
              Where Neuro-Symbolic AI Meets Regulatory Precision
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {pillars.map((p) => (
              <div
                key={p.num}
                onClick={() => onNavigate(p.target)}
                className="group cursor-pointer bg-white border border-[#E5E7EB] hover:border-[#2E477D] rounded-lg p-6 flex flex-col justify-between min-h-[260px] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-2.5 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#6B7280]">
                      {p.tag}
                    </span>
                    <span className="w-9 h-9 rounded-full bg-[#2E477D] text-white flex items-center justify-center group-hover:bg-[#143065] transition-colors">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#111827] mb-2">{p.title}</h3>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{p.desc}</p>
                </div>

                <div className="pt-6 text-5xl font-semibold tracking-tight text-[#DCE2F7] select-none">
                  {p.num}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
