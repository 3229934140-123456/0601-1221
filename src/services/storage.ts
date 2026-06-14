import * as vscode from 'vscode';
import {
  ChatSession,
  Prompt,
  Sample,
  SampleSet,
  CompareRun,
  Variable,
  ReviewReport,
  Snippet,
  SearchHistoryItem,
  FavoriteItem,
  ShareTemplate,
  AppSettings,
} from '../types';

const STORAGE_KEYS = {
  CHAT_SESSIONS: 'ai-prompt-studio.chatSessions',
  PROMPTS: 'ai-prompt-studio.prompts',
  SAMPLES: 'ai-prompt-studio.samples',
  SAMPLE_SETS: 'ai-prompt-studio.sampleSets',
  COMPARE_RUNS: 'ai-prompt-studio.compareRuns',
  VARIABLES: 'ai-prompt-studio.variables',
  REVIEW_REPORTS: 'ai-prompt-studio.reviewReports',
  SNIPPETS: 'ai-prompt-studio.snippets',
  SEARCH_HISTORY: 'ai-prompt-studio.searchHistory',
  FAVORITES: 'ai-prompt-studio.favorites',
  SHARE_TEMPLATES: 'ai-prompt-studio.shareTemplates',
  ACTIVE_CHAT_ID: 'ai-prompt-studio.activeChatId',
  ACTIVE_PROMPT_ID: 'ai-prompt-studio.activePromptId',
};

export class StorageService {
  private static instance: StorageService;
  private context: vscode.ExtensionContext;

  private constructor(context: vscode.ExtensionContext) {
    this.context = context;
  }

  static getInstance(context?: vscode.ExtensionContext): StorageService {
    if (!StorageService.instance && context) {
      StorageService.instance = new StorageService(context);
    }
    return StorageService.instance;
  }

  private get<T>(key: string, defaultValue: T): T {
    const value = this.context.workspaceState.get<T>(key);
    return value ?? defaultValue;
  }

  private set(key: string, value: any): Thenable<void> {
    return this.context.workspaceState.update(key, value);
  }

  getSettings(): AppSettings {
    const config = vscode.workspace.getConfiguration('aiPromptStudio');
    return {
      apiKey: config.get<string>('apiKey', ''),
      apiEndpoint: config.get<string>('apiEndpoint', 'https://api.openai.com/v1/chat/completions'),
      model: config.get<string>('model', 'gpt-4'),
      forbiddenWords: config.get<string[]>('forbiddenWords', []),
      temperature: config.get<number>('temperature', 0.7),
      maxTokens: config.get<number>('maxTokens', 2000),
      theme: 'dark',
      defaultPromptCategory: '通用',
      autoSave: true,
      autoSaveInterval: 30000,
    };
  }

  getChatSessions(): ChatSession[] {
    return this.get<ChatSession[]>(STORAGE_KEYS.CHAT_SESSIONS, []);
  }

  saveChatSessions(sessions: ChatSession[]): Thenable<void> {
    return this.set(STORAGE_KEYS.CHAT_SESSIONS, sessions);
  }

  getChatSession(id: string): ChatSession | undefined {
    const sessions = this.getChatSessions();
    return sessions.find(s => s.id === id);
  }

  saveChatSession(session: ChatSession): Thenable<void> {
    const sessions = this.getChatSessions();
    const index = sessions.findIndex(s => s.id === session.id);
    if (index >= 0) {
      sessions[index] = session;
    } else {
      sessions.unshift(session);
    }
    return this.saveChatSessions(sessions);
  }

  deleteChatSession(id: string): Thenable<void> {
    const sessions = this.getChatSessions().filter(s => s.id !== id);
    return this.saveChatSessions(sessions);
  }

  getActiveChatId(): string | undefined {
    return this.context.workspaceState.get<string>(STORAGE_KEYS.ACTIVE_CHAT_ID);
  }

