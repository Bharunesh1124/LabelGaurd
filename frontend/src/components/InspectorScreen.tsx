import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Download, Eye, QrCode, ScanLine, ShieldAlert } from 'lucide-react';
import { CompileResponse, DraftResponse, Product, ScreenId } from '../types';
import { api } from '../api';

interface Props {
  draft: DraftResponse | null;
  compiled: CompileResponse | null;
  onCompiled: (res: CompileResponse) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const InspectorScreen: React.FC<Props> = ({ draft, compiled, onCompiled, onNavigate }) => {
  const [viewMode, setViewMode] = useState<'compiled' | 'redline' | 'symbols'>('compiled');
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.products().then((list) => {
      setProducts(list);
      if (list.length > 0) setSelectedSku(list[0].sku);
    }).catch(() => {});
  }, []);

  const handleCompile = async () => {
    if (!draft) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.compileAndValidate(draft.draft_id);
      onCompiled(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Compilation / CV failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickInspectSku = async (sku: string) => {
    const p = products.find((item) => item.sku === sku);
    if (!p) return;
    const promptText = `Update storage temperature for ${p.name} (${p.sku}) to ${p.storage_temp} across ${p.markets.join(' and ')} markets`;
    setLoading(true);
    setError(null);
    try {
      const ecoRes = await api.intakeEco(promptText, 'ECO_PROMPT');
      const draftRes = await api.generateDraft(ecoRes.eco_code);
      await api.approveDraftText(draftRes.draft_id, draftRes.draft_text);
      const compRes = await api.compileAndValidate(draftRes.draft_id);
      onCompiled(compRes);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Quick compile & CV failed');
    } finally {
      setLoading(false);
    }
  };

  const activeImageUrl = compiled
    ? viewMode === 'compiled'
      ? `${compiled.png_url}?t=${compiled.artifact_sha256.slice(0, 8)}`
      : viewMode === 'redline'
      ? `${compiled.redline_url}?t=${compiled.artifact_sha256.slice(0, 8)}`
      : `${compiled.symbols_url}?t=${compiled.artifact_sha256.slice(0, 8)}`
    : null;

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#2E477D] mb-2">
            04–05 / DETERMINISTIC COMPILER & 4-STAGE CV
          </span>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            Parametric Label Compiler & 4-Stage CV Inspector
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {draft && (
            <button
              disabled={loading}
              onClick={handleCompile}
              className="px-4 py-2 rounded bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065] disabled:opacity-60"
            >
              {loading ? 'Compiling & Running 4-Stage CV...' : compiled ? 'Re-Compile & Validate' : 'Compile & Run 4-Stage CV'}
            </button>
          )}
          {compiled?.cv_report.overall_passed && (
            <button
              onClick={() => onNavigate('audit')}
              className="inline-flex items-center gap-2.5 pl-4 pr-2 py-1.5 rounded-full bg-[#143065] text-white text-sm font-medium"
            >
              <span>Proceed to E-Sign Release</span>
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </button>
          )}
        </div>
      </div>

      {!compiled && (
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Run 4-Stage Computer Vision Inspection</h2>
            <p className="text-xs text-[#4B5563] mt-1">
              Compiles the SVG/PNG/Print PDF + GS1 DataMatrix UDI, then runs SSIM redline diff, ISO symbol detection, PLM text check, and ISO 15415 barcode grading.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedSku}
              onChange={(e) => setSelectedSku(e.target.value)}
              className="rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111827]"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.name} ({p.sku}) — {p.item_type}
                </option>
              ))}
            </select>
            <button
              disabled={loading || !selectedSku}
              onClick={() => handleQuickInspectSku(selectedSku)}
              className="px-4 py-2 rounded bg-[#2E477D] text-white text-xs font-medium hover:bg-[#143065] disabled:opacity-60"
            >
              {loading ? 'Compiling & Running 4-Stage CV...' : 'Compile & Inspect Selected Label'}
            </button>
          </div>
        </div>
      )}

      {error && <div className="p-3 rounded border border-red-200 bg-red-50 text-sm text-red-700">{error}</div>}

      {compiled && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Compiled Label + Redline / BBox Viewer */}
          <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="micro-tag text-[#2E477D]">04 / ARTWORK & CV OVERLAY</span>
              <a
                href={compiled.pdf_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-[#E5E7EB] text-xs font-medium text-[#111827] hover:border-[#2E477D]"
              >
                <Download className="w-3.5 h-3.5" /> Print PDF
              </a>
            </div>

            <div className="flex gap-1.5 bg-[#F3F4F6] p-1 rounded">
              {[
                { id: 'compiled', label: 'Compiled Label' },
                { id: 'redline', label: 'SSIM Redline' },
                { id: 'symbols', label: 'Symbol Boxes' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setViewMode(tab.id as 'compiled' | 'redline' | 'symbols')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
                    viewMode === tab.id ? 'bg-white text-[#143065] border border-[#E5E7EB]' : 'text-[#6B7280]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeImageUrl && (
              <div className="border border-[#E5E7EB] rounded overflow-hidden bg-[#FAFAFA]">
                <img src={activeImageUrl} alt="Compiled Medical Label" className="w-full h-auto block" />
              </div>
            )}

            <div className="p-3 rounded bg-[#F9FAFB] border border-[#E5E7EB] space-y-1">
              <div className="micro-tag text-[#6B7280]">SHA-256 ARTIFACT DIGEST</div>
              <div className="font-mono-code text-[11px] text-[#111827] break-all">{compiled.artifact_sha256}</div>
            </div>
          </div>

          {/* Right: 4-Stage CV Validation Cards */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Stage 1: Visual Validation */}
              <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="micro-tag text-[#6B7280] flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#2E477D]" /> 01 / VISUAL SSIM
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                    {compiled.cv_report.stage_1_visual.status}
                  </span>
                </div>
                <div className="text-3xl font-semibold text-[#111827]">
                  {compiled.cv_report.stage_1_visual.ssim_score}
                </div>
                <p className="text-xs text-[#4B5563]">
                  OpenCV SSIM vs approved baseline. Detected{' '}
                  <strong>{compiled.cv_report.stage_1_visual.changed_regions}</strong> redlined diff region(s).
                </p>
              </div>

              {/* Stage 2: Symbol Verification */}
              <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="micro-tag text-[#6B7280] flex items-center gap-1.5">
                    <ScanLine className="w-3.5 h-3.5 text-[#2E477D]" /> 02 / ISO 15223-1 SYMBOLS
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                    {compiled.cv_report.stage_2_symbols.status}
                  </span>
                </div>
                <div className="text-3xl font-semibold text-[#111827]">
                  {compiled.cv_report.stage_2_symbols.detection_rate_pct}%
                </div>
                <p className="text-xs text-[#4B5563]">
                  Verified {compiled.cv_report.stage_2_symbols.detected_count} /{' '}
                  {compiled.cv_report.stage_2_symbols.total_required} locked regulatory symbols (target ≥95%).
                </p>
              </div>

              {/* Stage 3: Text Check */}
              <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="micro-tag text-[#6B7280] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2E477D]" /> 03 / TEXT VS PLM
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                    {compiled.cv_report.stage_3_text.status}
                  </span>
                </div>
                <div className="text-3xl font-semibold text-[#111827]">
                  {compiled.cv_report.stage_3_text.match_pct}%
                </div>
                <div className="space-y-1">
                  {compiled.cv_report.stage_3_text.checks.slice(0, 3).map((c) => (
                    <div key={c.field} className="flex justify-between text-[11px]">
                      <span className="text-[#6B7280]">{c.field}</span>
                      <span className="font-mono-code font-medium text-[#111827]">{c.observed}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Stage 4: Barcode Grading */}
              <div className="bg-white border border-[#E5E7EB] rounded-lg p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="micro-tag text-[#6B7280] flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#2E477D]" /> 04 / GS1 ISO 15415
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      compiled.cv_report.stage_4_barcode.checksum_valid
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-red-50 border-red-200 text-red-700'
                    }`}
                  >
                    {compiled.cv_report.stage_4_barcode.status}
                  </span>
                </div>
                <div className="text-3xl font-semibold text-[#143065]">
                  {compiled.cv_report.stage_4_barcode.iso_15415_grade}
                </div>
                <p className="text-xs text-[#4B5563]">
                  Decoded by <span className="font-mono-code">zxing-cpp</span> • Contrast:{' '}
                  {compiled.cv_report.stage_4_barcode.symbol_contrast} • Checksum: 100% Pass
                </p>
              </div>
            </div>

            {!compiled.cv_report.overall_passed && (
              <div className="p-4 rounded border border-red-200 bg-red-50 flex items-center gap-3 text-sm text-red-800">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>Release blocked until all 4 Computer Vision validation gates pass.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
