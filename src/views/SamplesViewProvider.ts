import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { Sample, SampleSet, Snippet, FavoriteItem } from '../types';
import { generateId, formatRelativeTime, truncateText } from '../utils/helpers';

export class SamplesViewProvider extends BaseViewProvider {
  private activeTab: 'samples' | 'snippets' = 'samples';
  private activeSampleSetId: string | null = null;
  private activeSampleId: string | null = null;
  private searchQuery: string = '';
  private showFavoritesOnly: boolean = false;

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.samplesView');
  }

  protected getHtml(): string {
    const sampleSets = this.storage.getSampleSets();
    const samples = this.storage.getSamples();
    const snippets = this.storage.getSnippets();
    const favorites = this.storage.getFavorites();

    if (sampleSets.length > 0 && !this.activeSampleSetId) {
      this.activeSampleSetId = sampleSets[0].id;
    }

    const filteredSamples = this.filterSamples(samples);
    const filteredSnippets = this.filterSnippets(snippets);

    return `
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>样例管理</title>
        ${this.getStyles()}
        <style>
          .sidebar {
            width: 200px;
            border-right: 1px solid var(--vscode-border);
            height: calc(100vh - 42px);
            overflow-y: auto;
          }
          .main-content {
            flex: 1;
            height: calc(100vh - 42px);
            overflow-y: auto;
          }
          .sample-set-item {
            padding: 8px 12px;
            cursor: pointer;
            border-left: 3px solid transparent;
            transition: all 0.2s;
          }
          .sample-set-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .sample-set-item.active {
            background: var(--vscode-bg-secondary);
            border-left-color: var(--vscode-primary);
          }
          .sample-set-name {
            font-size: 13px;
            font-weight: 500;
          }
          .sample-set-count {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            margin-top: 2px;
          }
          .sample-item {
            padding: 10px 12px;
            border-bottom: 1px solid var(--vscode-border);
            cursor: pointer;
            transition: background 0.2s;
          }
          .sample-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .sample-item.active {
            background: rgba(0, 120, 212, 0.1);
          }
          .sample-item-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 4px;
          }
          .sample-name {
            font-weight: 500;
            font-size: 13px;
            flex: 1;
            margin-right: 8px;
          }
          .sample-input-preview {
            font-size: 12px;
            color: var(--vscode-text-secondary);
            line-height: 1.4;
            max-height: 32px;
            overflow: hidden;
          }
          .detail-panel {
            padding: 16px;
          }
          .detail-section {
            margin-bottom: 16px;
          }
          .detail-label {
            font-size: 12px;
            font-weight: 600;
            color: var(--vscode-text-secondary);
            margin-bottom: 6px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .detail-value {
            font-size: 13px;
            line-height: 1.5;
            padding: 8px;
            background: var(--vscode-bg-secondary);
            border-radius: 4px;
            white-space: pre-wrap;
            word-break: break-all;
          }
          .snippet-item {
            padding: 10px 12px;
            border-bottom: 1px solid var(--vscode-border);
            cursor: pointer;
            transition: background 0.2s;
          }
          .snippet-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .snippet-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 4px;
          }
          .snippet-name {
            font-weight: 500;
            font-size: 13px;
          }
          .snippet-shortcut {
            font-size: 11px;
            padding: 2px 6px;
            background: var(--vscode-bg-secondary);
            border-radius: 3px;
            color: var(--vscode-text-secondary);
          }
          .snippet-description {
            font-size: 12px;
            color: var(--vscode-text-secondary);
            line-height: 1.4;
          }
          .search-box {
            padding: 8px 12px;
            border-bottom: 1px solid var(--vscode-border);
          }
          .filter-bar {
            display: flex;
            align-items: center;
            padding: 8px 12px;
            gap: 8px;
            border-bottom: 1px solid var(--vscode-border);
          }
          .filter-bar label {
            font-size: 12px;
            display: flex;
            align-items: center;
            gap: 4px;
            cursor: pointer;
          }
          .two-pane {
            display: flex;
            height: 100%;
          }
          .pane-left {
            width: 50%;
            border-right: 1px solid var(--vscode-border);
            overflow-y: auto;
          }
          .pane-right {
            width: 50%;
            overflow-y: auto;
          }
          .empty-list {
            padding: 40px 20px;
            text-align: center;
            color: var(--vscode-text-secondary);
            font-size: 13px;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h3>样例管理</h3>
          <div class="toolbar">
            <button class="btn btn-icon" onclick="toggleFavorites()" title="仅显示收藏">
              <span id="favBtn">⭐</span>
            </button>
            <button class="btn btn-primary btn-icon" onclick="addSample()" title="新建样例">+</button>
          </div>
        </div>

        <div class="tab-bar">
          <div class="tab-item ${this.activeTab === 'samples' ? 'active' : ''}" onclick="switchTab('samples')">样例集</div>
          <div class="tab-item ${this.activeTab === 'snippets' ? 'active' : ''}" onclick="switchTab('snippets')">常用片段</div>
        </div>

        <div class="search-box">
          <input type="text" class="input" placeholder="搜索..." value="${this.searchQuery}" oninput="onSearchInput(event)" />
        </div>

        <div id="samplesPanel" style="${this.activeTab === 'samples' ? 'display:flex' : 'display:none'}" class="two-pane" style="height: calc(100vh - 120px);">
          <div class="sidebar scrollbar">
            <div class="filter-bar">
              <span style="font-size:12px;color:var(--vscode-text-secondary);">样例集</span>
              <button class="btn btn-secondary btn-icon" onclick="addSampleSet()" title="新建样例集">+</button>
            </div>
            <div id="sampleSetList">
              ${sampleSets.length === 0 ? `
                <div class="empty-list">暂无样例集</div>
              ` : sampleSets.map(set => `
                <div class="sample-set-item ${set.id === this.activeSampleSetId ? 'active' : ''}" onclick="selectSampleSet('${set.id}')">
                  <div class="sample-set-name">${this.escapeHtml(set.name)}</div>
                  <div class="sample-set-count">${set.sampleIds.length} 个样例</div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="main-content scrollbar" style="display:flex;flex-direction:column;">
            <div class="filter-bar">
              <span style="font-size:12px;color:var(--vscode-text-secondary);">样例列表</span>
              <button class="btn btn-primary btn-icon" onclick="addSample()" title="新建样例">+</button>
            </div>
            <div id="sampleList" style="flex:1;overflow-y:auto;">
              ${filteredSamples.length === 0 ? `
                <div class="empty-list">暂无样例</div>
              ` : filteredSamples.map(sample => `
                <div class="sample-item ${sample.id === this.activeSampleId ? 'active' : ''}" onclick="selectSample('${sample.id}')">
                  <div class="sample-item-header">
                    <span class="sample-name truncate">${this.escapeHtml(sample.name)}</span>
                    <span class="star ${sample.isFavorite ? 'active' : ''}" onclick="event.stopPropagation(); toggleSampleFavorite('${sample.id}')">★</span>
                  </div>
                  <div class="sample-input-preview">${this.escapeHtml(truncateText(sample.input, 100))}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div id="snippetsPanel" style="${this.activeTab === 'snippets' ? 'display:block' : 'display:none'};height: calc(100vh - 120px);overflow-y:auto;">
          <div class="filter-bar">
            <span style="font-size:12px;color:var(--vscode-text-secondary);">常用片段</span>
            <button class="btn btn-primary btn-icon" onclick="addSnippet()" title="新建片段">+</button>
          </div>
          <div id="snippetList">
            ${filteredSnippets.length === 0 ? `
              <div class="empty-list">暂无常用片段</div>
            ` : filteredSnippets.map(snippet => `
              <div class="snippet-item" onclick="selectSnippet('${snippet.id}')">
                <div class="snippet-header">
                  <span class="snippet-name">${this.escapeHtml(snippet.name)}</span>
                  <span class="star ${snippet.isFavorite ? 'active' : ''}" onclick="event.stopPropagation(); toggleSnippetFavorite('${snippet.id}')">★</span>
                </div>
                ${snippet.shortcut ? `<div class="snippet-shortcut" style="margin-bottom:4px;">${snippet.shortcut}</div>` : ''}
                <div class="snippet-description">${this.escapeHtml(truncateText(snippet.description, 80))}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div id="sampleDetailModal" class="modal-overlay" style="display:none;">
          <div class="modal" style="max-width:600px;">
            <div class="modal-header">
              <div class="modal-title" id="sampleDetailTitle">样例详情</div>
              <button class="btn btn-secondary btn-icon" onclick="closeSampleDetail()">✕</button>
            </div>
            <div id="sampleDetailContent"></div>
          </div>
        </div>

        <div id="snippetDetailModal" class="modal-overlay" style="display:none;">
          <div class="modal" style="max-width:600px;">
            <div class="modal-header">
              <div class="modal-title" id="snippetDetailTitle">片段详情</div>
              <button class="btn btn-secondary btn-icon" onclick="closeSnippetDetail()">✕</button>
            </div>
            <div id="snippetDetailContent"></div>
          </div>
        </div>

        <div id="sampleSetModal" class="modal-overlay" style="display:none;">
          <div class="modal">
            <div class="modal-header">
              <div class="modal-title" id="sampleSetModalTitle">新建样例集</div>
              <button class="btn btn-secondary btn-icon" onclick="closeSampleSetModal()">✕</button>
            </div>
            <div class="form-group mb-3">
              <label class="detail-label">名称</label>
              <input type="text" class="input" id="sampleSetName" placeholder="请输入样例集名称" />
            </div>
            <div class="form-group mb-3">
              <label class="detail-label">描述</label>
              <textarea class="textarea" id="sampleSetDescription" placeholder="请输入描述"></textarea>
            </div>
            <div class="modal-footer">
              <button class="btn btn-secondary" onclick="closeSampleSetModal()">取消</button>
              <button class="btn btn-primary" onclick="saveSampleSet()">保存</button>
            </div>
          </div>
        </div>

        ${this.getScript(this.getInitScript())}
        <script>
          function getState() {
            return {
              activeTab: '${this.activeTab}',
              activeSampleSetId: ${JSON.stringify(this.activeSampleSetId)},
              activeSampleId: ${JSON.stringify(this.activeSampleId)},
              searchQuery: '${this.searchQuery}',
              showFavoritesOnly: ${this.showFavoritesOnly}
            };
          }

          function switchTab(tab) {
            sendMessage('switchTab', { tab });
          }

          function selectSampleSet(id) {
            sendMessage('selectSampleSet', { id });
          }

          function selectSample(id) {
            sendMessage('selectSample', { id });
          }

          function addSample() {
            sendMessage('addSample', {});
          }

          function deleteSample(id) {
            if (confirm('确定要删除这个样例吗？')) {
              sendMessage('deleteSample', { id });
            }
          }

          function toggleSampleFavorite(id) {
            sendMessage('toggleSampleFavorite', { id });
          }

          function addSampleSet() {
            document.getElementById('sampleSetModalTitle').textContent = '新建样例集';
            document.getElementById('sampleSetName').value = '';
            document.getElementById('sampleSetDescription').value = '';
            document.getElementById('sampleSetModal').style.display = 'flex';
            document.getElementById('sampleSetName').focus();
          }

          function closeSampleSetModal() {
            document.getElementById('sampleSetModal').style.display = 'none';
          }

          function saveSampleSet() {
            const name = document.getElementById('sampleSetName').value.trim();
            const description = document.getElementById('sampleSetDescription').value.trim();
            if (!name) {
              alert('请输入样例集名称');
              return;
            }
            sendMessage('saveSampleSet', { name, description });
            closeSampleSetModal();
          }

          function selectSnippet(id) {
            sendMessage('selectSnippet', { id });
          }

          function addSnippet() {
            sendMessage('addSnippet', {});
          }

          function deleteSnippet(id) {
            if (confirm('确定要删除这个片段吗？')) {
              sendMessage('deleteSnippet', { id });
            }
          }

          function toggleSnippetFavorite(id) {
            sendMessage('toggleSnippetFavorite', { id });
          }

          function toggleFavorites() {
            sendMessage('toggleFavorites', {});
          }

          function onSearchInput(event) {
            const query = event.target.value;
            clearTimeout(window.searchTimer);
            window.searchTimer = setTimeout(() => {
              sendMessage('search', { query });
            }, 300);
          }

          function closeSampleDetail() {
            document.getElementById('sampleDetailModal').style.display = 'none';
          }

          function closeSnippetDetail() {
            document.getElementById('snippetDetailModal').style.display = 'none';
          }

          function saveSampleDetail() {
            const id = document.getElementById('sampleDetailId').value;
            const name = document.getElementById('sampleName').value.trim();
            const input = document.getElementById('sampleInput').value;
            const expectedOutput = document.getElementById('sampleExpectedOutput').value;
            const description = document.getElementById('sampleDescription').value;
            const category = document.getElementById('sampleCategory').value.trim();
            
            if (!name) {
              alert('请输入样例名称');
              return;
            }
            
            sendMessage('saveSample', { id, name, input, expectedOutput, description, category });
            closeSampleDetail();
          }

          function saveSnippetDetail() {
            const id = document.getElementById('snippetDetailId').value;
            const name = document.getElementById('snippetName').value.trim();
            const content = document.getElementById('snippetContent').value;
            const description = document.getElementById('snippetDescription').value;
            const category = document.getElementById('snippetCategory').value.trim();
            const shortcut = document.getElementById('snippetShortcut').value.trim();
            
            if (!name) {
              alert('请输入片段名称');
              return;
            }
            
            sendMessage('saveSnippet', { id, name, content, description, category, shortcut });
            closeSnippetDetail();
          }

          function insertSnippetToEditor(id) {
            sendMessage('insertSnippetToEditor', { id });
          }

          window.handleMessage = function(message) {
            switch (message.type) {
              case 'refresh':
                location.reload();
                break;
              case 'showSampleDetail':
                showSampleDetail(message.data.sample);
                break;
              case 'showSnippetDetail':
                showSnippetDetail(message.data.snippet);
                break;
            }
          };

          function showSampleDetail(sample) {
            const isNew = !sample.id;
            document.getElementById('sampleDetailTitle').textContent = isNew ? '新建样例' : '编辑样例';
            
            const content = \`
              <input type="hidden" id="sampleDetailId" value="\${sample.id || ''}" />
              <div class="detail-section">
                <div class="detail-label">名称</div>
                <input type="text" class="input" id="sampleName" placeholder="样例名称" value="\${escapeHtml(sample.name || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">分类</div>
                <input type="text" class="input" id="sampleCategory" placeholder="分类名称" value="\${escapeHtml(sample.category || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">输入</div>
                <textarea class="textarea" id="sampleInput" placeholder="输入内容" style="min-height:100px;">\${escapeHtml(sample.input || '')}</textarea>
              </div>
              <div class="detail-section">
                <div class="detail-label">期望输出</div>
                <textarea class="textarea" id="sampleExpectedOutput" placeholder="期望输出内容" style="min-height:100px;">\${escapeHtml(sample.expectedOutput || '')}</textarea>
              </div>
              <div class="detail-section">
                <div class="detail-label">描述</div>
                <textarea class="textarea" id="sampleDescription" placeholder="样例描述" style="min-height:60px;">\${escapeHtml(sample.description || '')}</textarea>
              </div>
              <div class="modal-footer">
                \${!isNew ? '<button class="btn btn-danger" onclick="deleteSample(\\'' + sample.id + '\\');closeSampleDetail();">删除</button>' : ''}
                <button class="btn btn-secondary" onclick="closeSampleDetail()">取消</button>
                <button class="btn btn-primary" onclick="saveSampleDetail()">保存</button>
              </div>
            \`;
            
            document.getElementById('sampleDetailContent').innerHTML = content;
            document.getElementById('sampleDetailModal').style.display = 'flex';
            document.getElementById('sampleName').focus();
          }

          function showSnippetDetail(snippet) {
            const isNew = !snippet.id;
            document.getElementById('snippetDetailTitle').textContent = isNew ? '新建片段' : '编辑片段';
            
            const content = \`
              <input type="hidden" id="snippetDetailId" value="\${snippet.id || ''}" />
              <div class="detail-section">
                <div class="detail-label">名称</div>
                <input type="text" class="input" id="snippetName" placeholder="片段名称" value="\${escapeHtml(snippet.name || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">分类</div>
                <input type="text" class="input" id="snippetCategory" placeholder="分类名称" value="\${escapeHtml(snippet.category || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">快捷键</div>
                <input type="text" class="input" id="snippetShortcut" placeholder="例如：/snippet" value="\${escapeHtml(snippet.shortcut || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">内容</div>
                <textarea class="textarea" id="snippetContent" placeholder="片段内容" style="min-height:120px;">\${escapeHtml(snippet.content || '')}</textarea>
              </div>
              <div class="detail-section">
                <div class="detail-label">描述</div>
                <textarea class="textarea" id="snippetDescription" placeholder="片段描述" style="min-height:60px;">\${escapeHtml(snippet.description || '')}</textarea>
              </div>
              <div class="modal-footer">
                \${!isNew ? '<button class="btn btn-secondary" onclick="insertSnippetToEditor(\\'' + snippet.id + '\\')">插入编辑器</button>' : ''}
                \${!isNew ? '<button class="btn btn-danger" onclick="deleteSnippet(\\'' + snippet.id + '\\');closeSnippetDetail();">删除</button>' : ''}
                <button class="btn btn-secondary" onclick="closeSnippetDetail()">取消</button>
                <button class="btn btn-primary" onclick="saveSnippetDetail()">保存</button>
              </div>
            \`;
            
            document.getElementById('snippetDetailContent').innerHTML = content;
            document.getElementById('snippetDetailModal').style.display = 'flex';
            document.getElementById('snippetName').focus();
          }

          function escapeHtml(text) {
            if (!text) return '';
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
          }
        </script>
      </body>
      </html>
    `;
  }

  private escapeHtml(text: string): string {
    if (!text) return '';
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private filterSamples(samples: Sample[]): Sample[] {
    let filtered = samples;

    if (this.activeSampleSetId) {
      const sampleSet = this.storage.getSampleSets().find(s => s.id === this.activeSampleSetId);
      if (sampleSet) {
        filtered = filtered.filter(s => sampleSet.sampleIds.includes(s.id));
      }
    }

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(s => 
        s.name.toLowerCase().includes(query) ||
        s.input.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query)
      );
    }

    if (this.showFavoritesOnly) {
      filtered = filtered.filter(s => s.isFavorite);
    }

    return filtered;
  }

  private filterSnippets(snippets: Snippet[]): Snippet[] {
    let filtered = snippets;

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(s => 
        s.name.toLowerCase().includes(query) ||
        s.content.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query)
      );
    }

    if (this.showFavoritesOnly) {
      filtered = filtered.filter(s => s.isFavorite);
    }

    return filtered;
  }

  private getInitScript(): string {
    return '';
  }

  protected async handleMessage(message: any): Promise<void> {
    switch (message.type) {
      case 'switchTab':
        this.activeTab = message.data.tab;
        this.refresh();
        break;

      case 'selectSampleSet':
        this.activeSampleSetId = message.data.id;
        this.activeSampleId = null;
        this.refresh();
        break;

      case 'selectSample':
        this.activeSampleId = message.data.id;
        const sample = this.storage.getSample(message.data.id);
        if (sample) {
          this.postMessage({ type: 'showSampleDetail', data: { sample } });
        }
        break;

      case 'addSample':
        const newSample: Partial<Sample> = {
          name: '',
          input: '',
          expectedOutput: '',
          description: '',
          category: '',
        };
        this.postMessage({ type: 'showSampleDetail', data: { sample: newSample } });
        break;

      case 'saveSample':
        await this.saveSample(message.data);
        break;

      case 'deleteSample':
        await this.deleteSampleById(message.data.id);
        break;

      case 'toggleSampleFavorite':
        await this.toggleSampleFavoriteById(message.data.id);
        break;

      case 'saveSampleSet':
        await this.saveSampleSet(message.data);
        break;

      case 'selectSnippet':
        const snippet = this.storage.getSnippet(message.data.id);
        if (snippet) {
          this.postMessage({ type: 'showSnippetDetail', data: { snippet } });
        }
        break;

      case 'addSnippet':
        const newSnippet: Partial<Snippet> = {
          name: '',
          content: '',
          description: '',
          category: '',
          shortcut: '',
        };
        this.postMessage({ type: 'showSnippetDetail', data: { snippet: newSnippet } });
        break;

      case 'saveSnippet':
        await this.saveSnippet(message.data);
        break;

      case 'deleteSnippet':
        await this.deleteSnippetById(message.data.id);
        break;

      case 'toggleSnippetFavorite':
        await this.toggleSnippetFavoriteById(message.data.id);
        break;

      case 'insertSnippetToEditor':
        this.insertSnippetToEditor(message.data.id);
        break;

      case 'toggleFavorites':
        this.showFavoritesOnly = !this.showFavoritesOnly;
        this.refresh();
        break;

      case 'search':
        this.searchQuery = message.data.query;
        this.refresh();
        break;
    }
  }

  private async saveSample(data: any): Promise<void> {
    const now = Date.now();
    
    if (data.id) {
      const existing = this.storage.getSample(data.id);
      if (existing) {
        const updated: Sample = {
          ...existing,
          name: data.name,
          input: data.input,
          expectedOutput: data.expectedOutput,
          description: data.description,
          category: data.category,
          updatedAt: now,
        };
        await this.storage.saveSample(updated);
      }
    } else {
      const newSample: Sample = {
        id: generateId('sample_'),
        name: data.name,
        input: data.input,
        expectedOutput: data.expectedOutput,
        description: data.description,
        category: data.category,
        createdAt: now,
        updatedAt: now,
        isFavorite: false,
        tags: [],
      };
      await this.storage.saveSample(newSample);

      if (this.activeSampleSetId) {
        const sampleSets = this.storage.getSampleSets();
        const setIndex = sampleSets.findIndex(s => s.id === this.activeSampleSetId);
        if (setIndex >= 0) {
          sampleSets[setIndex].sampleIds.push(newSample.id);
          sampleSets[setIndex].updatedAt = now;
          await this.storage.saveSampleSets(sampleSets);
        }
      }
      
      this.activeSampleId = newSample.id;
    }
    
    this.refresh();
  }

  private async deleteSampleById(id: string): Promise<void> {
    await this.storage.deleteSample(id);
    
    const sampleSets = this.storage.getSampleSets();
    let updated = false;
    for (const set of sampleSets) {
      const idx = set.sampleIds.indexOf(id);
      if (idx >= 0) {
        set.sampleIds.splice(idx, 1);
        updated = true;
      }
    }
    if (updated) {
      await this.storage.saveSampleSets(sampleSets);
    }

    if (this.activeSampleId === id) {
      this.activeSampleId = null;
    }
    
    this.refresh();
  }

  private async toggleSampleFavoriteById(id: string): Promise<void> {
    const sample = this.storage.getSample(id);
    if (sample) {
      sample.isFavorite = !sample.isFavorite;
      sample.updatedAt = Date.now();
      await this.storage.saveSample(sample);

      if (sample.isFavorite) {
        const fav: FavoriteItem = {
          id: generateId('fav_'),
          type: 'sample',
          targetId: id,
          name: sample.name,
          createdAt: Date.now(),
        };
        await this.storage.addFavorite(fav);
      } else {
        await this.storage.removeFavorite(id, 'sample');
      }
      
      this.refresh();
    }
  }

  private async saveSampleSet(data: any): Promise<void> {
    const now = Date.now();
    const sampleSets = this.storage.getSampleSets();
    const newSet: SampleSet = {
      id: generateId('set_'),
      name: data.name,
      description: data.description,
      sampleIds: [],
      createdAt: now,
      updatedAt: now,
    };
    sampleSets.unshift(newSet);
    await this.storage.saveSampleSets(sampleSets);
    this.activeSampleSetId = newSet.id;
    this.refresh();
  }

  private async saveSnippet(data: any): Promise<void> {
    const now = Date.now();
    
    if (data.id) {
      const existing = this.storage.getSnippet(data.id);
      if (existing) {
        const updated: Snippet = {
          ...existing,
          name: data.name,
          content: data.content,
          description: data.description,
          category: data.category,
          shortcut: data.shortcut,
          updatedAt: now,
        };
        await this.storage.saveSnippet(updated);
      }
    } else {
      const newSnippet: Snippet = {
        id: generateId('snippet_'),
        name: data.name,
        content: data.content,
        description: data.description,
        category: data.category,
        shortcut: data.shortcut,
        isFavorite: false,
        usageCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      await this.storage.saveSnippet(newSnippet);
    }
    
    this.refresh();
  }

  private async deleteSnippetById(id: string): Promise<void> {
    await this.storage.deleteSnippet(id);
    this.refresh();
  }

  private async toggleSnippetFavoriteById(id: string): Promise<void> {
    const snippet = this.storage.getSnippet(id);
    if (snippet) {
      snippet.isFavorite = !snippet.isFavorite;
      snippet.updatedAt = Date.now();
      await this.storage.saveSnippet(snippet);

      if (snippet.isFavorite) {
        const fav: FavoriteItem = {
          id: generateId('fav_'),
          type: 'snippet',
          targetId: id,
          name: snippet.name,
          createdAt: Date.now(),
        };
        await this.storage.addFavorite(fav);
      } else {
        await this.storage.removeFavorite(id, 'snippet');
      }
      
      this.refresh();
    }
  }

  private insertSnippetToEditor(id: string): void {
    const snippet = this.storage.getSnippet(id);
    if (!snippet) return;

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('没有打开的编辑器');
      return;
    }

    editor.edit((editBuilder) => {
      editBuilder.insert(editor.selection.active, snippet.content);
    });

    snippet.usageCount++;
    snippet.updatedAt = Date.now();
    this.storage.saveSnippet(snippet);

    vscode.window.showInformationMessage(`已插入片段: ${snippet.name}`);
  }

  private refresh(): void {
    if (this.view?.visible) {
      this.view.webview.html = this.getHtml();
    }
  }

  protected onVisibilityChange?(visible: boolean): void {
    if (visible) {
      this.refresh();
    }
  }
}
