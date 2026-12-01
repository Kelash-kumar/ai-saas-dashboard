// Generated from ai-saas-api/src/contracts/website.ts. Do not edit.
export interface WebsiteConfig {
  url: string;
  includePaths: string[];
  excludePaths: string[];
  maximumPages: number;
  selectedUrls?: string[];
}
export interface WebsiteOutcome {
  url: string;
  status: 'indexed' | 'unchanged' | 'retained' | 'failed' | 'duplicate';
  error?: string;
}
export interface WebsiteManifest {
  version: 1;
  phase: 'discovery' | 'index';
  urls: string[];
  outcomes: WebsiteOutcome[];
  warnings: string[];
  createdAt: string;
}
export interface WebsiteDetail {
  id: string;
  revision: number;
  activeRevision: number | null;
  config: WebsiteConfig;
  job: { status: string; error: string | null; profile: string };
  manifest: WebsiteManifest | null;
  activeUrls: string[];
}
