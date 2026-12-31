import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Shield } from 'lucide-react';
import { api, setToken } from './api';
import { CompileResponse, DraftResponse, ImpactSummary, RegulatoryClause, ScreenId, UserInfo } from './types';
import { OverviewScreen } from './components/OverviewScreen';
import { WarehouseScreen } from './components/WarehouseScreen';
import { IntakeGraphScreen } from './components/IntakeGraphScreen';
import { StudioScreen } from './components/StudioScreen';
import { InspectorScreen } from './components/InspectorScreen';
import { AuditReleaseScreen } from './components/AuditReleaseScreen';

export function App() {
  const [screen, setScreen] = useState<ScreenId>('overview');
  const [user, setUser] = useState<UserInfo | null>(null);
  const [feeds, setFeeds] = useState<RegulatoryClause[]>([]);
  const [ecoCode, setEcoCode] = useState<string | null>(null);
  const [impact, setImpact] = useState<ImpactSummary | null>(null);
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [compiled, setCompiled] = useState<CompileResponse | null>(null);

  const loginAs = async (email: string) => {
    const res = await api.login(email, 'medlabel123');
    setToken(res.access_token);
    setUser(res.user);
  };

  useEffect(() => {
    loginAs('engineer@medlabel.io').catch(() => {});
    api.regulatoryFeeds().then(setFeeds).catch(() => {});
  }, []);

  const navItems: { id: ScreenId; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'warehouse', label: 'Warehouse' },
    { id: 'intake', label: 'Change Intake' },
    { id: 'studio', label: 'Label Studio' },
    { id: 'inspector', label: 'CV Inspector' },
    { id: 'audit', label: 'Audit & Release' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111827]">
      {/* Shared Clinical Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => setScreen('overview')}
            className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded bg-[#2E477D] text-white"
          >
            <Shield className="w-4 h-4" />
            <span className="text-sm font-semibold tracking-tight">MedLabel-Guardian</span>
          </button>

          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setScreen(item.id)}
                  className={`text-sm font-medium py-5 border-b-2 transition-colors ${
                    active
                      ? 'border-[#2E477D] text-[#143065]'
                      : 'border-transparent text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            {user && (
              <select
                value={user.email}
                onChange={(e) => loginAs(e.target.value)}
                className="text-xs border border-[#E5E7EB] rounded px-2.5 py-1.5 bg-[#F9FAFB] text-[#374151]"
                title="Switch RBAC Demo Role"
              >
                <option value="engineer@medlabel.io">Labeling Engineer</option>
                <option value="qa@medlabel.io">QA / Regulatory Lead</option>
                <option value="admin@medlabel.io">Manufacturing Admin</option>
              </select>
            )}
            <button
              onClick={() => setScreen('intake')}
              className="hidden sm:inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1 rounded-full bg-[#2E477D] text-white text-xs font-medium hover:bg-[#143065]"
            >
              <span>Workspace</span>
              <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {screen === 'overview' && <OverviewScreen onNavigate={setScreen} />}
        {screen === 'warehouse' && <WarehouseScreen onNavigate={setScreen} />}
        {screen === 'intake' && (
          <IntakeGraphScreen
            feeds={feeds}
            impact={impact}
            ecoCode={ecoCode}
            onEcoAnalyzed={(code, imp) => {
              setEcoCode(code);
              setImpact(imp);
              setDraft(null);
              setCompiled(null);
            }}
            onNavigate={setScreen}
          />
        )}
        {screen === 'studio' && (
          <StudioScreen
            ecoCode={ecoCode}
            draft={draft}
            onEcoSelected={setEcoCode}
            onDraftReady={(d) => {
              setDraft(d);
              setCompiled(null);
            }}
            onNavigate={setScreen}
          />
        )}
        {screen === 'inspector' && (
          <InspectorScreen
            draft={draft}
            compiled={compiled}
            onCompiled={setCompiled}
            onNavigate={setScreen}
          />
        )}
        {screen === 'audit' && (
          <AuditReleaseScreen
            user={user}
            compiled={compiled}
            onCompiled={setCompiled}
            onNavigate={setScreen}
            onSwitchToQa={() => loginAs('qa@medlabel.io')}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E7EB] bg-[#F9FAFB] py-5">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B7280]">
          <span>MedLabel-Guardian • Neuro-Symbolic Medical Device Labeling Automation</span>
          <span>FDA 21 CFR Part 11 • EU MDR 2017/745 • ISO 15223-1 • GS1 UDI</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
