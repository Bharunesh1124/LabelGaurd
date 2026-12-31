import React, { useState } from 'react';
import { ArrowUpRight, Bell, GitBranch, Mic, Sparkles } from 'lucide-react';
import { ImpactSummary, RegulatoryClause, ScreenId } from '../types';
import { api } from '../api';

interface Props {
  feeds: RegulatoryClause[];
  impact: ImpactSummary | null;
  ecoCode: string | null;
  onEcoAnalyzed: (ecoCode: string, impact: ImpactSummary) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const IntakeGraphScreen: React.FC<Props> = ({
  feeds,
  impact,
  ecoCode,
  onEcoAnalyzed,
  onNavigate,
}) => {
  const [prompt, setPrompt] = useState(
    'Update storage temperature for CardioStent Pro from 25°C to 20°C across EU and US markets'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async (text: string, triggerType = 'ECO_PROMPT') => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.intakeEco(text, triggerType);
      onEcoAnalyzed(res.eco_code, res.impact);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to analyze ECO');
    } finally {
      setLoading(false);
    }
  };

  const groupColors: Record<string, string> = {
    Product: '#143065',
    Regulation: '#2E477D',
    Market: '#455D94',
    LabelElement: '#0F766E',
    LabelInstance: '#374151',
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#2E477D] mb-2">
            01–02 / TRIGGER INTAKE & KNOWLEDGE GRAPH
          </span>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            Change Intake & Smart Impact Graph
          </h1>
        </div>
        {ecoCode && (
          <button
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-2.5 pl-4 pr-2 py-1.5 rounded-full bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065]"
          >
            <span>Proceed to AI Studio ({ecoCode})</span>
            <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded border border-red-200 bg-red-50 text-sm text-red-700">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: ECO Trigger & Live Regulatory Feeds */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="micro-tag text-[#2E477D]">01 / ENGINEERING CHANGE ORDER (ECO)</span>
              <span className="inline-flex items-center gap-1 text-xs text-[#6B7280]">
                <Mic className="w-3.5 h-3.5 text-[#2E477D]" /> Voice / Text
              </span>
            </div>

            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded border border-[#E5E7EB] p-3 text-sm text-[#111827] focus:outline-none focus:border-[#2E477D]"
              placeholder="Describe the engineering or regulatory change..."
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setPrompt('Update storage temperature for CardioStent Pro from 25°C to 20°C across EU and US markets')
                }
                className="text-xs px-2.5 py-1 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[#374151] hover:border-[#2E477D]"
              >
                CardioStent 20°C
              </button>
              <button
                type="button"
                onClick={() =>
                  setPrompt('Update sterilization method for VascuCath Mini SKU-VC-108 to STERILE | EO across EU and CN')
                }
                className="text-xs px-2.5 py-1 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[#374151] hover:border-[#2E477D]"
              >
                VascuCath Sterilization
              </button>
            </div>

            <button
              disabled={loading}
              onClick={() => runAnalysis(prompt, 'ECO_PROMPT')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065] disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Tracing Knowledge Graph...' : 'Analyze Impact via Knowledge Graph'}</span>
            </button>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="micro-tag text-[#2E477D] flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5" /> LIVE REGULATORY FEEDS
              </span>
              <span className="text-xs text-[#6B7280]">{feeds.length} Clauses Indexed</span>
            </div>

            <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {feeds.slice(0, 4).map((f) => {
                const plainMeaning: Record<string, string> = {
                  'EU MDR 2017/745': 'EU Box & Temp Rules',
                  'ISO 15223-1:2021': 'Official Box Icons',
                  'FDA': 'US Barcode / UDI Rules',
                  'ISO 20417:2021': 'Translation Safety',
                  'PMDA': 'Japan Device Rules',
                };
                return (
                <div
                  key={f.clause_code}
                  className="p-3 rounded border border-[#E5E7EB] bg-[#FAFAFA] flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-[#F1F3FF] border border-[#DCE2F7] text-[10px] font-semibold text-[#143065]">
                        {f.authority} • {plainMeaning[f.authority] || f.market}
                      </span>
                      <span className="text-xs font-semibold text-[#111827]">{f.clause_code}</span>
                    </div>
                    <p className="text-xs text-[#4B5563] line-clamp-2">{f.title}</p>
                  </div>
                  <button
                    onClick={() => {
                      const simPrompt = `Regulatory trigger (${f.clause_code}): Update storage temperature for CardioStent Pro to 20°C for ${f.market === 'GLOBAL' ? 'EU and US' : f.market}`;
                      setPrompt(simPrompt);
                      runAnalysis(simPrompt, 'REG_FEED');
                    }}
                    className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded border border-[#2E477D] text-[#2E477D] hover:bg-[#2E477D] hover:text-white transition-colors"
                  >
                    Simulate
                  </button>
                </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Knowledge Graph Blast Radius & Impacted Labels Table */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="micro-tag text-[#2E477D] flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" /> 02 / KNOWLEDGE GRAPH BLAST RADIUS
              </span>
              {impact && (
                <span className="px-2.5 py-1 rounded-full bg-[#F1F3FF] border border-[#DCE2F7] micro-tag text-[#143065]">
                  {ecoCode} • {impact.impacted_labels.length} LABELS IMPACTED
                </span>
              )}
            </div>

            {!impact ? (
              <div className="h-64 rounded border border-dashed border-[#D1D5DB] bg-[#F9FAFB] flex flex-col items-center justify-center text-center p-6">
                <GitBranch className="w-8 h-8 text-[#9CA3AF] mb-2" />
                <p className="text-sm font-medium text-[#374151]">No Change Order Analyzed Yet</p>
                <p className="text-xs text-[#6B7280] mt-1">
                  Submit an ECO prompt or simulate a regulatory feed on the left to traverse the Knowledge Graph.
                </p>
              </div>
            ) : (
              <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  {/* Column 1: Product & Markets */}
                  <div className="space-y-2">
                    <div className="micro-tag text-[#6B7280]">PLM SOURCE & MARKETS</div>
                    {impact.graph.nodes
                      .filter((n) => n.group === 'Product' || n.group === 'Market')
                      .map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded bg-white border border-[#E5E7EB] text-xs font-medium flex items-center gap-2"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: groupColors[n.group] }}
                          />
                          <span className="truncate">{n.label.replace('\n', ' ')}</span>
                        </div>
                      ))}
                  </div>

                  {/* Column 2: Element & Regulations */}
                  <div className="space-y-2">
                    <div className="micro-tag text-[#6B7280]">ELEMENT & CLAUSES</div>
                    {impact.graph.nodes
                      .filter((n) => n.group === 'LabelElement' || n.group === 'Regulation')
                      .map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded bg-[#F1F3FF] border border-[#DCE2F7] text-xs font-semibold text-[#143065] flex items-center gap-2"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: groupColors[n.group] }}
                          />
                          <span className="truncate">{n.label}</span>
                        </div>
                      ))}
                  </div>

                  {/* Column 3: Impacted Label Instances */}
                  <div className="space-y-2">
                    <div className="micro-tag text-[#6B7280]">IMPACTED ARTWORK</div>
                    {impact.graph.nodes
                      .filter((n) => n.group === 'LabelInstance')
                      .map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded bg-white border border-[#2E477D] text-xs font-semibold text-[#111827] flex items-center justify-between"
                        >
                          <span>{n.label}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            UPDATE
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Impacted Labels Table */}
          {impact && (
            <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                <span className="micro-tag text-[#2E477D]">IMPACTED LABELS & REQUIRED ACTIONS</span>
                <span className="text-xs text-[#6B7280]">Markets: {impact.markets.join(', ')}</span>
              </div>
              <div className="divide-y divide-[#E5E7EB]">
                {impact.impacted_labels.map((lbl) => (
                  <div key={lbl.label_id} className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F9FAFB]">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-xs font-semibold text-[#111827]">{lbl.label_id}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] text-[11px] font-semibold text-[#2E477D]">
                          {lbl.language}
                        </span>
                      </div>
                      <p className="text-xs text-[#4B5563] mt-1">{lbl.action_required}</p>
                    </div>
                    <button
                      onClick={() => onNavigate('studio')}
                      className="w-8 h-8 rounded-full bg-[#2E477D] text-white flex items-center justify-center hover:bg-[#143065] shrink-0"
                      title="Open in AI Studio"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
