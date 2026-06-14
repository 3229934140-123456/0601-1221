import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { AIService } from '../services/ai';
import { ReviewReport, HallucinationPoint } from '../types';

export class ReviewViewProvider extends BaseViewProvider {
  private aiService: AIService;
  private currentContent: string = '';
  private currentReport: ReviewReport | null = null;
  private hallucinationPoints: HallucinationPoint[] = [];
  private rewriteSuggestions: string[] = [];
  private acceptanceCriteria: string[] = [];
  private overallScore: number = 0;
  private activeTab: 'review' | 'history' = 'review';
  private isAnalyzing: boolean = false;

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.reviewView');
    this.aiService = AIService.getInstance();
  }

  protected getHtml(): string {
    return `
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>评审报告</title>
        ${this.getStyles()}
        <style>
          .content-display {
            background: var(--vscode-input-background);
            border: 1px solid var(--vscode-border);
            border-radius: 4px;
            padding: 12px;
            font-size: 12px;
            line-height: 1.6;
            white-space: pre-wrap;
            word-break: break-word;
            max-height: 300px;
            overflow-y: auto;
          }
          
          .hallucination-highlight {
            background: rgba(248, 81, 73, 0.3);
            border-bottom: 2px solid var(--vscode-error);
            cursor: pointer;
            position: relative;
          }
          
          .hallucination-highlight:hover {
            background: rgba(248, 81, 73, 0.5);
          }
          
          .hallucination-highlight.severity-low {
            background: rgba(241, 224, 90, 0.2);
            border-bottom-color: var(--vscode-warning);
          }
          
          .hallucination-highlight.severity-medium {
            background: rgba(255, 165, 0, 0.2);
            border-bottom-color: #ffa500;
          }
          
          .hallucination-highlight.severity-high {
            background: rgba(248, 81, 73, 0.3);
            border-bottom-color: var(--vscode-error);
          }
          
          .severity-badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 10px;
            font-size: 11px;
            font-weight: 500;
          }
          
          .severity-low {
            background: rgba(241, 224, 90, 0.2);
            color: var(--vscode-warning);
          }
          
          .severity-medium {
            background: rgba(255, 165, 0, 0.2);
            color: #ffa500;
          }
          
          .severity-high {
            background: rgba(248, 81, 73, 0.2);
            color: var(--vscode-error);
          }
          
          .hallucination-item {
            padding: 8px;
            background: var(--vscode-bg-secondary);
            border-radius: 4px;
            margin-bottom: 6px;
            border-left: 3px solid var(--vscode-error);
          }
          
          .hallucination-item.severity-low {
            border-left-color: var(--vscode-warning);
          }
          
          .hallucination-item.severity-medium {
            border-left-color: #ffa500;
          }
          
          .hallucination-item.severity-high {
            border-left-color: var(--vscode-error);
          }
          
          .hallucination-text {
            font-size: 12px;
            font-weight: 500;
            margin-bottom: 4px;
          }
          
          .hallucination-desc {
            font-size: 11px;
            color: var(--vscode-text-secondary);
          }
          
          .score-circle {
            width: 80px;
            height: 80px;
            border-radius: 50%;
            background: conic-gradient(var(--vscode-success) calc(var(--score) * 1%), var(--vscode-bg-secondary) 0);
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
          }
          
          .score-circle::before {
            content: '';
            position: absolute;
            width: 60px;
            height: 60px;
            border-radius: 50%;
            background: var(--vscode-sideBar-background);
          }
          
          .score-value {
            position: relative;
            font-size: 20px;
            font-weight: 600;
            color: var(--vscode-foreground);
          }
          
          .score-label {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            text-align: center;
            margin-top: 4px;
          }
          
          .suggestion-item {
            padding: 8px 10px;
            background: var(--vscode-bg-secondary);
            border-radius: 4px;
            margin-bottom: 6px;
            font-size: 12px;
            display: flex;
            align-items: flex-start;
            gap: 8px;
          }
          
          .suggestion-icon {
            color: var(--vscode-info);
            flex-shrink: 0;
          }
          
          .criteria-item {
            padding: 8px 10px;
            background: var(--vscode-bg-secondary);
            border-radius: 4px;
            margin-bottom: 6px;
            font-size: 12px;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .criteria-check {
            color: var(--vscode-success);
            flex-shrink: 0;
          }
          
          .section-card {
            background: var(--vscode-bg-secondary);
            border: 1px solid var(--vscode-border);
            border-radius: 6px;
            padding: 12px;
            margin-bottom: 12px;
          }
          
          .section-title {
            font-size: 13px;
            font-weight: 600;
            margin-bottom: 10px;
            display: flex;
            align-items: center;
            gap: 6px;
          }
          
          .score-section {
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            flex-direction: column;
          }
          
          .action-row {
            display: flex;
            gap: 8px;
            flex-wrap: wrap;
          }
          
          .action-row .btn {
            flex: 1;
            min-width: 120px;
          }
          
          .empty-content {
            text-align: center;
            padding: 30px 20px;
            color: var(--vscode-text-secondary);
            background: var(--vscode-bg-secondary);
            border: 1px dashed var(--vscode-border);
            border-radius: 6px;
          }
          
          .empty-content-icon {
            font-size: 36px;
            margin-bottom: 8px;
            opacity: 0.5;
          }
          
          .history-item {
            padding: 10px;
            background: var(--vscode-bg-secondary);
            border: 1px solid var(--vscode-border);
            border-radius: 4px;
            margin-bottom: 6px;
            cursor: pointer;
            transition: background 0.2s;
          }
          
          .history-item:hover {
            background: var(--vscode-border);
          }
          
          .history-item-title {
            font-weight: 500;
            font-size: 12px;
            margin-bottom: 4px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          
          .history-item-score {
            font-size: 11px;
            font-weight: 600;
            color: var(--vscode-success);
          }
          
          .history-item-meta {
            font-size: 11px;
            color: var(--vscode-text-secondary);
          }
          
          .loading-inline {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 12px;
            justify-content: center;
            color: var(--vscode-text-secondary);
            font-size: 12px;
          }
          
          .content-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
          }
          
          .content-label {
            font-size: 12px;
            font-weight: 500;
          }
          
          .stat-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
            margin-bottom: 12px;
          }
          
          .stat-item {
            text-align: center;
            padding: 10px;
            background: var(--vscode-bg-secondary);
            border-radius: 4px;
          }
          
          .stat-value {
            font-size: 18px;
            font-weight: 600;
            color: var(--vscode-primary);
          }
          
          .stat-label {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            margin-top: 2px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h3>评审报告</h3>
          <div class="toolbar">
            <button class="btn btn-secondary btn-icon" id="exportBtn" title="导出报告">📤</button>
          </div>
        </div>
        
        <div class="tab-bar">
          <div class="tab-item active" data-tab="review">评审</div>
          <div class="tab-item" data-tab="history">历史记录</div>
        </div>
        
        <div class="container">
          <div id="reviewTab">
            <div class="section-card">
              <div class="section-title">📝 待评审内容</div>
              <div id="contentArea">
                <div class="empty-content">
                  <div class="empty-content-icon">📄</div>
                  <div>请选择一个回答进行评审</div>
                </div>
              </div>
              <div class="action-row mt-3">
                <button class="btn btn-primary" id="analyzeBtn" disabled>🔍 分析内容</button>
                <button class="btn btn-secondary" id="rewriteBtn" disabled>✏️ 生成改写建议</button>
                <button class="btn btn-secondary" id="criteriaBtn" disabled>📋 提取验收标准</button>
              </div>
            </div>
            
            <div id="analysisSection" style="display:none;">
              <div class="section-card">
                <div class="section-title">📊 总体评分</div>
                <div class="score-section">
                  <div class="score-circle" style="--score: 0;">
                    <span class="score-value" id="overallScore">0</span>
                  </div>
                  <div class="score-label">综合评分</div>
                </div>
                <div class="stat-grid">
                  <div class="stat-item">
                    <div class="stat-value" id="hallucinationCount">0</div>
                    <div class="stat-label">幻觉点</div>
                  </div>
                  <div class="stat-item">
                    <div class="stat-value" id="suggestionCount">0</div>
                    <div class="stat-label">改写建议</div>
                  </div>
                  <div class="stat-item">
                    <div class="stat-value" id="criteriaCount">0</div>
                    <div class="stat-label">验收标准</div>
                  </div>
                </div>
              </div>
              
              <div class="section-card">
                <div class="section-title">⚠️ 幻觉点检测</div>
                <div id="hallucinationsList">
                  <div class="text-sm text-muted">未检测到幻觉点</div>
                </div>
              </div>
              
              <div class="section-card">
                <div class="section-title">💡 改写建议</div>
                <div id="suggestionsList">
                  <div class="text-sm text-muted">暂无改写建议</div>
                </div>
              </div>
              
              <div class="section-card">
                <div class="section-title">✅ 验收标准</div>
                <div id="criteriaList">
                  <div class="text-sm text-muted">暂无验收标准</div>
                </div>
              </div>
              
              <button class="btn btn-primary" id="saveReportBtn" style="width:100%;">
                💾 保存评审报告
              </button>
            </div>
          </div>
          
          <div id="historyTab" style="display:none;">
            <div id="historyList"></div>
          </div>
        </div>
        
        ${this.getScript(`initReviewView();`)}
        <script>
          let currentContent = '';
          let currentReport = null;
          let hallucinationPoints = [];
          let rewriteSuggestions = [];
          let acceptanceCriteria = [];
          let overallScore = 0;
          let activeTab = 'review';
          let isAnalyzing = false;
          
          function initReviewView() {
            bindEvents();
            loadHistory();
            loadContent();
          }
          
          function bindEvents() {
            document.querySelectorAll('.tab-item').forEach(tab => {
              tab.addEventListener('click', () => {
                switchTab(tab.dataset.tab);
              });
            });
            
            document.getElementById('analyzeBtn').addEventListener('click', analyzeContent);
            document.getElementById('rewriteBtn').addEventListener('click', generateRewriteSuggestions);
            document.getElementById('criteriaBtn').addEventListener('click', extractAcceptanceCriteria);
            document.getElementById('saveReportBtn').addEventListener('click', saveReport);
            document.getElementById('exportBtn').addEventListener('click', exportReport);
          }
          
          function switchTab(tab) {
            activeTab = tab;
            document.querySelectorAll('.tab-item').forEach(t => {
              t.classList.toggle('active', t.dataset.tab === tab);
            });
            document.getElementById('reviewTab').style.display = tab === 'review' ? 'block' : 'none';
            document.getElementById('historyTab').style.display = tab === 'history' ? 'block' : 'none';
            if (tab === 'history') {
              loadHistory();
            }
          }
          
          function loadContent() {
            sendMessage('getContent');
          }
          
          function setContent(content) {
            currentContent = content;
            const area = document.getElementById('contentArea');
            
            if (!content) {
              area.innerHTML = \`
                <div class="empty-content">
                  <div class="empty-content-icon">📄</div>
                  <div>请选择一个回答进行评审</div>
                </div>
              \`;
              document.getElementById('analyzeBtn').disabled = true;
              document.getElementById('rewriteBtn').disabled = true;
              document.getElementById('criteriaBtn').disabled = true;
              return;
            }
            
            area.innerHTML = \`
              <div class="content-display scrollbar" id="contentDisplay">\${escapeHtml(content)}</div>
            \`;
            
            document.getElementById('analyzeBtn').disabled = false;
            document.getElementById('rewriteBtn').disabled = false;
            document.getElementById('criteriaBtn').disabled = false;
            
            resetAnalysis();
          }
          
          function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
          }
          
          function resetAnalysis() {
            hallucinationPoints = [];
            rewriteSuggestions = [];
            acceptanceCriteria = [];
            overallScore = 0;
            document.getElementById('analysisSection').style.display = 'none';
          }
          
          async function analyzeContent() {
            if (isAnalyzing || !currentContent) return;
            
            isAnalyzing = true;
            const btn = document.getElementById('analyzeBtn');
            btn.disabled = true;
            btn.innerHTML = '<div class="loading" style="width:12px;height:12px;border-width:2px;"></div> 分析中...';
            
            sendMessage('analyzeContent', { content: currentContent });
          }
          
          async function generateRewriteSuggestions() {
            if (!currentContent) return;
            
            const btn = document.getElementById('rewriteBtn');
            btn.disabled = true;
            btn.innerHTML = '<div class="loading" style="width:12px;height:12px;border-width:2px;"></div> 生成中...';
            
            sendMessage('generateRewriteSuggestions', { content: currentContent });
          }
          
          async function extractAcceptanceCriteria() {
            if (!currentContent) return;
            
            const btn = document.getElementById('criteriaBtn');
            btn.disabled = true;
            btn.innerHTML = '<div class="loading" style="width:12px;height:12px;border-width:2px;"></div> 提取中...';
            
            sendMessage('extractAcceptanceCriteria', { content: currentContent });
          }
          
          function showAnalysisSection() {
            document.getElementById('analysisSection').style.display = 'block';
            updateAnalysisDisplay();
          }
          
          function updateAnalysisDisplay() {
            document.getElementById('overallScore').textContent = overallScore;
            document.querySelector('.score-circle').style.setProperty('--score', overallScore);
            
            document.getElementById('hallucinationCount').textContent = hallucinationPoints.length;
            document.getElementById('suggestionCount').textContent = rewriteSuggestions.length;
            document.getElementById('criteriaCount').textContent = acceptanceCriteria.length;
            
            renderHallucinations();
            renderSuggestions();
            renderCriteria();
            renderHighlightedContent();
          }
          
          function renderHighlightedContent() {
            if (hallucinationPoints.length === 0) {
              return;
            }
            
            const display = document.getElementById('contentDisplay');
            if (!display) return;
            
            let content = currentContent;
            const sortedPoints = [...hallucinationPoints].sort((a, b) => b.startIndex - a.startIndex);
            
            for (const point of sortedPoints) {
              const before = content.slice(0, point.startIndex);
              const highlighted = content.slice(point.startIndex, point.endIndex);
              const after = content.slice(point.endIndex);
              content = before + 
                \`<span class="hallucination-highlight severity-\${point.severity}" 
                  data-id="\${point.id}" title="\${escapeHtml(point.description)}">\${escapeHtml(highlighted)}</span>\` + 
                after;
            }
            
            display.innerHTML = content;
          }
          
          function renderHallucinations() {
            const list = document.getElementById('hallucinationsList');
            
            if (hallucinationPoints.length === 0) {
              list.innerHTML = '<div class="text-sm text-muted">未检测到幻觉点</div>';
              return;
            }
            
            const severityLabels = { low: '低', medium: '中', high: '高' };
            
            list.innerHTML = hallucinationPoints.map(point => \`
              <div class="hallucination-item severity-\${point.severity}">
                <div class="hallucination-text">"\${escapeHtml(point.text)}"</div>
                <div class="hallucination-desc">\${escapeHtml(point.description)}</div>
                <div class="mt-2">
                  <span class="severity-badge severity-\${point.severity}">\${severityLabels[point.severity]}严重性</span>
                </div>
              </div>
            \`).join('');
          }
          
          function renderSuggestions() {
            const list = document.getElementById('suggestionsList');
            
            if (rewriteSuggestions.length === 0) {
              list.innerHTML = '<div class="text-sm text-muted">暂无改写建议</div>';
              return;
            }
            
            list.innerHTML = rewriteSuggestions.map(suggestion => \`
              <div class="suggestion-item">
                <span class="suggestion-icon">💡</span>
                <span>\${escapeHtml(suggestion)}</span>
              </div>
            \`).join('');
          }
          
          function renderCriteria() {
            const list = document.getElementById('criteriaList');
            
            if (acceptanceCriteria.length === 0) {
              list.innerHTML = '<div class="text-sm text-muted">暂无验收标准</div>';
              return;
            }
            
            list.innerHTML = acceptanceCriteria.map(criteria => \`
              <div class="criteria-item">
                <span class="criteria-check">✓</span>
                <span>\${escapeHtml(criteria)}</span>
              </div>
            \`).join('');
          }
          
          function saveReport() {
            sendMessage('saveReport', {
              content: currentContent,
              score: overallScore,
              hallucinationPoints,
              rewriteSuggestions,
              acceptanceCriteria
            });
          }
          
          function exportReport() {
            sendMessage('exportReport');
          }
          
          function loadHistory() {
            sendMessage('getHistory');
          }
          
          function renderHistory(reports) {
            const list = document.getElementById('historyList');
            
            if (reports.length === 0) {
              list.innerHTML = \`
                <div class="empty-state">
                  <div class="empty-state-icon">📜</div>
                  <div class="empty-state-text">暂无评审历史</div>
                </div>
              \`;
              return;
            }
            
            list.innerHTML = reports.map(report => \`
              <div class="history-item" onclick="loadReport('\${report.id}')">
                <div class="history-item-title">
                  <span class="truncate" style="flex:1;">\${escapeHtml(report.content.slice(0, 50))}...</span>
                  <span class="history-item-score">\${report.score}分</span>
                </div>
                <div class="history-item-meta">
                  \${new Date(report.createdAt).toLocaleString()} · 
                  \${report.hallucinationPoints?.length || 0} 个幻觉点
                </div>
              </div>
            \`).join('');
          }
          
          function loadReport(id) {
            sendMessage('loadReport', { id });
          }
          
          window.handleMessage = function(message) {
            switch (message.type) {
              case 'contentLoaded':
                setContent(message.data.content);
                break;
              case 'analysisComplete':
                isAnalyzing = false;
                const btn = document.getElementById('analyzeBtn');
                btn.disabled = false;
                btn.innerHTML = '🔍 分析内容';
                
                hallucinationPoints = message.data.hallucinationPoints || [];
                overallScore = message.data.score || 0;
                showAnalysisSection();
                break;
              case 'rewriteSuggestionsGenerated':
                const rewriteBtn = document.getElementById('rewriteBtn');
                rewriteBtn.disabled = false;
                rewriteBtn.innerHTML = '✏️ 生成改写建议';
                
                rewriteSuggestions = message.data.suggestions || [];
                showAnalysisSection();
                break;
              case 'criteriaExtracted':
                const criteriaBtn = document.getElementById('criteriaBtn');
                criteriaBtn.disabled = false;
                criteriaBtn.innerHTML = '📋 提取验收标准';
                
                acceptanceCriteria = message.data.criteria || [];
                showAnalysisSection();
                break;
              case 'reportSaved':
                vscode.postMessage({ type: 'showToast', data: { message: '评审报告已保存' } });
                break;
              case 'historyLoaded':
                renderHistory(message.data.reports);
                break;
              case 'reportLoaded':
                currentReport = message.data.report;
                currentContent = message.data.report.content;
                hallucinationPoints = message.data.report.hallucinationPoints || [];
                rewriteSuggestions = message.data.report.rewriteSuggestions || [];
                acceptanceCriteria = message.data.report.acceptanceCriteria || [];
                overallScore = message.data.report.score || 0;
                
                switchTab('review');
                setContent(currentContent);
                showAnalysisSection();
                break;
              case 'exportReady':
                downloadFile(message.data.filename, message.data.content, 'json');
                break;
            }
          };
          
          function downloadFile(filename, content, format) {
            const blob = new Blob([content], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            URL.revokeObjectURL(url);
          }
        </script>
      </body>
      </html>
    `;
  }

  protected async handleMessage(message: any): Promise<void> {
    switch (message.type) {
      case 'getContent':
        this.sendContent();
        break;
      case 'analyzeContent':
        await this.analyzeContent(message.data.content);
        break;
      case 'generateRewriteSuggestions':
        await this.generateRewriteSuggestions(message.data.content);
        break;
      case 'extractAcceptanceCriteria':
        await this.extractAcceptanceCriteria(message.data.content);
        break;
      case 'saveReport':
        await this.saveReport(message.data);
        break;
      case 'getHistory':
        this.sendHistory();
        break;
      case 'loadReport':
        this.loadReport(message.data.id);
        break;
      case 'exportReport':
        this.exportReport();
        break;
    }
  }

  private sendContent(): void {
    this.postMessage({ type: 'contentLoaded', data: { content: this.currentContent } });
  }

  public setContent(content: string): void {
    this.currentContent = content;
    this.currentReport = null;
    this.hallucinationPoints = [];
    this.rewriteSuggestions = [];
    this.acceptanceCriteria = [];
    this.overallScore = 0;
    this.postMessage({ type: 'contentLoaded', data: { content } });
  }

  private async analyzeContent(content: string): Promise<void> {
    this.isAnalyzing = true;

    const hallucinations = this.aiService.detectHallucinations(content);
    this.hallucinationPoints = hallucinations;

    const score = await this.aiService.rateResponse('', content);
    this.overallScore = score;

    this.isAnalyzing = false;
    this.postMessage({
      type: 'analysisComplete',
      data: {
        hallucinationPoints: this.hallucinationPoints,
        score: this.overallScore,
      }
    });
  }

  private async generateRewriteSuggestions(content: string): Promise<void> {
    const suggestions = await this.aiService.generateRewriteSuggestions(content);
    this.rewriteSuggestions = suggestions;

    this.postMessage({
      type: 'rewriteSuggestionsGenerated',
      data: { suggestions }
    });
  }

  private async extractAcceptanceCriteria(content: string): Promise<void> {
    const criteria = await this.aiService.extractAcceptanceCriteria(content);
    this.acceptanceCriteria = criteria;

    this.postMessage({
      type: 'criteriaExtracted',
      data: { criteria }
    });
  }

  private async saveReport(data: {
    content: string;
    score: number;
    hallucinationPoints: HallucinationPoint[];
    rewriteSuggestions: string[];
    acceptanceCriteria: string[];
  }): Promise<void> {
    const report: ReviewReport = {
      id: this.storage.generateId(),
      promptId: '',
      content: data.content,
      score: data.score,
      hallucinationPoints: data.hallucinationPoints,
      rewriteSuggestions: data.rewriteSuggestions,
      acceptanceCriteria: data.acceptanceCriteria,
      createdAt: Date.now(),
    };

    this.currentReport = report;
    await this.storage.saveReviewReport(report);
    this.postMessage({ type: 'reportSaved', data: { report } });
  }

  private sendHistory(): void {
    const reports = this.storage.getReviewReports();
    this.postMessage({ type: 'historyLoaded', data: { reports } });
  }

  private loadReport(id: string): void {
    const reports = this.storage.getReviewReports();
    const report = reports.find(r => r.id === id);
    if (report) {
      this.currentReport = report;
      this.currentContent = report.content;
      this.hallucinationPoints = report.hallucinationPoints;
      this.rewriteSuggestions = report.rewriteSuggestions;
      this.acceptanceCriteria = report.acceptanceCriteria;
      this.overallScore = report.score;
      this.postMessage({ type: 'reportLoaded', data: { report } });
    }
  }

  private exportReport(): void {
    const report = this.currentReport;
    if (!report) {
      if (this.currentContent) {
        const tempReport = {
          content: this.currentContent,
          score: this.overallScore,
          hallucinationPoints: this.hallucinationPoints,
          rewriteSuggestions: this.rewriteSuggestions,
          acceptanceCriteria: this.acceptanceCriteria,
          exportedAt: new Date().toISOString(),
        };
        const content = JSON.stringify(tempReport, null, 2);
        this.postMessage({
          type: 'exportReady',
          data: { filename: `review-export.json`, content, format: 'json' }
        });
      }
      return;
    }

    const content = JSON.stringify(report, null, 2);
    this.postMessage({
      type: 'exportReady',
      data: { filename: `review-report-${report.id}.json`, content, format: 'json' }
    });
  }

  protected onVisibilityChange?(visible: boolean): void {
    if (visible && this.activeTab === 'history') {
      this.sendHistory();
    }
  }
}
