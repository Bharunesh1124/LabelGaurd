const API_BASE = '';

export function getToken(): string | null {
  return localStorage.getItem('medlabel_token');
}

export function setToken(token: string) {
  localStorage.setItem('medlabel_token', token);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  login: (email: string, password: string) =>
    request<{ access_token: string; user: import('./types').UserInfo }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<import('./types').UserInfo>('/api/auth/me'),
  products: () => request<import('./types').Product[]>('/api/products'),
  createProduct: (product: import('./types').Product) =>
    request<{ status: string; sku: string }>('/api/products', {
      method: 'POST',
      body: JSON.stringify(product),
    }),
  updateProduct: (sku: string, product: import('./types').Product) =>
    request<{ status: string; sku: string }>(`/api/products/${encodeURIComponent(sku)}`, {
      method: 'PUT',
      body: JSON.stringify(product),
    }),
  regulatoryFeeds: () => request<import('./types').RegulatoryClause[]>('/api/regulatory/feeds'),
  intakeEco: (prompt_text: string, trigger_type = 'ECO_PROMPT') =>
    request<{ eco_code: string; status: string; intent: Record<string, unknown>; impact: import('./types').ImpactSummary }>(
      '/api/eco/intake',
      { method: 'POST', body: JSON.stringify({ prompt_text, trigger_type }) }
    ),
  generateDraft: (eco_code: string) =>
    request<import('./types').DraftResponse>(`/api/eco/${eco_code}/draft`, { method: 'POST' }),
  approveDraftText: (draft_id: number, draft_text: string) =>
    request<{ draft_id: number; expert_approved: boolean }>(`/api/drafts/${draft_id}/approve-text`, {
      method: 'POST',
      body: JSON.stringify({ draft_text, expert_approved: true }),
    }),
  compileAndValidate: (draft_id: number) =>
    request<import('./types').CompileResponse>(`/api/drafts/${draft_id}/compile-and-validate`, {
      method: 'POST',
    }),
  esignRelease: (draft_id: number, password_or_pin: string, signing_meaning: string) =>
    request<{ released: boolean; signed_by: string; signed_meaning: string; signed_at: string; artifact_sha256: string }>(
      `/api/drafts/${draft_id}/esign`,
      { method: 'POST', body: JSON.stringify({ password_or_pin, signing_meaning }) }
    ),
  auditLogs: () =>
    request<{ chain_verification: { verified: boolean; total_entries: number; latest_chain_hash?: string }; entries: import('./types').AuditEntry[] }>(
      '/api/audit/logs'
    ),
};