  setActiveChatId(id: string): Thenable<void> {
    return this.context.workspaceState.update(STORAGE_KEYS.ACTIVE_CHAT_ID, id);
  }

  getPrompts(): Prompt[] {
    return this.get<Prompt[]>(STORAGE_KEYS.PROMPTS, []);
  }

  savePrompts(prompts: Prompt[]): Thenable<void> {
    return this.set(STORAGE_KEYS.PROMPTS, prompts);
  }

  getPrompt(id: string): Prompt | undefined {
    const prompts = this.getPrompts();
    return prompts.find(p => p.id === id);
  }

  savePrompt(prompt: Prompt): Thenable<void> {
    const prompts = this.getPrompts();
    const index = prompts.findIndex(p => p.id === prompt.id);
    if (index >= 0) {
      prompts[index] = prompt;
    } else {
      prompts.unshift(prompt);
    }
    return this.savePrompts(prompts);
  }

  deletePrompt(id: string): Thenable<void> {
    const prompts = this.getPrompts().filter(p => p.id !== id);
    return this.savePrompts(prompts);
  }

  getActivePromptId(): string | undefined {
    return this.context.workspaceState.get<string>(STORAGE_KEYS.ACTIVE_PROMPT_ID);
  }

  setActivePromptId(id: string): Thenable<void> {
    return this.context.workspaceState.update(STORAGE_KEYS.ACTIVE_PROMPT_ID, id);
  }

  getSamples(): Sample[] {
    return this.get<Sample[]>(STORAGE_KEYS.SAMPLES, []);
  }

  saveSamples(samples: Sample[]): Thenable<void> {
    return this.set(STORAGE_KEYS.SAMPLES, samples);
  }

  getSample(id: string): Sample | undefined {
    const samples = this.getSamples();
    return samples.find(s => s.id === id);
  }

  saveSample(sample: Sample): Thenable<void> {
    const samples = this.getSamples();
    const index = samples.findIndex(s => s.id === sample.id);
    if (index >= 0) {
      samples[index] = sample;
    } else {
      samples.unshift(sample);
    }
    return this.saveSamples(samples);
  }

  deleteSample(id: string): Thenable<void> {
    const samples = this.getSamples().filter(s => s.id !== id);
    return this.saveSamples(samples);
  }

  getSampleSets(): SampleSet[] {
    return this.get<SampleSet[]>(STORAGE_KEYS.SAMPLE_SETS, []);
  }

  saveSampleSets(sets: SampleSet[]): Thenable<void> {
    return this.set(STORAGE_KEYS.SAMPLE_SETS, sets);
  }

  getCompareRuns(): CompareRun[] {
    return this.get<CompareRun[]>(STORAGE_KEYS.COMPARE_RUNS, []);
  }

  saveCompareRuns(runs: CompareRun[]): Thenable<void> {
    return this.set(STORAGE_KEYS.COMPARE_RUNS, runs);
  }

  getCompareRun(id: string): CompareRun | undefined {
    const runs = this.getCompareRuns();
    return runs.find(r => r.id === id);
  }

  saveCompareRun(run: CompareRun): Thenable<void> {
    const runs = this.getCompareRuns();
    const index = runs.findIndex(r => r.id === run.id);
    if (index >= 0) {
      runs[index] = run;
    } else {
      runs.unshift(run);
    }
    return this.saveCompareRuns(runs);
  }

  deleteCompareRun(id: string): Thenable<void> {
    const runs = this.getCompareRuns().filter(r => r.id !== id);
    return this.saveCompareRuns(runs);
  }

  getVariables(): Variable[] {
    return this.get<Variable[]>(STORAGE_KEYS.VARIABLES, []);
  }

  saveVariables(variables: Variable[]): Thenable<void> {
    return this.set(STORAGE_KEYS.VARIABLES, variables);
  }

