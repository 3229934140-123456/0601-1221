import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { Prompt, PromptVersion, ShareTemplate, FavoriteItem } from '../types';
import { generateId, extractVariableNames, formatDate, truncateText, escapeHtml } from '../utils/helpers';

export class PromptViewProvider extends BaseViewProvider {
  private activePromptId: string | null = null;
  private searchQuery: string = '';
  private activeCategory: string = 'all';
  private showVersionsPanel: boolean = false;
  private selectedVersionId: string | null = null;

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.promptView');
    this.activePromptId = this.storage.getActivePromptId() || null;
  }

  protected getHtml(): string {
    const styles = this.getStyles();
    const script = this.getScript('initPromptView();');
    
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>提示词管理</title>
  ${styles}
  <style>
    .prompt-container {
      display: flex;
      height: 100vh;
      overflow: hidden;
    }

    .prompt-sidebar {
      width: 280px;
      display: flex;
      flex-direction: column;
      border-right: 1px solid var(--vscode-border);
      background: var(--vscode-sideBar-background);
    }

    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-bottom: 1px solid var(--vscode-border);
    }

    .sidebar-header h3 {
      font-size: 13px;
      font-weight: 600;
    }

    .search-box {
      padding: 8px 12px;
      border-bottom: 1px solid var(--vscode-border);
    }

    .search-input {
      width: 100%;
      padding: 6px 10px;
      border: 1px solid var(--vscode-border);
      border-radius: 4px;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      font-size: 12px;
    }

    .search-input:focus {
      outline: none;
      border-color: var(--vscode-primary);
    }

    .category-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 8px 12px;
      border-bottom: 1px solid var(--vscode-border);
    }

    .category-tab {
      padding: 3px 8px;
      font-size: 11px;
      border-radius: 10px;
      cursor: pointer;
      background: var(--vscode-bg-secondary);
      color: var(--vscode-text-secondary);
      transition: all 0.2s;
    }

    .category-tab:hover {
      color: var(--vscode-foreground);
    }

    .category-tab.active {
      background: var(--vscode-primary);
      color: white;
    }

    .prompt-list {
      flex: 1;
      overflow-y: auto;
    }

    .prompt-item {
      padding: 10px 12px;
      cursor: pointer;
      border-bottom: 1px solid var(--vscode-border);
      transition: background 0.2s;
    }

    .prompt-item:hover {
      background: var(--vscode-bg-secondary);
    }

    .prompt-item.active {
      background: rgba(0, 120, 212, 0.1);
      border-left: 2px solid var(--vscode-primary);
    }

    .prompt-item-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4px;
    }

    .prompt-item-name {
      font-size: 12px;
      font-weight: 500;
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .prompt-item-favorite {
      font-size: 12px;
      color: var(--vscode-warning);
      margin-left: 4px;
    }

    .prompt-item-desc {
      font-size: 11px;
      color: var(--vscode-text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .prompt-item-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 4px;
      font-size: 10px;
      color: var(--vscode-text-secondary);
    }

    .prompt-item-category {
      padding: 1px 6px;
      border-radius: 8px;
      background: var(--vscode-bg-secondary);
    }

    .prompt-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .editor-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 16px;
      border-bottom: 1px solid var(--vscode-border);
    }

    .editor-title {
      font-size: 14px;
      font-weight: 600;
    }

    .editor-toolbar {
      display: flex;
      gap: 6px;
    }

    .editor-content {
      flex: 1;
      padding: 12px 16px;
      overflow-y: auto;
    }

    .form-group {
      margin-bottom: 14px;
    }

    .form-label {
      display: block;
      font-size: 12px;
      font-weight: 500;
      margin-bottom: 6px;
    }

    .form-input, .form-select, .form-textarea {
      width: 100%;
      padding: 6px 10px;
      border: 1px solid var(--vscode-border);
      border-radius: 4px;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      font-size: 13px;
      font-family: inherit;
    }

    .form-textarea {
      min-height: 200px;
      resize: vertical;
      font-family: 'Consolas', 'Monaco', monospace;
    }

    .form-input:focus, .form-select:focus, .form-textarea:focus {
      outline: none;
      border-color: var(--vscode-primary);
    }

    .variables-section {
      margin-top: 16px;
    }

    .variables-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 8px;
    }

    .variables-title {
      font-size: 12px;
      font-weight: 500;
    }

    .variable-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .variable-tag {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      background: var(--vscode-bg-secondary);
      border-radius: 4px;
      font-size: 11px;
    }

    .variable-tag-name {
      color: var(--vscode-primary);
      font-family: monospace;
    }

    .versions-panel {
      position: fixed;
      top: 0;
      right: 0;
      width: 300px;
      height: 100%;
      background: var(--vscode-sideBar-background);
      border-left: 1px solid var(--vscode-border);
      transform: translateX(100%);
      transition: transform 0.3s ease;
      z-index: 50;
      display: flex;
      flex-direction: column;
    }

    .versions-panel.open {
      transform: translateX(0);
    }

    .versions-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-bottom: 1px solid var(--vscode-border);
    }

    .versions-header h4 {
      font-size: 13px;
      font-weight: 600;
    }

    .versions-list {
      flex: 1;
      overflow-y: auto;
    }

    .version-item {
      padding: 10px 12px;
      border-bottom: 1px solid var(--vscode-border);
      cursor: pointer;
      transition: background 0.2s;
    }

    .version-item:hover {
      background: var(--vscode-bg-secondary);
    }

    .version-item.current {
      background: rgba(0, 120, 212, 0.1);
      border-left: 2px solid var(--vscode-primary);
    }

    .version-item-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4px;
    }

    .version-number {
      font-size: 12px;
      font-weight: 500;
    }

    .version-badge {
      padding: 1px 6px;
      font-size: 10px;
      border-radius: 8px;
      background: var(--vscode-success);
      color: white;
    }

    .version-desc {
      font-size: 11px;
      color: var(--vscode-text-secondary);
      margin-bottom: 4px;
    }

    .version-date {
      font-size: 10px;
      color: var(--vscode-text-secondary);
    }

    .version-actions {
      display: flex;
      gap: 6px;
      margin-top: 6px;
    }

    .version-action-btn {
      flex: 1;
      padding: 4px 8px;
      font-size: 11px;
      border: 1px solid var(--vscode-border);
      border-radius: 3px;
      background: transparent;
      color: var(--vscode-foreground);
      cursor: pointer;
      transition: all 0.2s;
    }

    .version-action-btn:hover {
      background: var(--vscode-bg-secondary);
    }

    .version-action-btn.primary {
      background: var(--vscode-primary);
      border-color: var(--vscode-primary);
      color: white;
    }

    .overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.3);
      z-index: 40;
      display: none;
    }

    .overlay.show {
      display: block;
    }

    .empty-prompt {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: var(--vscode-text-secondary);
      text-align: center;
      padding: 20px;
    }

    .empty-prompt-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }

    .empty-prompt-text {
      font-size: 13px;
      margin-bottom: 16px;
    }

    .share-modal {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: var(--vscode-sideBar-background);
      border: 1px solid var(--vscode-border);
      border-radius: 8px;
      padding: 20px;
      width: 90%;
      max-width: 400px;
      z-index: 100;
      display: none;
    }

    .share-modal.show {
      display: block;
    }

    .share-modal h3 {
      font-size: 15px;
      margin-bottom: 16px;
    }

    .share-code {
      background: var(--vscode-bg-secondary);
      padding: 10px;
      border-radius: 6px;
      font-family: monospace;
      font-size: 12px;
      word-break: break-all;
      margin-bottom: 12px;
    }

    .share-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      padding: 8px 16px;
      background: var(--vscode-foreground);
      color: var(--vscode-background);
      border-radius: 4px;
      font-size: 12px;
      z-index: 200;
      opacity: 0;
      transition: opacity 0.3s;
      pointer-events: none;
    }

    .toast.show {
      opacity: 1;
    }
  </style>
