export type ScreenId = 'overview' | 'warehouse' | 'intake' | 'studio' | 'inspector' | 'audit';

export interface UserInfo {
  email: string;
  full_name: string;
  role: 'engineer' | 'qa_lead' | 'admin';
  title: string;
}

export interface Product {
  sku: string;
  name: string;
  item_type: string;
  device_class: string;
  gtin: string;
  lot_number: string;
  expiry_date: string;
  storage_temp: string;
  dimensions: string;
  sterilization: string;
  ce_notified_body: string;
  markets: string[];
  languages: string[];
}

export interface RegulatoryClause {
  clause_code: string;
  authority: string;
  title: string;
  text: string;
  market: string;
  score?: number;
}

export interface ImpactedLabel {
  label_id: string;
  sku: string;
  product_name: string;
  language: string;
  element: string;
  action_required: string;
  status: string;
}

export interface GraphNode {
  id: string;
  label: string;
  group: 'Product' | 'LabelElement' | 'Market' | 'Regulation' | 'LabelInstance';
}

export interface GraphEdge {
  from: string;
  to: string;
  label: string;
}

export interface ImpactSummary {
  product_sku: string;
  product_name: string;
  markets: string[];
  languages: string[];
  governing_regulations: string[];
  impacted_labels: ImpactedLabel[];
  graph: {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
}

export interface TranslationRow {
  language: string;
  text: string;
  guard_passed: boolean;
  locked_tokens: string[];
  missing_tokens: string[];
}

export interface DraftResponse {
  draft_id: number;
  eco_code: string;
  version: string;
  engine: string;
  draft_text: string;
  clauses: RegulatoryClause[];
  translations: TranslationRow[];
  expert_approved: boolean;
}

export interface CVReport {
  overall_passed: boolean;
  stage_1_visual: {
    status: string;
    ssim_score: number;
    changed_regions: number;
    redline_image: string;
  };
  stage_2_symbols: {
    status: string;
    detection_rate_pct: number;
    detected_count: number;
    total_required: number;
    symbols: { symbol: string; detected: boolean; confidence: number }[];
    annotated_image: string;
  };
  stage_3_text: {
    status: string;
    match_pct: number;
    checks: { field: string; expected: string; observed: string; match: boolean }[];
  };
  stage_4_barcode: {
    status: string;
    iso_15415_grade: string;
    symbol_contrast: number;
    format: string;
    decoded_payload: string;
    expected_hri: string;
    checksum_valid: boolean;
  };
}

export interface CompileResponse {
  draft_id: number;
  eco_code: string;
  product_name?: string;
  product_sku?: string;
  version: string;
  udi_string: string;
  artifact_sha256: string;
  svg_url: string;
  png_url: string;
  pdf_url: string;
  redline_url: string;
  symbols_url: string;
  cv_report: CVReport;
}

export interface AuditEntry {
  id: number;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  prev_hash: string;
  chain_hash: string;
}
