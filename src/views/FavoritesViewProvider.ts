import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { FavoriteItem, SearchHistoryItem } from '../types';
import { formatRelativeTime, truncateText } from '../utils/helpers';

export class FavoritesViewProvider extends BaseViewProvider {
  private activeTab: 'favorites' | 'history' = 'favorites';
  private searchQuery: string = '';
  private filterType: string = 'all';

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.favoritesView');
  }

  protected getHtml(): string {
    return `
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        ${this.getStyles()}
        <style>
          .favorites-container {
            display: flex;
            flex-direction: column;
            height: 100vh;
          }
          .search-box {
            padding: 8px 12px;
            border-bottom: 1px solid var(--vscode-border);
          }
          .type-filters {
            display: flex;
            gap: 4px;
            padding: 8px 12px;
            flex-wrap: wrap;
            border-bottom: 1px solid var(--vscode-border);
          }
          .filter-chip {
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 11px;
            cursor: pointer;
            border: 1px solid var(--vscode-border);
            background: transparent;
            color: var(--vscode-text-secondary);
            transition: all 0.2s;
          }
          .filter-chip:hover {
            color: var(--vscode-foreground);
          }
          .filter-chip.active {
            background: var(--vscode-primary);
            border-color: var(--vscode-primary);
            color: white;
          }
          .favorite-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 12px;
            border-bottom: 1px solid var(--vscode-border);
            cursor: pointer;
            transition: background 0.2s;
          }
          .favorite-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .favorite-icon {
            width: 32px;
            height: 32px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 6px;
            font-size: 16px;
            background: var(--vscode-bg-secondary);
            flex-shrink: 0;
          }
          .favorite-icon.prompt { background: rgba(55, 148, 255, 0.15); color: var(--vscode-info); }
          .favorite-icon.sample { background: rgba(78, 201, 176, 0.15); color: var(--vscode-success); }
          .favorite-icon.snippet { background: rgba(241, 224, 90, 0.15); color: var(--vscode-warning); }
          .favorite-icon.chat { background: rgba(180, 120, 255, 0.15); color: #b478ff; }
          .favorite-info {
            flex: 1;
            min-width: 0;
          }
          .favorite-name {
            font-weight: 500;
            font-size: 13px;
            margin-bottom: 2px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .favorite-meta {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            display: flex;
            gap: 8px;
            align-items: center;
          }
          .favorite-type {
            text-transform: uppercase;
            font-size: 10px;
            padding: 1px 6px;
            border-radius: 3px;
            background: var(--vscode-bg-secondary);
          }
          .favorite-actions {
            display: flex;
            gap: 4px;
            opacity: 0;
            transition: opacity 0.2s;
          }
          .favorite-item:hover .favorite-actions {
            opacity: 1;
          }
          .history-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 12px;
            border-bottom: 1px solid var(--vscode-border);
            cursor: pointer;
            transition: background 0.2s;
          }
          .history-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .history-icon {
            font-size: 14px;
            color: var(--vscode-text-secondary);
            width: 20px;
            text-align: center;
          }
          .history-content {
            flex: 1;
            min-width: 0;
          }
          .history-query {
            font-size: 12px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .history-time {
            font-size: 11px;
            color: var(--vscode-text-secondary);
          }
          .section-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
            font-size: 11px;
            color: var(--vscode-text-secondary);
            text-transform: uppercase;
            font-weight: 600;
            letter-spacing: 0.5px;
            background: var(--vscode-bg-secondary);
          }
          .clear-btn {
            font-size: 11px;
            color: var(--vscode-error);
            cursor: pointer;
          }
          .list-container {
            flex: 1;
            overflow-y: auto;
          }
          .no-favorites {
            text-align: center;
            padding: 40px 20px;
            color: var(--vscode-text-secondary);
          }
          .no-favorites-icon {
            font-size: 48px;
            margin-bottom: 12px;
            opacity: 0.3;
          }
        </style>
      </head>
      <body>
        <div class="favorites-container">
          <div class="tab-bar">
            <div class="tab-item active" data-tab="favorites" onclick="switchTab('favorites')">
              ⭐ 收藏
            </div>
            <div class="tab-item" data-tab="history" onclick="switchTab('history')">
              📜 搜索历史
            </div>
          </div>

          <div id="favorites-panel">
            <div class="search-box">
              <input type="text" class="input" id="search-input" 
                placeholder="搜索收藏..." 
                oninput="handleSearch(this.value)">
            </div>
            <div class="type-filters" id="type-filters">
              <span class="filter-chip active" data-type="all" onclick="filterByType('all')">全部</span>
              <span class="filter-chip" data-type="prompt" onclick="filterByType('prompt')">提示词</span>
              <span class="filter-chip" data-type="sample" onclick="filterByType('sample')">样例</span>
              <span class="filter-chip" data-type="snippet" onclick="filterByType('snippet')">片段</span>
              <span class="filter-chip" data-type="chat" onclick="filterByType('chat')">会话</span>
            </div>
            <div class="list-container scrollbar" id="favorites-list">
            </div>
          </div>

          <div id="history-panel" style="display: none;">
            <div class="section-header">
              <span>搜索历史</span>
              <span class="clear-btn" onclick="clearHistory()">清空历史</span>
            </div>
            <div class="list-container scrollbar" id="history-list">
            </div>
          </div>
        </div>

        ${this.getScript('initFavoritesView()')}
        <script>
          let currentTab = 'favorites';
          let searchQuery = '';
          let filterType = 'all';

          function switchTab(tab) {
            currentTab = tab;
            document.querySelectorAll('.tab-item').forEach(item => {
              item.classList.toggle('active', item.dataset.tab === tab);
            });
            document.getElementById('favorites-panel').style.display = 
              tab === 'favorites' ? 'block' : 'none';
            document.getElementById('history-panel').style.display = 
              tab === 'history' ? 'block' : 'none';
            if (tab === 'history') {
              loadHistory();
            }
          }

          function filterByType(type) {
            filterType = type;
            document.querySelectorAll('.filter-chip').forEach(chip => {
              chip.classList.toggle('active', chip.dataset.type === type);
            });
            sendMessage('getFavorites', { searchQuery, filterType });
          }

          function handleSearch(query) {
            searchQuery = query;
            sendMessage('getFavorites', { searchQuery, filterType });
          }

          function loadFavorites(favorites) {
            const list = document.getElementById('favorites-list');
            if (!favorites || favorites.length === 0) {
              list.innerHTML = \`
                <div class="no-favorites">
                  <div class="no-favorites-icon">⭐</div>
                  <div>暂无收藏</div>
                  <div style="font-size: 11px; margin-top: 4px;">收藏常用的提示词、样例和片段</div>
                </div>
              \`;
              return;
            }

            const typeIcons = {
              prompt: { icon: '📝', label: '提示词' },
              sample: { icon: '📋', label: '样例' },
              snippet: { icon: '✂️', label: '片段' },
              chat: { icon: '💬', label: '会话' }
            };

            list.innerHTML = favorites.map(item => {
              const typeInfo = typeIcons[item.type] || { icon: '📄', label: item.type };
              return \`
                <div class="favorite-item" onclick="openFavorite('\${item.id}', '\${item.type}', '\${item.targetId}')">
                  <div class="favorite-icon \${item.type}">\${typeInfo.icon}</div>
                  <div class="favorite-info">
                    <div class="favorite-name">\${escapeHtml(item.name)}</div>
                    <div class="favorite-meta">
                      <span class="favorite-type">\${typeInfo.label}</span>
                      <span>\${item.note ? escapeHtml(item.note) : ''}</span>
                    </div>
                  </div>
                  <div class="favorite-actions">
                    <button class="btn btn-icon btn-secondary" onclick="event.stopPropagation(); removeFavorite('\${item.id}', '\${item.type}', '\${item.targetId}')" title="取消收藏">
                      ✖
                    </button>
                  </div>
                </div>
              \`;
            }).join('');
          }

          function loadHistory() {
            sendMessage('getSearchHistory');
          }

          function renderHistory(history) {
            const list = document.getElementById('history-list');
            if (!history || history.length === 0) {
              list.innerHTML = \`
                <div class="no-favorites">
                  <div class="no-favorites-icon">📜</div>
                  <div>暂无搜索历史</div>
                </div>
              \`;
              return;
            }

            const typeIcons = {
              chat: '💬',
              prompt: '📝',
              sample: '📋',
              snippet: '✂️'
            };

            list.innerHTML = history.map(item => \`
              <div class="history-item" onclick="reSearch('\${escapeHtml(item.query)}', '\${item.type}')">
                <div class="history-icon">\${typeIcons[item.type] || '🔍'}</div>
                <div class="history-content">
                  <div class="history-query">\${escapeHtml(item.query)}</div>
                  <div class="history-time">\${formatRelativeTime(item.timestamp)}</div>
                </div>
              </div>
            \`).join('');
          }

          function openFavorite(id, type, targetId) {
            sendMessage('openFavorite', { id, type, targetId });
          }

          function removeFavorite(id, type, targetId) {
            sendMessage('removeFavorite', { id, type, targetId });
          }

          function clearHistory() {
            if (confirm('确定要清空搜索历史吗？')) {
              sendMessage('clearSearchHistory');
            }
          }

          function reSearch(query, type) {
            sendMessage('reSearch', { query, type });
          }

          function escapeHtml(text) {
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
          }

          function formatRelativeTime(timestamp) {
            const now = Date.now();
            const diff = now - timestamp;
            const minutes = Math.floor(diff / 60000);
            const hours = Math.floor(minutes / 60);
            const days = Math.floor(hours / 24);
            
            if (minutes < 1) return '刚刚';
            if (minutes < 60) return minutes + ' 分钟前';
            if (hours < 24) return hours + ' 小时前';
            return days + ' 天前';
          }

          function initFavoritesView() {
            sendMessage('getFavorites', { searchQuery: '', filterType: 'all' });
          }

          window.handleMessage = function(message) {
            switch (message.type) {
              case 'favoritesList':
                loadFavorites(message.data.favorites);
                break;
              case 'searchHistoryList':
                renderHistory(message.data.history);
                break;
              case 'favoriteRemoved':
                sendMessage('getFavorites', { searchQuery, filterType });
                break;
              case 'historyCleared':
                renderHistory([]);
                break;
            }
          };
        </script>
      </body>
      </html>
    `;
  }

  protected handleMessage(message: any): void {
    switch (message.type) {
      case 'getFavorites':
        this.getFavorites(message.data);
        break;
      case 'getSearchHistory':
        this.getSearchHistory();
        break;
      case 'removeFavorite':
        this.removeFavorite(message.data);
        break;
      case 'clearSearchHistory':
        this.clearSearchHistory();
        break;
      case 'openFavorite':
        this.openFavorite(message.data);
        break;
      case 'reSearch':
        this.reSearch(message.data);
        break;
    }
  }

  private getFavorites(data: { searchQuery: string; filterType: string }): void {
    let favorites = this.storage.getFavorites();

    if (data.filterType !== 'all') {
      favorites = favorites.filter(f => f.type === data.filterType);
    }

    if (data.searchQuery) {
      const query = data.searchQuery.toLowerCase();
      favorites = favorites.filter(f =>
        f.name.toLowerCase().includes(query) ||
        (f.note && f.note.toLowerCase().includes(query))
      );
    }

    this.postMessage({
      type: 'favoritesList',
      data: { favorites },
    });
  }

  private getSearchHistory(): void {
    const history = this.storage.getSearchHistory();
    this.postMessage({
      type: 'searchHistoryList',
      data: { history },
    });
  }

  private removeFavorite(data: { id: string; type: string; targetId: string }): void {
    this.storage.removeFavorite(data.targetId, data.type);
    this.postMessage({ type: 'favoriteRemoved' });

    const prompts = this.storage.getPrompts();
    const prompt = prompts.find(p => p.id === data.targetId);
    if (prompt) {
      prompt.isFavorite = false;
      this.storage.savePrompt(prompt);
    }

    const samples = this.storage.getSamples();
    const sample = samples.find(s => s.id === data.targetId);
    if (sample) {
      sample.isFavorite = false;
      this.storage.saveSample(sample);
    }

    const snippets = this.storage.getSnippets();
    const snippet = snippets.find(s => s.id === data.targetId);
    if (snippet) {
      snippet.isFavorite = false;
      this.storage.saveSnippet(snippet);
    }
  }

  private clearSearchHistory(): void {
    this.storage.clearSearchHistory();
    this.postMessage({ type: 'historyCleared' });
  }

  private openFavorite(data: { id: string; type: string; targetId: string }): void {
    switch (data.type) {
      case 'prompt':
        vscode.commands.executeCommand('ai-prompt-studio.focusPromptView');
        break;
      case 'sample':
        vscode.commands.executeCommand('ai-prompt-studio.focusSamplesView');
        break;
      case 'snippet':
        vscode.commands.executeCommand('ai-prompt-studio.focusSamplesView');
        break;
      case 'chat':
        vscode.commands.executeCommand('ai-prompt-studio.focusChatView');
        break;
    }
  }

  private reSearch(data: { query: string; type: string }): void {
    this.storage.addSearchHistory({
      id: this.storage.generateId(),
      query: data.query,
      timestamp: Date.now(),
      type: data.type as any,
    });

    switch (data.type) {
      case 'prompt':
        vscode.commands.executeCommand('ai-prompt-studio.focusPromptView');
        break;
      case 'sample':
        vscode.commands.executeCommand('ai-prompt-studio.focusSamplesView');
        break;
      default:
        vscode.commands.executeCommand('ai-prompt-studio.focusChatView');
        break;
    }
  }

  refresh(): void {
    if (this.view?.visible) {
      this.getFavorites({ searchQuery: this.searchQuery, filterType: this.filterType });
    }
  }
}
