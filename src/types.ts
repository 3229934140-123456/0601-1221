export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  metadata?: {
    hallucinationPoints?: HallucinationPoint[];
    score?: number;
    model?: string;
    promptId?: string;
    sampleId?: string;
  };
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  promptId?: string;
  variables?: VariableMap;
}

export interface PromptVersion {
  id: string;
  version: number;
  content: string;
  description: string;
  createdAt: number;
  createdBy: string;
}

export interface Prompt {
  id: string;
  name: string;
  description: string;
  currentVersion: number;
  versions: PromptVersion[];
  variables: string[];
  category: string;
  createdAt: number;
  updatedAt: number;
  isFavorite: boolean;
  tags: string[];
}

export interface Sample {
  id: string;
  name: string;
  input: string;
  expectedOutput?: string;
  description: string;
  category: string;
  promptId?: string;
  variables?: VariableMap;
  createdAt: number;
  updatedAt: number;
  isFavorite: boolean;
  tags: string[];
}

export interface SampleSet {
  id: string;
  name: string;
  description: string;
  sampleIds: string[];
  promptId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CompareRun {
  id: string;
  name: string;
  promptId?: string;
  sampleId?: string;
  input: string;
  responses: CompareResponse[];
  createdAt: number;
  status: 'running' | 'completed' | 'failed';
}

export interface CompareResponse {
  id: string;
  model: string;
  content: string;
  score?: number;
  hallucinationPoints?: HallucinationPoint[];
  runtime?: number;
  tokens?: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
}

export interface HallucinationPoint {
  id: string;
  startIndex: number;
  endIndex: number;
  text: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
}

export interface Variable {
  id: string;
  name: string;
  description: string;
  defaultValue: string;
  type: 'string' | 'number' | 'boolean' | 'list';
  options?: string[];
  category: string;
}

export interface VariableMap {
  [key: string]: string;
}

export interface ReviewReport {
  id: string;
  promptId: string;
  sampleId?: string;
  responseId?: string;
  content: string;
  score: number;
  hallucinationPoints: HallucinationPoint[];
  rewriteSuggestions: string[];
  acceptanceCriteria: string[];
  createdAt: number;
}

export interface Snippet {
  id: string;
  name: string;
  content: string;
  description: string;
  category: string;
  shortcut?: string;
  isFavorite: boolean;
  usageCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  timestamp: number;
  type: 'chat' | 'prompt' | 'sample' | 'snippet';
}

export interface FavoriteItem {
  id: string;
  type: 'prompt' | 'sample' | 'snippet' | 'chat';
  targetId: string;
  name: string;
  note?: string;
  createdAt: number;
}

export interface ExportRecord {
  id: string;
  type: 'test' | 'prompt' | 'sample';
  name: string;
  data: any;
  exportedAt: number;
  format: 'json' | 'csv' | 'markdown';
}

export interface ShareTemplate {
  id: string;
  name: string;
  type: 'prompt' | 'sample' | 'snippet';
  targetId: string;
  shareCode: string;
  createdAt: number;
  expiresAt?: number;
}

export interface AppSettings {
  apiKey: string;
  apiEndpoint: string;
  model: string;
  forbiddenWords: string[];
  temperature: number;
  maxTokens: number;
  theme: 'light' | 'dark' | 'auto';
  defaultPromptCategory: string;
  autoSave: boolean;
  autoSaveInterval: number;
}

export type ViewType = 'chat' | 'prompt' | 'samples' | 'compare' | 'variables' | 'review' | 'favorites';