</head>
<body>
  <div class="prompt-container">
    <div class="prompt-sidebar">
      <div class="sidebar-header">
        <h3>提示词列表</h3>
        <button class="btn btn-primary btn-icon" id="newPromptBtn" title="新建提示词">+</button>
      </div>
      <div class="search-box">
        <input type="text" class="search-input" id="searchInput" placeholder="搜索提示词...">
      </div>
      <div class="category-tabs" id="categoryTabs">
      </div>
      <div class="prompt-list scrollbar" id="promptList">
      </div>
    </div>
    <div class="prompt-main">
      <div class="editor-header">
        <div class="editor-title" id="editorTitle">选择提示词</div>
        <div class="editor-toolbar">
          <button class="btn btn-secondary btn-icon" id="favoriteBtn" title="收藏">☆</button>
          <button class="btn btn-secondary" id="versionsBtn" title="版本历史">📜</button>
          <button class="btn btn-secondary" id="shareBtn" title="分享">🔗</button>
          <button class="btn btn-danger" id="deleteBtn" title="删除">🗑️</button>
        </div>
      </div>
      <div class="editor-content scrollbar" id="editorContent">
        <div class="empty-prompt">
          <div class="empty-prompt-icon">📝</div>
          <div class="empty-prompt-text">选择一个提示词或创建新的提示词</div>
          <button class="btn btn-primary" id="emptyNewPromptBtn">新建提示词</button>
        </div>
      </div>
    </div>
  </div>

  <div class="overlay" id="overlay"></div>
  <div class="versions-panel" id="versionsPanel">
    <div class="versions-header">
      <h4>版本历史</h4>
      <button class="btn btn-secondary btn-icon" id="closeVersionsBtn">×</button>
    </div>
    <div class="versions-list scrollbar" id="versionsList">
    </div>
  </div>

  <div class="share-modal" id="shareModal">
    <h3>分享提示词</h3>
    <div class="form-group">
      <label class="form-label">分享名称</label>
      <input type="text" class="form-input" id="shareNameInput" placeholder="输入分享名称">
    </div>
    <div class="share-code" id="shareCode" style="display: none;"></div>
    <div class="share-actions">
      <button class="btn btn-secondary" id="cancelShareBtn">取消</button>
      <button class="btn btn-primary" id="confirmShareBtn">生成分享码</button>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  ${script}

  <script>
    var state = {
      prompts: [],
      activePromptId: null,
      searchQuery: '',
      activeCategory: 'all',
      showVersions: false,
      editingPrompt: null
    };

    function initPromptView() {
      bindEvents();
      sendMessage('getPrompts');
    }

    function bindEvents() {
      var searchInput = document.getElementById('searchInput');
      var newPromptBtn = document.getElementById('newPromptBtn');
      var emptyNewPromptBtn = document.getElementById('emptyNewPromptBtn');
      var favoriteBtn = document.getElementById('favoriteBtn');
      var versionsBtn = document.getElementById('versionsBtn');
      var shareBtn = document.getElementById('shareBtn');
      var deleteBtn = document.getElementById('deleteBtn');
      var closeVersionsBtn = document.getElementById('closeVersionsBtn');
      var overlay = document.getElementById('overlay');
      var cancelShareBtn = document.getElementById('cancelShareBtn');
      var confirmShareBtn = document.getElementById('confirmShareBtn');

      searchInput.addEventListener('input', function(e) {
        state.searchQuery = e.target.value;
        renderPromptList();
      });

      newPromptBtn.addEventListener('click', function() {
        sendMessage('newPrompt');
      });

      emptyNewPromptBtn.addEventListener('click', function() {
        sendMessage('newPrompt');
      });

      favoriteBtn.addEventListener('click', function() {
        if (state.activePromptId) {
          sendMessage('toggleFavorite', { promptId: state.activePromptId });
        }
      });

      versionsBtn.addEventListener('click', function() {
        if (state.activePromptId) {
          toggleVersionsPanel(true);
          sendMessage('getVersions');
        }
      });

      closeVersionsBtn.addEventListener('click', function() {
        toggleVersionsPanel(false);
      });

      overlay.addEventListener('click', function() {
        toggleVersionsPanel(false);
        hideShareModal();
      });

      shareBtn.addEventListener('click', function() {
        if (state.activePromptId) {
          showShareModal();
        }
      });

      cancelShareBtn.addEventListener('click', function() {
        hideShareModal();
      });

      confirmShareBtn.addEventListener('click', function() {
        var name = document.getElementById('shareNameInput').value;
        if (name && state.activePromptId) {
          sendMessage('sharePrompt', { name: name });
        }
      });

      deleteBtn.addEventListener('click', function() {
        if (state.activePromptId && confirm('确定要删除这个提示词吗？')) {
          sendMessage('deletePrompt', { promptId: state.activePromptId });
        }
      });
    }

    function renderPromptList() {
      var promptList = document.getElementById('promptList');
      var prompts = state.prompts.slice();

      if (state.searchQuery) {
        var query = state.searchQuery.toLowerCase();
        prompts = prompts.filter(function(p) {
          return p.name.toLowerCase().indexOf(query) !== -1 ||
                 p.description.toLowerCase().indexOf(query) !== -1;
        });
      }

      if (state.activeCategory !== 'all') {
        prompts = prompts.filter(function(p) {
          return p.category === state.activeCategory;
        });
      }

      if (prompts.length === 0) {
        promptList.innerHTML = '<div class="empty-state" style="padding: 30px 20px;"><div class="empty-state-text" style="font-size: 12px;">暂无提示词</div></div>';
        return;
      }

      var html = '';
      for (var i = 0; i < prompts.length; i++) {
        var prompt = prompts[i];
        html += '<div class="prompt-item ' + (prompt.id === state.activePromptId ? 'active' : '') + '" data-id="' + prompt.id + '">';
        html += '<div class="prompt-item-header">';
        html += '<span class="prompt-item-name">' + escapeHtml(prompt.name) + '</span>';
        if (prompt.isFavorite) {
          html += '<span class="prompt-item-favorite">⭐</span>';
        }
        html += '</div>';
        html += '<div class="prompt-item-desc">' + escapeHtml(prompt.description || '无描述') + '</div>';
        html += '<div class="prompt-item-meta">';
        html += '<span class="prompt-item-category">' + escapeHtml(prompt.category) + '</span>';
        html += '<span>v' + prompt.currentVersion + '</span>';
        html += '</div>';
        html += '</div>';
      }
      promptList.innerHTML = html;

      var items = promptList.querySelectorAll('.prompt-item');
      for (var j = 0; j < items.length; j++) {
        (function(item) {
          item.addEventListener('click', function() {
            var id = item.getAttribute('data-id');
            sendMessage('selectPrompt', { promptId: id });
          });
        })(items[j]);
      }
    }

    function renderCategories() {
      var categories = ['all'];
      var categorySet = {};
      for (var i = 0; i < state.prompts.length; i++) {
        var cat = state.prompts[i].category;
        if (!categorySet[cat]) {
          categorySet[cat] = true;
          categories.push(cat);
        }
      }

      var categoryTabs = document.getElementById('categoryTabs');
      var html = '';
      for (var j = 0; j < categories.length; j++) {
        var cat = categories[j];
        var label = cat === 'all' ? '全部' : escapeHtml(cat);
        html += '<span class="category-tab ' + (cat === state.activeCategory ? 'active' : '') + '" data-category="' + cat + '">';
        html += label;
        html += '</span>';
      }
      categoryTabs.innerHTML = html;

      var tabs = categoryTabs.querySelectorAll('.category-tab');
      for (var k = 0; k < tabs.length; k++) {
        (function(tab) {
          tab.addEventListener('click', function() {
            state.activeCategory = tab.getAttribute('data-category');
            renderCategories();
            renderPromptList();
          });
        })(tabs[k]);
      }
    }

    function renderEditor(prompt) {
      state.editingPrompt = prompt;
      var editorContent = document.getElementById('editorContent');
      var editorTitle = document.getElementById('editorTitle');
      var favoriteBtn = document.getElementById('favoriteBtn');

      if (!prompt) {
        editorContent.innerHTML = 
          '<div class="empty-prompt">' +
            '<div class="empty-prompt-icon">📝</div>' +
            '<div class="empty-prompt-text">选择一个提示词或创建新的提示词</div>' +
            '<button class="btn btn-primary" id="emptyNewPromptBtn">新建提示词</button>' +
          '</div>';
        editorTitle.textContent = '选择提示词';
        favoriteBtn.textContent = '☆';

        document.getElementById('emptyNewPromptBtn').addEventListener('click', function() {
          sendMessage('newPrompt');
        });
        return;
      }

      editorTitle.textContent = prompt.name;
      favoriteBtn.textContent = prompt.isFavorite ? '⭐' : '☆';
      favoriteBtn.title = prompt.isFavorite ? '取消收藏' : '收藏';

      var currentVersion = null;
      for (var i = 0; i < prompt.versions.length; i++) {
        if (prompt.versions[i].version === prompt.currentVersion) {
          currentVersion = prompt.versions[i];
          break;
        }
      }
      var content = currentVersion ? currentVersion.content : '';

      var html = '';
      html += '<div class="form-group">';
      html += '<label class="form-label">名称</label>';
      html += '<input type="text" class="form-input" id="promptName" value="' + escapeHtml(prompt.name) + '">';
      html += '</div>';
      html += '<div class="form-group">';
      html += '<label class="form-label">描述</label>';
      html += '<input type="text" class="form-input" id="promptDesc" value="' + escapeHtml(prompt.description) + '">';
      html += '</div>';
      html += '<div class="form-group">';
      html += '<label class="form-label">分类</label>';
      html += '<input type="text" class="form-input" id="promptCategory" value="' + escapeHtml(prompt.category) + '">';
      html += '</div>';
      html += '<div class="form-group">';
      html += '<label class="form-label">提示词内容</label>';
      html += '<textarea class="form-textarea" id="promptContent" rows="10">' + escapeHtml(content) + '</textarea>';
      html += '</div>';
      html += '<div class="form-group">';
      html += '<label class="form-label">版本说明</label>';
      html += '<input type="text" class="form-input" id="versionDesc" placeholder="描述此版本的更改">';
      html += '</div>';
      html += '<div style="display: flex; gap: 8px; margin-bottom: 16px;">';
      html += '<button class="btn btn-primary" id="saveBtn" style="flex: 1;">保存新版本</button>';
      html += '<button class="btn btn-secondary" id="extractVarsBtn">提取变量</button>';
      html += '</div>';
      html += '<div class="variables-section">';
      html += '<div class="variables-header">';
      html += '<span class="variables-title">变量列表</span>';
      html += '<span style="font-size: 11px; color: var(--vscode-text-secondary);">' + prompt.variables.length + ' 个变量</span>';
      html += '</div>';
      html += '<div class="variable-list" id="variableList">';
      
      if (prompt.variables.length === 0) {
        html += '<span style="font-size: 11px; color: var(--vscode-text-secondary);">暂无变量，点击"提取变量"自动识别</span>';
      } else {
        for (var j = 0; j < prompt.variables.length; j++) {
          html += '<span class="variable-tag">';
          html += '<span class="variable-tag-name">{{' + prompt.variables[j] + '}}</span>';
          html += '</span>';
        }
      }
      
      html += '</div>';
      html += '</div>';

      editorContent.innerHTML = html;

      document.getElementById('saveBtn').addEventListener('click', function() {
        var name = document.getElementById('promptName').value;
        var description = document.getElementById('promptDesc').value;
        var category = document.getElementById('promptCategory').value;
        var content = document.getElementById('promptContent').value;
        var versionDesc = document.getElementById('versionDesc').value;

        if (!name || !content) {
          showToast('名称和内容不能为空');
          return;
        }

        sendMessage('savePrompt', {
          name: name,
          description: description,
          category: category,
          content: content,
          versionDesc: versionDesc
        });
      });

      document.getElementById('extractVarsBtn').addEventListener('click', function() {
        var content = document.getElementById('promptContent').value;
        sendMessage('extractVariables', { content: content });
      });
    }

    function renderVersions(versions, currentVersion) {
      var versionsList = document.getElementById('versionsList');
      
      var html = '';
      for (var i = 0; i < versions.length; i++) {
        var v = versions[i];
        html += '<div class="version-item ' + (v.version === currentVersion ? 'current' : '') + '" data-id="' + v.id + '">';
        html += '<div class="version-item-header">';
        html += '<span class="version-number">v' + v.version + '</span>';
        if (v.version === currentVersion) {
          html += '<span class="version-badge">当前</span>';
        }
        html += '</div>';
        html += '<div class="version-desc">' + escapeHtml(v.description || '无描述') + '</div>';
        html += '<div class="version-date">' + formatDate(v.createdAt) + '</div>';
        if (v.version !== currentVersion) {
          html += '<div class="version-actions">';
          html += '<button class="version-action-btn" data-preview="' + v.id + '">预览</button>';
          html += '<button class="version-action-btn primary" data-rollback="' + v.id + '">回滚</button>';
          html += '</div>';
        }
        html += '</div>';
      }
      versionsList.innerHTML = html;

      var previewBtns = versionsList.querySelectorAll('[data-preview]');
      for (var j = 0; j < previewBtns.length; j++) {
        (function(btn) {
          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var id = btn.getAttribute('data-preview');
            sendMessage('previewVersion', { versionId: id });
          });
        })(previewBtns[j]);
      }

      var rollbackBtns = versionsList.querySelectorAll('[data-rollback]');
      for (var k = 0; k < rollbackBtns.length; k++) {
        (function(btn) {
          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            if (confirm('确定要回滚到此版本吗？将创建一个新版本。')) {
              var id = btn.getAttribute('data-rollback');
              sendMessage('rollbackVersion', { versionId: id });
            }
          });
        })(rollbackBtns[k]);
      }
    }

    function toggleVersionsPanel(show) {
      state.showVersions = show;
      var panel = document.getElementById('versionsPanel');
      var overlay = document.getElementById('overlay');
      
      if (show) {
        panel.classList.add('open');
        overlay.classList.add('show');
      } else {
        panel.classList.remove('open');
        overlay.classList.remove('show');
      }
    }

    function showShareModal() {
      document.getElementById('shareModal').classList.add('show');
      document.getElementById('overlay').classList.add('show');
      document.getElementById('shareNameInput').value = '';
      document.getElementById('shareCode').style.display = 'none';
    }

    function hideShareModal() {
      document.getElementById('shareModal').classList.remove('show');
      document.getElementById('overlay').classList.remove('show');
    }

    function showShareCode(code) {
      var codeEl = document.getElementById('shareCode');
      codeEl.textContent = code;
      codeEl.style.display = 'block';
    }

    function showToast(message) {
      var toast = document.getElementById('toast');
      toast.textContent = message;
      toast.classList.add('show');
      setTimeout(function() {
        toast.classList.remove('show');
      }, 2000);
    }

    function escapeHtml(text) {
      var div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    function formatDate(timestamp) {
      var date = new Date(timestamp);
      return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    window.handleMessage = function(message) {
      switch (message.type) {
        case 'promptsUpdated':
          state.prompts = message.data.prompts;
          renderCategories();
          renderPromptList();
          break;
        case 'promptSelected':
          state.activePromptId = message.data.prompt ? message.data.prompt.id : null;
          renderEditor(message.data.prompt);
          renderPromptList();
          break;
        case 'versionsUpdated':
          renderVersions(message.data.versions, message.data.currentVersion);
          break;
        case 'variablesExtracted':
          showToast('已提取 ' + message.data.count + ' 个变量');
          break;
        case 'shareCodeGenerated':
          showShareCode(message.data.code);
          break;
        case 'toast':
          showToast(message.data.message);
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
      case 'getPrompts':
        this.sendPrompts();
        break;
      case 'newPrompt':
        this.createNewPrompt();
        break;
      case 'selectPrompt':
        this.selectPrompt(message.data.promptId);
        break;
      case 'savePrompt':
        this.savePrompt(message.data);
        break;
      case 'deletePrompt':
        this.deletePrompt(message.data.promptId);
        break;
      case 'toggleFavorite':
        this.toggleFavorite(message.data.promptId);
        break;
      case 'getVersions':
        this.sendVersions();
        break;
      case 'previewVersion':
        this.previewVersion(message.data.versionId);
        break;
      case 'rollbackVersion':
        this.rollbackVersion(message.data.versionId);
        break;
      case 'extractVariables':
        this.extractVariables(message.data.content);
        break;
      case 'sharePrompt':
        this.sharePrompt(message.data.name);
        break;
    }
  }

  private sendPrompts(): void {
    const prompts = this.storage.getPrompts();
    this.postMessage({
      type: 'promptsUpdated',
      data: { prompts }
    });

    if (this.activePromptId) {
      const activePrompt = this.storage.getPrompt(this.activePromptId);
      if (activePrompt) {
        this.postMessage({
          type: 'promptSelected',
          data: { prompt: activePrompt }
        });
      }
    }
  }

  private createNewPrompt(): void {
    const id = generateId('prompt_');
    const now = Date.now();

    const initialVersion: PromptVersion = {
      id: generateId('ver_'),
      version: 1,
      content: '',
      description: '初始版本',
      createdAt: now,
      createdBy: 'user'
    };

    const newPrompt: Prompt = {
      id,
      name: '新提示词',
      description: '',
      currentVersion: 1,
      versions: [initialVersion],
      variables: [],
      category: '通用',
      createdAt: now,
      updatedAt: now,
      isFavorite: false,
      tags: []
    };

    this.storage.savePrompt(newPrompt);
    this.activePromptId = id;
    this.storage.setActivePromptId(id);

    this.sendPrompts();
    
    this.postMessage({
      type: 'promptSelected',
      data: { prompt: newPrompt }
    });
  }

  private selectPrompt(promptId: string): void {
    this.activePromptId = promptId;
    this.storage.setActivePromptId(promptId);

    const prompt = this.storage.getPrompt(promptId);
    if (prompt) {
      this.postMessage({
        type: 'promptSelected',
        data: { prompt }
      });
    }
  }

  private savePrompt(data: {
    name: string;
    description: string;
    category: string;
    content: string;
    versionDesc: string;
  }): void {
    if (!this.activePromptId) return;

    const prompt = this.storage.getPrompt(this.activePromptId);
    if (!prompt) return;

    const currentContent = prompt.versions.find((v: PromptVersion) => v.version === prompt.currentVersion);
    
    if (currentContent?.content === data.content && 
        prompt.name === data.name && 
        prompt.description === data.description &&
        prompt.category === data.category) {
      this.postMessage({
        type: 'toast',
        data: { message: '没有更改，无需保存' }
      });
      return;
    }

    const now = Date.now();
    const newVersionNum = prompt.currentVersion + 1;

    const newVersion: PromptVersion = {
      id: generateId('ver_'),
      version: newVersionNum,
      content: data.content,
      description: data.versionDesc || `版本 ${newVersionNum}`,
      createdAt: now,
      createdBy: 'user'
    };

    prompt.name = data.name;
    prompt.description = data.description;
    prompt.category = data.category;
    prompt.currentVersion = newVersionNum;
    prompt.versions.unshift(newVersion);
    prompt.updatedAt = now;
    prompt.variables = extractVariableNames(data.content);

    this.storage.savePrompt(prompt);

    this.sendPrompts();
    
    this.postMessage({
      type: 'promptSelected',
      data: { prompt }
    });

    this.postMessage({
      type: 'toast',
      data: { message: '已保存新版本 v' + newVersionNum }
    });
  }

  private deletePrompt(promptId: string): void {
    this.storage.deletePrompt(promptId);

    if (this.activePromptId === promptId) {
      const prompts = this.storage.getPrompts();
      this.activePromptId = prompts.length > 0 ? prompts[0].id : null;
      if (this.activePromptId) {
        this.storage.setActivePromptId(this.activePromptId);
      }
    }

    this.sendPrompts();

    if (!this.activePromptId) {
      this.postMessage({
        type: 'promptSelected',
        data: { prompt: null }
      });
    }
  }

  private toggleFavorite(promptId: string): void {
    const prompt = this.storage.getPrompt(promptId);
    if (!prompt) return;

    const isFav = this.storage.isFavorite(promptId, 'prompt');

    if (isFav) {
      this.storage.removeFavorite(promptId, 'prompt');
      prompt.isFavorite = false;
    } else {
      const favorite: FavoriteItem = {
        id: generateId('fav_'),
        type: 'prompt',
        targetId: promptId,
        name: prompt.name,
        createdAt: Date.now()
      };
      this.storage.addFavorite(favorite);
      prompt.isFavorite = true;
    }

    this.storage.savePrompt(prompt);
    this.sendPrompts();

    this.postMessage({
      type: 'promptSelected',
      data: { prompt }
    });
  }

  private sendVersions(): void {
    if (!this.activePromptId) return;

    const prompt = this.storage.getPrompt(this.activePromptId);
    if (prompt) {
      this.postMessage({
        type: 'versionsUpdated',
        data: {
          versions: prompt.versions,
          currentVersion: prompt.currentVersion
        }
      });
    }
  }

  private previewVersion(versionId: string): void {
    if (!this.activePromptId) return;

    const prompt = this.storage.getPrompt(this.activePromptId);
    if (!prompt) return;

    const version = prompt.versions.find((v: PromptVersion) => v.id === versionId);
    if (!version) return;

    const previewPrompt = { ...prompt } as Prompt;
    previewPrompt.currentVersion = version.version;

    this.postMessage({
      type: 'promptSelected',
      data: { prompt: previewPrompt }
    });
  }

  private rollbackVersion(versionId: string): void {
    if (!this.activePromptId) return;

    const prompt = this.storage.getPrompt(this.activePromptId);
    if (!prompt) return;

    const version = prompt.versions.find((v: PromptVersion) => v.id === versionId);
    if (!version) return;

    const now = Date.now();
    const newVersionNum = prompt.currentVersion + 1;

    const newVersion: PromptVersion = {
      id: generateId('ver_'),
      version: newVersionNum,
      content: version.content,
      description: `回滚到 v${version.version}`,
      createdAt: now,
      createdBy: 'user'
    };

    prompt.currentVersion = newVersionNum;
    prompt.versions.unshift(newVersion);
    prompt.updatedAt = now;
    prompt.variables = extractVariableNames(version.content);

    this.storage.savePrompt(prompt);

    this.sendPrompts();
    this.sendVersions();
    
    this.postMessage({
      type: 'promptSelected',
      data: { prompt }
    });

    this.postMessage({
      type: 'toast',
      data: { message: '已回滚并创建新版本 v' + newVersionNum }
    });
  }

  private extractVariables(content: string): void {
    const variables = extractVariableNames(content);

    if (!this.activePromptId) {
      this.postMessage({
        type: 'variablesExtracted',
        data: { count: variables.length }
      });
      return;
    }

    const prompt = this.storage.getPrompt(this.activePromptId);
    if (!prompt) return;

    prompt.variables = variables;
    prompt.updatedAt = Date.now();
    this.storage.savePrompt(prompt);

    this.postMessage({
      type: 'promptSelected',
      data: { prompt }
    });

    this.postMessage({
      type: 'toast',
      data: { message: `已提取 ${variables.length} 个变量` }
    });
  }

  private sharePrompt(name: string): void {
    if (!this.activePromptId) return;

    const prompt = this.storage.getPrompt(this.activePromptId);
    if (!prompt) return;

    const shareCode = generateId('share_');

    const shareTemplate: ShareTemplate = {
      id: generateId('share_'),
      name: name || prompt.name,
      type: 'prompt',
      targetId: prompt.id,
      shareCode,
      createdAt: Date.now()
    };

    this.storage.saveShareTemplate(shareTemplate);

    this.postMessage({
      type: 'shareCodeGenerated',
      data: { code: shareCode }
    });
  }

  protected onVisibilityChange(visible: boolean): void {
    if (visible) {
      this.sendPrompts();
    }
  }
}
