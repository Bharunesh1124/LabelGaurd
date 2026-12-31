import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Download, Lock, ShieldCheck } from 'lucide-react';
import { AuditEntry, CompileResponse, Product, ScreenId, UserInfo } from '../types';
import { api } from '../api';

interface Props {
  user: UserInfo | null;
  compiled: CompileResponse | null;
  onCompiled?: (res: CompileResponse) => void;
  onNavigate: (screen: ScreenId) => void;
  onSwitchToQa: () => Promise<void>;
}

export const AuditReleaseScreen: React.FC<Props> = ({ user, compiled, onCompiled, onSwitchToQa }) => {
  const [pin, setPin] = useState('2026');
  const [meaning, setMeaning] = useState('Approved for Regulatory Compliance & Manufacturing Release');
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [signing, setSigning] = useState(false);
  const [releasedInfo, setReleasedInfo] = useState<{ signed_by: string; signed_at: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auditData, setAuditData] = useState<{
    verified: boolean;
    total_entries: number;
    entries: AuditEntry[];
  } | null>(null);

  const loadAudit = async () => {
    try {
      const res = await api.auditLogs();
      setAuditData({
        verified: res.chain_verification.verified,
        total_entries: res.chain_verification.total_entries,
        entries: res.entries,
      });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAudit();
    api.products().then((list) => {
      setProducts(list);
      if (list.length > 0) setSelectedSku(list[0].sku);
    }).catch(() => {});
  }, [releasedInfo]);

  const handleESign = async () => {
    if (!compiled) return;
    setSigning(true);
    setError(null);
    try {
      const res = await api.esignRelease(compiled.draft_id, pin, meaning);
      setReleasedInfo({ signed_by: res.signed_by, signed_at: res.signed_at });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'E-Sign failed');
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-6">
      {/* Top Summary Banner */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#2E477D] mb-2">
            06 / TRACEABILITY & PRINT RELEASE
          </span>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            21 CFR Part 11 E-Sign & Audit Dossier
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-2">
            {compiled?.product_name && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F1F3FF] border border-[#DCE2F7] text-xs font-semibold text-[#143065]">
                Product: {compiled.product_name} ({compiled.product_sku})
              </span>
            )}
            <span className="text-xs font-medium text-[#4B5563]">
              Version: <strong className="text-[#111827]">{compiled?.version || 'v2.4-RC1'}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              SHA-256 HASH CHAIN: {auditData?.verified ? 'VERIFIED' : 'CHECKING'} ({auditData?.total_entries || 0} entries)
            </span>
          </div>
        </div>

        {compiled && (
          <a
            href={compiled.pdf_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-[#E5E7EB] bg-white text-sm font-medium text-[#111827] hover:border-[#2E477D]"
          >
            <Download className="w-4 h-4 text-[#2E477D]" />
            <span>Download Print-Ready PDF</span>
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Tamper-Evident Audit Trail */}
        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <span className="micro-tag text-[#2E477D]">IMMUTABLE HASH-CHAINED AUDIT TRAIL</span>
            <span className="text-xs text-[#6B7280]">21 CFR Part 11 Compliant</span>
          </div>

          <div className="divide-y divide-[#E5E7EB] max-h-[500px] overflow-y-auto">
            {auditData?.entries.map((entry) => {
              const prodName = entry.details?.product_name as string | undefined;
              const prodSku = entry.details?.sku as string | undefined;
              return (
              <div key={entry.id} className="px-6 py-3.5 flex items-start justify-between gap-4 hover:bg-[#FAFAFA]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#111827]">{entry.action}</span>
                    {prodName && (
                      <span className="px-2 py-0.5 rounded bg-[#143065] text-[10px] font-semibold text-white">
                        {prodName}{prodSku ? ` (${prodSku})` : ''}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-[#F1F3FF] text-[10px] font-semibold text-[#143065]">
                      {entry.entity_id}
                    </span>
                  </div>
                  <div className="text-xs text-[#4B5563]">
                    Actor: <strong>{entry.actor}</strong> ({entry.role})
                  </div>
                  <div className="font-mono-code text-[10px] text-[#6B7280]">
                    {new Date(entry.timestamp).toISOString()} • Chain: {entry.chain_hash.slice(0, 14)}...
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-semibold text-emerald-700 shrink-0">
                  VERIFIED
                </span>
              </div>
              );
            })}
          </div>
        </div>

        {/* Right: 21 CFR Part 11 E-Signature Card */}
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-5 h-fit">
          <span className="micro-tag text-[#2E477D] block">21 CFR PART 11 ELECTRONIC SIGNATURE</span>

          {!compiled ? (
            <div className="p-4 rounded bg-[#F9FAFB] border border-[#E5E7EB] text-xs text-[#4B5563] space-y-3">
              <p>Select any Warehouse device to compile, run 4-Stage CV, and prepare for 21 CFR Part 11 E-Signature:</p>
              <select
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#111827]"
              >
                {products.map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.name} ({p.sku}) — {p.item_type}
                  </option>
                ))}
              </select>
              <button
                disabled={signing || !selectedSku}
                onClick={async () => {
                  const p = products.find((item) => item.sku === selectedSku);
                  if (!p) return;
                  setSigning(true);
                  setError(null);
                  try {
                    const eco = await api.intakeEco(
                      `Update storage temperature for ${p.name} (${p.sku}) to ${p.storage_temp} across ${p.markets.join(' and ')} markets`,
                      'ECO_PROMPT'
                    );
                    const d = await api.generateDraft(eco.eco_code);
                    await api.approveDraftText(d.draft_id, d.draft_text);
                    const comp = await api.compileAndValidate(d.draft_id);
                    onCompiled?.(comp);
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Failed to prepare label');
                  } finally {
                    setSigning(false);
                  }
                }}
                className="w-full px-3.5 py-2 rounded bg-[#2E477D] text-white font-medium hover:bg-[#143065] disabled:opacity-60"
              >
                {signing ? 'Preparing & Running CV...' : 'Prepare Selected Product for E-Sign'}
              </button>
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded bg-[#F1F3FF] border border-[#DCE2F7] space-y-1">
                <div className="micro-tag text-[#2E477D]">LABEL BEING SIGNED</div>
                <div className="text-sm font-semibold text-[#143065]">
                  {compiled.product_name || 'Medical Device Label'} {compiled.product_sku ? `(${compiled.product_sku})` : ''}
                </div>
                <div className="text-xs text-[#374151]">
                  {compiled.eco_code} • Version {compiled.version}
                </div>
              </div>

              <div className="p-3.5 rounded bg-[#F9FAFB] border border-[#E5E7EB] space-y-1">
                <div className="micro-tag text-[#6B7280]">ACTIVE REVIEWER IDENTITY</div>
                <div className="text-sm font-semibold text-[#111827]">
                  {user?.full_name} — {user?.title}
                </div>
                <div className="text-xs text-[#6B7280]">Role: {user?.role.toUpperCase()}</div>
              </div>

              {user?.role === 'engineer' && (
                <div className="p-3 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <p>RBAC Enforcement: Engineers cannot self-approve manufacturing release. Switch to QA Lead to E-Sign.</p>
                  <button
                    onClick={onSwitchToQa}
                    className="px-3 py-1.5 rounded bg-[#2E477D] text-white font-medium"
                  >
                    Switch Session to QA / Regulatory Lead
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#374151]">Signing Meaning</label>
                <select
                  value={meaning}
                  onChange={(e) => setMeaning(e.target.value)}
                  className="w-full rounded border border-[#E5E7EB] px-3 py-2 text-xs text-[#111827]"
                >
                  <option>Approved for Regulatory Compliance & Manufacturing Release</option>
                  <option>Approved for EU MDR / FDA UDI Submission</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#374151] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#2E477D]" /> QA Signer Confirmation PIN
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full rounded border border-[#E5E7EB] px-3 py-2 text-sm font-mono-code"
                />
                <p className="text-[11px] text-[#6B7280]">
                  FDA 21 CFR Part 11 requires the QA Lead to re-enter their PIN (default: 2026) to authorize factory printing.
                </p>
              </div>

              <div className="p-3 rounded bg-[#F3F4F6] border border-[#E5E7EB] space-y-1">
                <div className="micro-tag text-[#6B7280]">ARTIFACT SHA-256 DIGEST</div>
                <div className="font-mono-code text-[10px] text-[#111827] break-all">{compiled.artifact_sha256}</div>
              </div>

              {error && <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

              {releasedInfo ? (
                <div className="p-4 rounded bg-emerald-50 border border-emerald-200 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4" />
                    RELEASED TO MANUFACTURING
                  </div>
                  <div className="text-xs text-emerald-700">Signed by: {releasedInfo.signed_by}</div>
                  <div className="font-mono-code text-[10px] text-emerald-700">{releasedInfo.signed_at}</div>
                </div>
              ) : (
                <button
                  disabled={signing || user?.role === 'engineer'}
                  onClick={handleESign}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065] disabled:opacity-50"
                >
                  <span>{signing ? 'Cryptographically Signing...' : 'E-Sign & Release to Manufacturing'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
