import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { AIService } from '../services/ai';
import { CompareRun, CompareResponse } from '../types';

interface ModelConfig {
  id: string;
  model: string;
  temperature: number;
  maxTokens: number;
  enabled: boolean;
}

export class CompareViewProvider extends BaseViewProvider {
  private aiService: AIService;
  private currentRun: CompareRun | null = null;
  private modelConfigs: ModelConfig[] = [
    { id: '1', model: 'gpt-4', temperature: 0.7, maxTokens: 2000, enabled: true },
    { id: '2', model: 'gpt-3.5-turbo', temperature: 0.7, maxTokens: 2000, enabled: true },
  ];
  private scoringMode: 'stars' | 'score' = 'score';
  private activeTab: 'run' | 'history' = 'run';

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.compareView');
    this.aiService = AIService.getInstance();
  }

  protected getHtml(): string {
    return `
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>对比运行</title>
        ${this.getStyles()}
        <style>
          .compare-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 12px;
          }
          
          .response-card {
            background: var(--vscode-bg-secondary);
            border: 1px solid var(--vscode-border);
            border-radius: 6px;
            padding: 12px;
            display: flex;
            flex-direction: column;
            min-height: 300px;
          }
          
          .response-card-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 8px;
            padding-bottom: 8px;
            border-bottom: 1px solid var(--vscode-border);
          }
          
          .response-model {
            font-weight: 600;
            font-size: 13px;
          }
          
          .response-meta {
            display: flex;
            gap: 8px;
            font-size: 11px;
            color: var(--vscode-text-secondary);
            margin-bottom: 8px;
            flex-wrap: wrap;
          }
          
          .response-content {
            flex: 1;
            font-size: 12px;
            line-height: 1.6;
            overflow-y: auto;
            max-height: 300px;
            padding: 8px;
            background: var(--vscode-input-background);
            border-radius: 4px;
            white-space: pre-wrap;
            word-break: break-word;
          }
          
          .response-scoring {
            margin-top: 10px;
            padding-top: 10px;
            border-top: 1px solid var(--vscode-border);
          }
          
          .star-rating {
            display: flex;
            gap: 2px;
            font-size: 18px;
          }
          
          .score-input {
            width: 80px;
            padding: 4px 8px;
            border: 1px solid var(--vscode-border);
            border-radius: 4px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
          }
          
          .model-config-item {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px;
            background: var(--vscode-bg-secondary);
            border-radius: 4px;
            margin-bottom: 6px;
          }
          
          .model-config-item input[type="text"],
          .model-config-item input[type="number"] {
            flex: 1;
            padding: 4px 8px;
            border: 1px solid var(--vscode-border);
            border-radius: 4px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            font-size: 12px;
          }
          
          .config-label {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            min-width: 60px;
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
          }
          
          .history-item-meta {
            font-size: 11px;
            color: var(--vscode-text-secondary);
          }
          
          .status-badge {
            display: inline-block;
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 10px;
            font-weight: 500;
          }
          
          .status-running {
            background: rgba(55, 148, 255, 0.2);
            color: var(--vscode-info);
          }
          
          .status-completed {
            background: rgba(78, 201, 176, 0.2);
            color: var(--vscode-success);
          }
          
          .status-failed {
            background: rgba(248, 81, 73, 0.2);
            color: var(--vscode-error);
          }
          
          .scoring-mode-toggle {
            display: flex;
            gap: 4px;
          }
          
          .scoring-mode-toggle .btn {
            padding: 2px 8px;
            font-size: 11px;
          }
          
          .add-model-btn {
            width: 100%;
            padding: 8px;
            border: 1px dashed var(--vscode-border);
            border-radius: 4px;
            background: transparent;
            color: var(--vscode-text-secondary);
            cursor: pointer;
            font-size: 12px;
            transition: all 0.2s;
          }
          
          .add-model-btn:hover {
            border-color: var(--vscode-primary);
            color: var(--vscode-primary);
          }
          
          .section-title {
            font-size: 12px;
            font-weight: 600;
            margin-bottom: 8px;
            color: var(--vscode-foreground);
          }
          
          .export-menu {
            position: relative;
          }
          
          .export-dropdown {
            position: absolute;
            top: 100%;
            right: 0;
            background: var(--vscode-sideBar-background);
            border: 1px solid var(--vscode-border);
            border-radius: 4px;
            padding: 4px;
            z-index: 20;
            min-width: 120px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
          }
          
          .export-dropdown button {
            display: block;
            width: 100%;
            padding: 6px 10px;
            background: transparent;
            border: none;
            color: var(--vscode-foreground);
            cursor: pointer;
            text-align: left;
            font-size: 12px;
            border-radius: 3px;
          }
          
          .export-dropdown button:hover {
            background: var(--vscode-bg-secondary);
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h3>对比运行</h3>
          <div class="toolbar">
            <div class="scoring-mode-toggle">
              <button class="btn btn-secondary btn-icon" id="scoreModeBtn" title="打分模式">📊</button>
            </div>
            <div class="export-menu">
              <button class="btn btn-secondary btn-icon" id="exportBtn" title="导出">📤</button>
              <div class="export-dropdown" id="exportDropdown" style="display:none;">
                <button data-format="json">导出 JSON</button>
                <button data-format="csv">导出 CSV</button>
              </div>
            </div>
          </div>
        </div>
        
        <div class="tab-bar">
          <div class="tab-item active" data-tab="run">运行</div>
          <div class="tab-item" data-tab="history">历史记录</div>
        </div>
        
        <div class="container">
          <div id="runTab">
            <div class="card mb-3">
              <div class="section-title">输入配置</div>
              <div class="mb-2">
                <label class="text-sm text-muted">提示词</label>
                <textarea class="textarea mt-2" id="promptInput" placeholder="请输入提示词..."></textarea>
              </div>
              <div class="mb-2">
                <label class="text-sm text-muted">输入内容</label>
                <textarea class="textarea mt-2" id="inputContent" placeholder="请输入测试内容..."></textarea>
              </div>
            </div>
            
            <div class="card mb-3">
              <div class="card-header">
                <div class="section-title" style="margin-bottom:0;">模型配置</div>
              </div>
              <div id="modelConfigs"></div>
              <button class="add-model-btn mt-2" id="addModelBtn">+ 添加模型配置</button>
            </div>
            
            <button class="btn btn-primary" id="runBtn" style="width:100%; padding:10px;">
              ▶ 运行对比
            </button>
            
            <div class="divider"></div>
            
            <div id="resultsArea">
              <div class="empty-state">
                <div class="empty-state-icon">📊</div>
                <div class="empty-state-text">配置模型并点击运行开始对比</div>
              </div>
            </div>
          </div>
          
          <div id="historyTab" style="display:none;">
            <div id="historyList"></div>
          </div>
        </div>
        
        ${this.getScript(`initCompareView();`)}
        <script>
          let modelConfigs = [
            { id: '1', model: 'gpt-4', temperature: 0.7, maxTokens: 2000, enabled: true },
            { id: '2', model: 'gpt-3.5-turbo', temperature: 0.7, maxTokens: 2000, enabled: true },
          ];
          let currentRun = null;
          let scoringMode = 'score';
          let activeTab = 'run';
          
          function initCompareView() {
            renderModelConfigs();
            loadHistory();
            bindEvents();
          }
          
          function bindEvents() {
            document.getElementById('addModelBtn').addEventListener('click', addModelConfig);
            document.getElementById('runBtn').addEventListener('click', runComparison);
            document.getElementById('scoreModeBtn').addEventListener('click', toggleScoringMode);
            document.getElementById('exportBtn').addEventListener('click', toggleExportDropdown);
            
            document.querySelectorAll('.tab-item').forEach(tab => {
              tab.addEventListener('click', () => {
                switchTab(tab.dataset.tab);
              });
            });
            
            document.querySelectorAll('#exportDropdown button').forEach(btn => {
              btn.addEventListener('click', () => {
                exportData(btn.dataset.format);
                document.getElementById('exportDropdown').style.display = 'none';
              });
            });
            
            document.addEventListener('click', (e) => {
              const dropdown = document.getElementById('exportDropdown');
              const exportBtn = document.getElementById('exportBtn');
              if (!dropdown.contains(e.target) && !exportBtn.contains(e.target)) {
                dropdown.style.display = 'none';
              }
            });
          }
          
          function switchTab(tab) {
            activeTab = tab;
            document.querySelectorAll('.tab-item').forEach(t => {
              t.classList.toggle('active', t.dataset.tab === tab);
            });
            document.getElementById('runTab').style.display = tab === 'run' ? 'block' : 'none';
            document.getElementById('historyTab').style.display = tab === 'history' ? 'block' : 'none';
            if (tab === 'history') {
              loadHistory();
            }
          }
          
          function toggleExportDropdown() {
            const dropdown = document.getElementById('exportDropdown');
            dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
          }
          
          function toggleScoringMode() {
            scoringMode = scoringMode === 'score' ? 'stars' : 'score';
            sendMessage('setScoringMode', { mode: scoringMode });
            if (currentRun) {
              renderResults();
            }
          }
          
          function renderModelConfigs() {
            const container = document.getElementById('modelConfigs');
            container.innerHTML = modelConfigs.map((config, index) => \`
              <div class="model-config-item" data-id="\${config.id}">
                <input type="checkbox" \${config.enabled ? 'checked' : ''} 
                  onchange="toggleModelConfig('\${config.id}')" style="width:auto;">
                <input type="text" value="\${config.model}" 
                  onchange="updateModelConfig('\${config.id}', 'model', this.value)"
                  placeholder="模型名称" style="flex:2;">
                <span class="config-label">温度:</span>
                <input type="number" step="0.1" min="0" max="2" value="\${config.temperature}"
                  onchange="updateModelConfig('\${config.id}', 'temperature', parseFloat(this.value))">
                <span class="config-label">Token:</span>
                <input type="number" min="1" value="\${config.maxTokens}"
                  onchange="updateModelConfig('\${config.id}', 'maxTokens', parseInt(this.value))">
                <button class="btn btn-secondary btn-icon" onclick="removeModelConfig('\${config.id}')" title="删除">✕</button>
              </div>
            \`).join('');
          }
          
          function addModelConfig() {
            const id = Date.now().toString(36);
            modelConfigs.push({
              id,
              model: 'gpt-4',
              temperature: 0.7,
              maxTokens: 2000,
              enabled: true
            });
            renderModelConfigs();
            sendMessage('updateModelConfigs', { configs: modelConfigs });
          }
          
          function toggleModelConfig(id) {
            const config = modelConfigs.find(c => c.id === id);
            if (config) {
              config.enabled = !config.enabled;
              sendMessage('updateModelConfigs', { configs: modelConfigs });
            }
          }
          
          function updateModelConfig(id, field, value) {
            const config = modelConfigs.find(c => c.id === id);
            if (config) {
              config[field] = value;
              sendMessage('updateModelConfigs', { configs: modelConfigs });
            }
          }
          
          function removeModelConfig(id) {
            if (modelConfigs.length <= 1) {
              return;
            }
            modelConfigs = modelConfigs.filter(c => c.id !== id);
            renderModelConfigs();
            sendMessage('updateModelConfigs', { configs: modelConfigs });
          }
          
          function runComparison() {
            const prompt = document.getElementById('promptInput').value;
            const input = document.getElementById('inputContent').value;
            const enabledConfigs = modelConfigs.filter(c => c.enabled);
            
            if (!prompt && !input) {
              alert('请输入提示词或测试内容');
              return;
            }
            
            if (enabledConfigs.length === 0) {
              alert('请至少启用一个模型配置');
              return;
            }
            
            sendMessage('runComparison', {
              prompt,
              input,
              configs: enabledConfigs
            });
          }
          
          function renderResults() {
            const container = document.getElementById('resultsArea');
            
            if (!currentRun || !currentRun.responses || currentRun.responses.length === 0) {
              container.innerHTML = \`
                <div class="empty-state">
                  <div class="empty-state-icon">📊</div>
                  <div class="empty-state-text">配置模型并点击运行开始对比</div>
                </div>
              \`;
              return;
            }
            
            container.innerHTML = \`
              <div class="section-title mb-2">运行结果 - \${currentRun.name}</div>
              <div class="compare-grid">
                \${currentRun.responses.map(resp => renderResponseCard(resp)).join('')}
              </div>
            \`;
          }
          
          function renderResponseCard(response) {
            const statusClass = response.status === 'running' ? 'status-running' :
                               response.status === 'completed' ? 'status-completed' :
                               response.status === 'failed' ? 'status-failed' : '';
            const statusText = response.status === 'running' ? '运行中' :
                              response.status === 'completed' ? '已完成' :
                              response.status === 'failed' ? '失败' : '等待中';
            
            const scoringHtml = response.status === 'completed' ? (
              scoringMode === 'stars' ? \`
                <div class="star-rating" data-id="\${response.id}">
                  \${[1,2,3,4,5].map(i => \`
                    <span class="star \${(response.score || 0) >= i * 20 ? 'active' : ''}" 
                      data-score="\${i * 20}" onclick="setScore('\${response.id}', \${i * 20})">★</span>
                  \`).join('')}
                </div>
              \` : \`
                <div class="flex items-center gap-2">
                  <span class="text-sm text-muted">得分:</span>
                  <input type="number" class="score-input" min="0" max="100" 
                    value="\${response.score || ''}" 
                    onchange="setScore('\${response.id}', parseInt(this.value) || 0)"
                    placeholder="0-100">
                  <span class="text-sm text-muted">/ 100</span>
                </div>
              \`
            ) : '';
            
            return \`
              <div class="response-card">
                <div class="response-card-header">
                  <span class="response-model">\${response.model}</span>
                  <span class="status-badge \${statusClass}">\${statusText}</span>
                </div>
                <div class="response-meta">
                  \${response.runtime !== undefined ? \`<span>⏱ \${response.runtime.toFixed(0)}ms</span>\` : ''}
                  \${response.tokens !== undefined ? \`<span>🔤 \${response.tokens} tokens</span>\` : ''}
                  \${response.score !== undefined ? \`<span>⭐ \${response.score}分</span>\` : ''}
                </div>
                <div class="response-content scrollbar">
                  \${response.status === 'running' ? \`
                    <div style="display:flex;align-items:center;gap:8px;">
                      <div class="loading"></div>
                      <span>正在生成...</span>
                    </div>
                  \` : response.status === 'failed' ? '生成失败，请重试' : (response.content || '')}
                </div>
                <div class="response-scoring">
                  \${scoringHtml}
                </div>
              </div>
            \`;
          }
          
          function setScore(responseId, score) {
            sendMessage('setScore', { responseId, score });
          }
          
          function loadHistory() {
            sendMessage('getHistory');
          }
          
          function renderHistory(runs) {
            const container = document.getElementById('historyList');
            
            if (runs.length === 0) {
              container.innerHTML = \`
                <div class="empty-state">
                  <div class="empty-state-icon">📜</div>
                  <div class="empty-state-text">暂无历史记录</div>
                </div>
              \`;
              return;
            }
            
            container.innerHTML = runs.map(run => \`
              <div class="history-item" onclick="loadRun('\${run.id}')">
                <div class="history-item-title">\${run.name}</div>
                <div class="history-item-meta">
                  \${new Date(run.createdAt).toLocaleString()} · 
                  \${run.responses.length} 个回答 · 
                  <span class="status-badge \${run.status === 'completed' ? 'status-completed' : run.status === 'running' ? 'status-running' : 'status-failed'}">
                    \${run.status === 'completed' ? '已完成' : run.status === 'running' ? '运行中' : '失败'}
                  </span>
                </div>
              </div>
            \`).join('');
          }
          
          function loadRun(id) {
            sendMessage('loadRun', { id });
          }
          
          function exportData(format) {
            sendMessage('exportData', { format });
          }
          
          window.handleMessage = function(message) {
            switch (message.type) {
              case 'runStarted':
                currentRun = message.data.run;
                switchTab('run');
                renderResults();
                break;
              case 'responseUpdated':
                if (currentRun) {
                  const idx = currentRun.responses.findIndex(r => r.id === message.data.response.id);
                  if (idx >= 0) {
                    currentRun.responses[idx] = message.data.response;
                    renderResults();
                  }
                }
                break;
              case 'runCompleted':
                currentRun = message.data.run;
                renderResults();
                break;
              case 'historyLoaded':
                renderHistory(message.data.runs);
                break;
              case 'runLoaded':
                currentRun = message.data.run;
                switchTab('run');
                renderResults();
                break;
              case 'scoreUpdated':
                if (currentRun) {
                  const idx = currentRun.responses.findIndex(r => r.id === message.data.responseId);
                  if (idx >= 0) {
                    currentRun.responses[idx].score = message.data.score;
                    renderResults();
                  }
                }
                break;
              case 'exportReady':
                downloadFile(message.data.filename, message.data.content, message.data.format);
                break;
            }
          };
          
          function downloadFile(filename, content, format) {
            const mime = format === 'json' ? 'application/json' : 'text/csv';
            const blob = new Blob([content], { type: mime });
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
      case 'runComparison':
        await this.runComparison(message.data.prompt, message.data.input, message.data.configs);
        break;
      case 'setScore':
        this.setScore(message.data.responseId, message.data.score);
        break;
      case 'getHistory':
        this.sendHistory();
        break;
      case 'loadRun':
        this.loadRun(message.data.id);
        break;
      case 'updateModelConfigs':
        this.modelConfigs = message.data.configs;
        break;
      case 'setScoringMode':
        this.scoringMode = message.data.mode;
        break;
      case 'exportData':
        this.exportData(message.data.format);
        break;
    }
  }

  private async runComparison(prompt: string, input: string, configs: ModelConfig[]): Promise<void> {
    const runId = this.storage.generateId();
    const responses: CompareResponse[] = configs.map((config, index) => ({
      id: `${runId}-${index}`,
      model: config.model,
      content: '',
      status: 'pending',
    }));

    this.currentRun = {
      id: runId,
      name: `对比运行 ${new Date().toLocaleString()}`,
      input: input || prompt,
      responses,
      createdAt: Date.now(),
      status: 'running',
    };

    this.postMessage({ type: 'runStarted', data: { run: this.currentRun } });

    Promise.all(configs.map(async (config, index) => {
      const responseId = `${runId}-${index}`;
      
      try {
        this.currentRun!.responses[index].status = 'running';
        this.postMessage({
          type: 'responseUpdated',
          data: { response: this.currentRun!.responses[index] }
        });

        const result = await this.aiService.chatCompletion({
          messages: [
            ...(prompt ? [{ role: 'system' as const, content: prompt }] : []),
            { role: 'user' as const, content: input || prompt },
          ],
          model: config.model,
          temperature: config.temperature,
          maxTokens: config.maxTokens,
        });

        this.currentRun!.responses[index] = {
          ...this.currentRun!.responses[index],
          content: result.content,
          runtime: result.runtime,
          tokens: result.tokens,
          status: 'completed',
        };

        const score = await this.aiService.rateResponse(prompt || input, result.content);
        this.currentRun!.responses[index].score = score;

      } catch (error) {
        this.currentRun!.responses[index].status = 'failed';
        this.currentRun!.responses[index].content = error instanceof Error ? error.message : '未知错误';
      }

      this.postMessage({
        type: 'responseUpdated',
        data: { response: this.currentRun!.responses[index] }
      });
    })).then(() => {
      if (this.currentRun) {
        this.currentRun.status = 'completed';
        this.storage.saveCompareRun(this.currentRun);
        this.postMessage({ type: 'runCompleted', data: { run: this.currentRun } });
      }
    });
  }

  private setScore(responseId: string, score: number): void {
    if (!this.currentRun) return;
    
    const response = this.currentRun.responses.find(r => r.id === responseId);
    if (response) {
      response.score = score;
      this.storage.saveCompareRun(this.currentRun);
      this.postMessage({ type: 'scoreUpdated', data: { responseId, score } });
    }
  }

  private sendHistory(): void {
    const runs = this.storage.getCompareRuns();
    this.postMessage({ type: 'historyLoaded', data: { runs } });
  }

  private loadRun(id: string): void {
    const run = this.storage.getCompareRun(id);
    if (run) {
      this.currentRun = run;
      this.postMessage({ type: 'runLoaded', data: { run } });
    }
  }

  private exportData(format: 'json' | 'csv'): void {
    if (!this.currentRun) return;

    let content: string;
    let filename: string;

    if (format === 'json') {
      content = JSON.stringify(this.currentRun, null, 2);
      filename = `compare-run-${this.currentRun.id}.json`;
    } else {
      const headers = ['模型', '得分', '运行时间(ms)', 'Token数', '状态', '内容'];
      const rows = this.currentRun.responses.map(r => [
        r.model,
        r.score?.toString() || '',
        r.runtime?.toString() || '',
        r.tokens?.toString() || '',
        r.status,
        `"${r.content.replace(/"/g, '""').replace(/\n/g, '\\n')}"`
      ]);
      content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      filename = `compare-run-${this.currentRun.id}.csv`;
    }

    this.postMessage({
      type: 'exportReady',
      data: { filename, content, format }
    });
  }

  protected onVisibilityChange?(visible: boolean): void {
    if (visible && this.activeTab === 'history') {
      this.sendHistory();
    }
  }
}
