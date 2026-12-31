import React, { useEffect, useState } from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { DraftResponse, Product, ScreenId } from '../types';
import { api } from '../api';

interface Props {
  ecoCode: string | null;
  draft: DraftResponse | null;
  onDraftReady: (draft: DraftResponse) => void;
  onEcoSelected?: (ecoCode: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const StudioScreen: React.FC<Props> = ({ ecoCode, draft, onDraftReady, onEcoSelected, onNavigate }) => {
  const [editedText, setEditedText] = useState(draft?.draft_text || '');
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.products().then((list) => {
      setProducts(list);
      if (list.length > 0) setSelectedSku(list[0].sku);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (draft?.draft_text) {
      setEditedText(draft.draft_text);
    }
  }, [draft]);

  const handleQuickStartForProduct = async (sku: string) => {
    const p = products.find((item) => item.sku === sku);
    if (!p) return;
    const promptText = `Update storage temperature for ${p.name} (${p.sku}) to ${p.storage_temp} across ${p.markets.join(' and ')} markets`;
    setLoading(true);
    setError(null);
    try {
      const ecoRes = await api.intakeEco(promptText, 'ECO_PROMPT');
      onEcoSelected?.(ecoRes.eco_code);
      const draftRes = await api.generateDraft(ecoRes.eco_code);
      onDraftReady(draftRes);
      setEditedText(draftRes.draft_text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate AI draft');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!ecoCode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.generateDraft(ecoCode);
      onDraftReady(res);
      setEditedText(res.draft_text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate AI draft');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!draft) return;
    setApproving(true);
    setError(null);
    try {
      await api.approveDraftText(draft.draft_id, editedText);
      onDraftReady({ ...draft, draft_text: editedText, expert_approved: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to approve draft');
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#2E477D] mb-2">
            03 / NEURO-SYMBOLIC AI CORE
          </span>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            AI Authoring & Guarded Translation Studio
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {ecoCode && (
            <button
              disabled={loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded border border-[#2E477D] text-[#2E477D] text-sm font-medium hover:bg-[#F1F3FF]"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loading ? 'Running Local Qwen RAG...' : draft ? 'Regenerate Draft' : 'Generate Clause-Cited Draft'}</span>
            </button>
          )}
          {draft && (
            <button
              onClick={() => onNavigate('inspector')}
              className="inline-flex items-center gap-2.5 pl-4 pr-2 py-1.5 rounded-full bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065]"
            >
              <span>Compile Parametric Label</span>
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </button>
          )}
        </div>
      </div>

      {!draft && (
        <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">
                {ecoCode ? `Ready to Draft for ${ecoCode}` : 'Select a Device Change to Draft & Translate'}
              </h2>
              <p className="text-xs text-[#4B5563] mt-1">
                Runs local Qwen RAG to pull verified regulatory clauses and lock numbers/units across all languages.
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
                onClick={() => handleQuickStartForProduct(selectedSku)}
                className="px-4 py-2 rounded bg-[#2E477D] text-white text-xs font-medium hover:bg-[#143065] disabled:opacity-60"
              >
                {loading ? 'Running Local Qwen RAG...' : 'Generate Clause-Cited Draft'}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <div className="p-3 rounded border border-red-200 bg-red-50 text-sm text-red-700">{error}</div>}

      {draft && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Clause-Cited Master Draft & Retrieved RAG Sources */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="micro-tag text-[#2E477D]">CLAUSE-CITED ENGLISH MASTER ({draft.version})</span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#F1F3FF] border border-[#DCE2F7] text-[#143065] font-medium">
                  {draft.engine}
                </span>
              </div>

              <textarea
                rows={5}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                className="w-full rounded border border-[#E5E7EB] p-3.5 text-sm leading-relaxed text-[#111827] focus:outline-none focus:border-[#2E477D]"
              />

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  {draft.expert_approved ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Expert Review: Approved
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                      Pending Human Expert Review
                    </span>
                  )}
                </div>

                <button
                  disabled={approving}
                  onClick={handleApprove}
                  className="px-4 py-2 rounded bg-[#2E477D] text-white text-xs font-semibold hover:bg-[#143065] disabled:opacity-60"
                >
                  {approving ? 'Saving...' : 'Approve Draft Text'}
                </button>
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-3">
              <span className="micro-tag text-[#2E477D] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> RETRIEVED REGULATORY SOURCE CLAUSES (RAG)
              </span>
              <div className="space-y-3">
                {draft.clauses.map((c) => (
                  <div key={c.clause_code} className="p-3.5 rounded bg-[#F9FAFB] border border-[#E5E7EB] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#143065]">{c.clause_code}</span>
                      <span className="font-mono-code text-[11px] text-[#2E477D]">
                        Relevance: {Math.round((c.score || 0.9) * 100)}%
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#111827]">{c.title}</div>
                    <p className="text-xs text-[#4B5563] leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Guarded Multilingual Translation Table */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                <span className="micro-tag text-[#2E477D]">MULTILINGUAL GUARDED TRANSLATION</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <Lock className="w-3.5 h-3.5" /> Numeric & Unit Guard Active
                </span>
              </div>

              <div className="divide-y divide-[#E5E7EB]">
                {draft.translations.map((t) => (
                  <div key={t.language} className="p-5 space-y-2.5 hover:bg-[#FAFAFA]">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded bg-[#143065] text-white text-xs font-semibold">
                        {t.language}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          t.guard_passed
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-red-50 text-red-700 border-red-200'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        {t.guard_passed ? 'NUMERIC & UNIT GUARD: PASS' : 'GUARD VIOLATION'}
                      </span>
                    </div>

                    <p className="text-xs text-[#111827] leading-relaxed">{t.text}</p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-semibold text-[#6B7280] uppercase mr-1">Locked Tokens:</span>
                      {t.locked_tokens.map((tok, idx) => (
                        <span
                          key={`${tok}-${idx}`}
                          className="font-mono-code text-[11px] px-2 py-0.5 rounded bg-[#F1F3FF] border border-[#DCE2F7] text-[#143065]"
                        >
                          {tok}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