  saveVariable(variable: Variable): Thenable<void> {
    const variables = this.getVariables();
    const index = variables.findIndex(v => v.id === variable.id);
    if (index >= 0) {
      variables[index] = variable;
    } else {
      variables.unshift(variable);
    }
    return this.saveVariables(variables);
  }

  deleteVariable(id: string): Thenable<void> {
    const variables = this.getVariables().filter(v => v.id !== id);
    return this.saveVariables(variables);
  }

  getReviewReports(): ReviewReport[] {
    return this.get<ReviewReport[]>(STORAGE_KEYS.REVIEW_REPORTS, []);
  }

  saveReviewReports(reports: ReviewReport[]): Thenable<void> {
    return this.set(STORAGE_KEYS.REVIEW_REPORTS, reports);
  }

  saveReviewReport(report: ReviewReport): Thenable<void> {
    const reports = this.getReviewReports();
    reports.unshift(report);
    return this.saveReviewReports(reports);
  }

  getSnippets(): Snippet[] {
    return this.get<Snippet[]>(STORAGE_KEYS.SNIPPETS, []);
  }

  saveSnippets(snippets: Snippet[]): Thenable<void> {
    return this.set(STORAGE_KEYS.SNIPPETS, snippets);
  }

  getSnippet(id: string): Snippet | undefined {
    const snippets = this.getSnippets();
    return snippets.find(s => s.id === id);
  }

  saveSnippet(snippet: Snippet): Thenable<void> {
    const snippets = this.getSnippets();
    const index = snippets.findIndex(s => s.id === snippet.id);
    if (index >= 0) {
      snippets[index] = snippet;
    } else {
      snippets.unshift(snippet);
    }
    return this.saveSnippets(snippets);
  }

  deleteSnippet(id: string): Thenable<void> {
    const snippets = this.getSnippets().filter(s => s.id !== id);
    return this.saveSnippets(snippets);
  }

  getSearchHistory(): SearchHistoryItem[] {
    return this.get<SearchHistoryItem[]>(STORAGE_KEYS.SEARCH_HISTORY, []);
  }

  addSearchHistory(item: SearchHistoryItem): Thenable<void> {
    const history = this.getSearchHistory();
    const filtered = history.filter(h => h.query !== item.query);
    filtered.unshift(item);
    const limited = filtered.slice(0, 50);
    return this.set(STORAGE_KEYS.SEARCH_HISTORY, limited);
  }

  clearSearchHistory(): Thenable<void> {
    return this.set(STORAGE_KEYS.SEARCH_HISTORY, []);
  }

  getFavorites(): FavoriteItem[] {
    return this.get<FavoriteItem[]>(STORAGE_KEYS.FAVORITES, []);
  }

  saveFavorites(favorites: FavoriteItem[]): Thenable<void> {
    return this.set(STORAGE_KEYS.FAVORITES, favorites);
  }

  addFavorite(favorite: FavoriteItem): Thenable<void> {
    const favorites = this.getFavorites();
    const exists = favorites.find(f => f.targetId === favorite.targetId && f.type === favorite.type);
    if (!exists) {
      favorites.unshift(favorite);
    }
    return this.saveFavorites(favorites);
  }

  removeFavorite(targetId: string, type: string): Thenable<void> {
    const favorites = this.getFavorites().filter(f => !(f.targetId === targetId && f.type === type));
    return this.saveFavorites(favorites);
  }

  isFavorite(targetId: string, type: string): boolean {
    const favorites = this.getFavorites();
    return favorites.some(f => f.targetId === targetId && f.type === type);
  }

  getShareTemplates(): ShareTemplate[] {
    return this.get<ShareTemplate[]>(STORAGE_KEYS.SHARE_TEMPLATES, []);
  }

  saveShareTemplate(template: ShareTemplate): Thenable<void> {
    const templates = this.getShareTemplates();
    templates.unshift(template);
    return this.set(STORAGE_KEYS.SHARE_TEMPLATES, templates);
  }

  generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}
