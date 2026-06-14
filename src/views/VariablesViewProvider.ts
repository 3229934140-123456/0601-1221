import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { Variable } from '../types';
import { generateId, truncateText } from '../utils/helpers';

export class VariablesViewProvider extends BaseViewProvider {
  private searchQuery: string = '';
  private activeCategory: string = 'all';
  private selectedVariableId: string | null = null;

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.variablesView');
  }

  protected getHtml(): string {
    const variables = this.storage.getVariables();
    const categories = this.getCategories(variables);
    const filteredVariables = this.filterVariables(variables);

    return `
      <!DOCTYPE html>
      <html lang="zh-CN">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>变量管理</title>
        ${this.getStyles()}
        <style>
          .category-sidebar {
            width: 160px;
            border-right: 1px solid var(--vscode-border);
            height: calc(100vh - 42px);
            overflow-y: auto;
          }
          .main-content {
            flex: 1;
            height: calc(100vh - 42px);
            overflow-y: auto;
          }
          .category-item {
            padding: 8px 12px;
            cursor: pointer;
            border-left: 3px solid transparent;
            transition: all 0.2s;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .category-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .category-item.active {
            background: var(--vscode-bg-secondary);
            border-left-color: var(--vscode-primary);
          }
          .category-name {
            font-size: 13px;
            flex: 1;
          }
          .category-count {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            background: var(--vscode-bg-secondary);
            padding: 1px 6px;
            border-radius: 8px;
          }
          .variable-item {
            padding: 12px;
            border-bottom: 1px solid var(--vscode-border);
            cursor: pointer;
            transition: background 0.2s;
          }
          .variable-item:hover {
            background: var(--vscode-bg-secondary);
          }
          .variable-item.active {
            background: rgba(0, 120, 212, 0.1);
          }
          .variable-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 6px;
          }
          .variable-name {
            font-weight: 600;
            font-size: 13px;
            font-family: 'Consolas', 'Monaco', monospace;
            color: var(--vscode-success);
          }
          .variable-type-badge {
            font-size: 10px;
            padding: 2px 6px;
            border-radius: 3px;
            text-transform: uppercase;
            font-weight: 600;
          }
          .variable-type-string {
            background: rgba(55, 148, 255, 0.2);
            color: var(--vscode-info);
          }
          .variable-type-number {
            background: rgba(78, 201, 176, 0.2);
            color: var(--vscode-success);
          }
          .variable-type-boolean {
            background: rgba(241, 224, 90, 0.2);
            color: var(--vscode-warning);
          }
          .variable-type-list {
            background: rgba(248, 81, 73, 0.2);
            color: var(--vscode-error);
          }
          .variable-description {
            font-size: 12px;
            color: var(--vscode-text-secondary);
            line-height: 1.4;
            margin-bottom: 6px;
          }
          .variable-default {
            font-size: 11px;
            color: var(--vscode-text-secondary);
            font-family: 'Consolas', 'Monaco', monospace;
            background: var(--vscode-bg-secondary);
            padding: 4px 8px;
            border-radius: 3px;
            display: inline-block;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
          .search-box {
            padding: 8px 12px;
            border-bottom: 1px solid var(--vscode-border);
          }
          .two-pane {
            display: flex;
            height: 100%;
          }
          .empty-list {
            padding: 40px 20px;
            text-align: center;
            color: var(--vscode-text-secondary);
            font-size: 13px;
          }
          .category-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 8px 12px;
            border-bottom: 1px solid var(--vscode-border);
          }
          .category-header-title {
            font-size: 12px;
            font-weight: 600;
            color: var(--vscode-text-secondary);
            text-transform: uppercase;
          }
          .variable-actions {
            display: flex;
            gap: 4px;
            margin-top: 8px;
          }
          .variable-actions .btn {
            flex: 1;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h3>变量管理</h3>
          <div class="toolbar">
            <button class="btn btn-primary btn-icon" onclick="addVariable()" title="新建变量">+</button>
          </div>
        </div>

        <div class="search-box">
          <input type="text" class="input" placeholder="搜索变量..." value="${this.searchQuery}" oninput="onSearchInput(event)" />
        </div>

        <div class="two-pane" style="height: calc(100vh - 90px);">
          <div class="category-sidebar scrollbar">
            <div class="category-header">
              <span class="category-header-title">分类</span>
            </div>
            <div id="categoryList">
              <div class="category-item ${this.activeCategory === 'all' ? 'active' : ''}" onclick="selectCategory('all')">
                <span class="category-name">全部</span>
                <span class="category-count">${variables.length}</span>
              </div>
              ${categories.map(cat => `
                <div class="category-item ${this.activeCategory === cat.name ? 'active' : ''}" onclick="selectCategory('${this.escapeHtml(cat.name)}')">
                  <span class="category-name truncate">${this.escapeHtml(cat.name)}</span>
                  <span class="category-count">${cat.count}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="main-content scrollbar">
            <div class="category-header">
              <span class="category-header-title">${this.activeCategory === 'all' ? '全部变量' : this.escapeHtml(this.activeCategory)}</span>
              <button class="btn btn-primary btn-icon" onclick="addVariable()" title="新建变量">+</button>
            </div>
            <div id="variableList">
              ${filteredVariables.length === 0 ? `
                <div class="empty-list">暂无变量</div>
              ` : filteredVariables.map(variable => `
                <div class="variable-item ${variable.id === this.selectedVariableId ? 'active' : ''}" onclick="selectVariable('${variable.id}')">
                  <div class="variable-header">
                    <span class="variable-name">{{${this.escapeHtml(variable.name)}}</span>
                    <span class="variable-type-badge variable-type-${variable.type}">${variable.type}</span>
                  </div>
                  <div class="variable-description">${this.escapeHtml(truncateText(variable.description, 80))}</div>
                  <div class="variable-default" title="${this.escapeHtml(variable.defaultValue)}">默认: ${this.escapeHtml(truncateText(variable.defaultValue, 30))}</div>
                  <div class="variable-actions">
                    <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); editVariable('${variable.id}')">编辑</button>
                    <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); insertVariable('${variable.id}')">插入</button>
                    <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteVariable('${variable.id}')">删除</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div id="variableModal" class="modal-overlay" style="display:none;">
          <div class="modal" style="max-width:500px;">
            <div class="modal-header">
              <div class="modal-title" id="variableModalTitle">新建变量</div>
              <button class="btn btn-secondary btn-icon" onclick="closeVariableModal()">✕</button>
            </div>
            <div id="variableModalContent"></div>
          </div>
        </div>

        ${this.getScript(this.getInitScript())}
        <script>
          function getState() {
            return {
              searchQuery: '${this.searchQuery}',
              activeCategory: '${this.activeCategory}',
              selectedVariableId: ${JSON.stringify(this.selectedVariableId)}
            };
          }

          function selectCategory(category) {
            sendMessage('selectCategory', { category });
          }

          function selectVariable(id) {
            sendMessage('selectVariable', { id });
          }

          function addVariable() {
            sendMessage('addVariable', {});
          }

          function editVariable(id) {
            sendMessage('editVariable', { id });
          }

          function deleteVariable(id) {
            if (confirm('确定要删除这个变量吗？')) {
              sendMessage('deleteVariable', { id });
            }
          }

          function insertVariable(id) {
            sendMessage('insertVariable', { id });
          }

          function onSearchInput(event) {
            const query = event.target.value;
            clearTimeout(window.searchTimer);
            window.searchTimer = setTimeout(() => {
              sendMessage('search', { query });
            }, 300);
          }

          function closeVariableModal() {
            document.getElementById('variableModal').style.display = 'none';
          }

          function saveVariable() {
            const id = document.getElementById('variableId').value;
            const name = document.getElementById('variableName').value.trim();
            const description = document.getElementById('variableDescription').value;
            const defaultValue = document.getElementById('variableDefaultValue').value;
            const type = document.getElementById('variableType').value;
            const category = document.getElementById('variableCategory').value.trim();
            const options = document.getElementById('variableOptions').value.split('\\n').filter(o => o.trim()).filter(o => o.length > 0);
            
            if (!name) {
              alert('请输入变量名称');
              return;
            }
            
            if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
              alert('变量名称只能包含字母、数字和下划线，且不能以数字开头');
              return;
            }
            
            sendMessage('saveVariable', { id, name, description, defaultValue, type, category, options });
            closeVariableModal();
          }

          function onTypeChange() {
            const type = document.getElementById('variableType').value;
            const optionsGroup = document.getElementById('optionsGroup');
            if (type === 'list') {
              optionsGroup.style.display = 'block';
            } else {
              optionsGroup.style.display = 'none';
            }
          }

          window.handleMessage = function(message) {
            switch (message.type) {
              case 'refresh':
                location.reload();
                break;
              case 'showVariableModal':
                showVariableModal(message.data.variable, message.data.isNew);
                break;
            }
          };

          function showVariableModal(variable, isNew) {
            document.getElementById('variableModalTitle').textContent = isNew ? '新建变量' : '编辑变量';
            
            const content = \`
              <input type="hidden" id="variableId" value="\${variable.id || ''}" />
              <div class="detail-section">
                <div class="detail-label">变量名称</div>
                <input type="text" class="input" id="variableName" placeholder="例如: userName" value="\${escapeHtml(variable.name || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">类型</div>
                <select class="select" id="variableType" onchange="onTypeChange()">
                  <option value="string" \${variable.type === 'string' ? 'selected' : ''}>字符串 (string)</option>
                  <option value="number" \${variable.type === 'number' ? 'selected' : ''}>数字 (number)</option>
                  <option value="boolean" \${variable.type === 'boolean' ? 'selected' : ''}>布尔值 (boolean)</option>
                  <option value="list" \${variable.type === 'list' ? 'selected' : ''}>列表 (list)</option>
                </select>
              </div>
              <div class="detail-section">
                <div class="detail-label">分类</div>
                <input type="text" class="input" id="variableCategory" placeholder="分类名称" value="\${escapeHtml(variable.category || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">默认值</div>
                <input type="text" class="input" id="variableDefaultValue" placeholder="默认值" value="\${escapeHtml(variable.defaultValue || '')}" />
              </div>
              <div class="detail-section">
                <div class="detail-label">描述</div>
                <textarea class="textarea" id="variableDescription" placeholder="变量描述" style="min-height:60px;">\${escapeHtml(variable.description || '')}</textarea>
              </div>
              <div class="detail-section" id="optionsGroup" style="display:\${variable.type === 'list' ? 'block' : 'none'};">
                <div class="detail-label">列表选项 (每行一个)</div>
                <textarea class="textarea" id="variableOptions" placeholder="选项1&#10;选项2&#10;选项3" style="min-height:80px;">\${(variable.options || []).join('\\n')}</textarea>
              </div>
              <div class="modal-footer">
                <button class="btn btn-secondary" onclick="closeVariableModal()">取消</button>
                <button class="btn btn-primary" onclick="saveVariable()">保存</button>
              </div>
            \`;
            
            document.getElementById('variableModalContent').innerHTML = content;
            document.getElementById('variableModal').style.display = 'flex';
            document.getElementById('variableName').focus();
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

  private getCategories(variables: Variable[]): { name: string; count: number }[] {
    const categoryMap = new Map<string, number>();
    for (const v of variables) {
      const cat = v.category || '未分类';
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);
    }
    return Array.from(categoryMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private filterVariables(variables: Variable[]): Variable[] {
    let filtered = variables;

    if (this.activeCategory !== 'all') {
      filtered = filtered.filter(v => (v.category || '未分类') === this.activeCategory);
    }

    if (this.searchQuery) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(v => 
        v.name.toLowerCase().includes(query) ||
        v.description.toLowerCase().includes(query) ||
        v.defaultValue.toLowerCase().includes(query)
      );
    }

    return filtered;
  }

  private getInitScript(): string {
    return '';
  }

  protected async handleMessage(message: any): Promise<void> {
    switch (message.type) {
      case 'selectCategory':
        this.activeCategory = message.data.category;
        this.selectedVariableId = null;
        this.refresh();
        break;

      case 'selectVariable':
        this.selectedVariableId = message.data.id;
        this.refresh();
        break;

      case 'addVariable':
        const newVar: Partial<Variable> = {
          name: '',
          description: '',
          defaultValue: '',
          type: 'string',
          category: this.activeCategory === 'all' ? '' : this.activeCategory,
          options: [],
        };
        this.postMessage({ type: 'showVariableModal', data: { variable: newVar, isNew: true } });
        break;

      case 'editVariable':
        const variable = this.storage.getVariables().find(v => v.id === message.data.id);
        if (variable) {
          this.postMessage({ type: 'showVariableModal', data: { variable, isNew: false } });
        }
        break;

      case 'saveVariable':
        await this.saveVariable(message.data);
        break;

      case 'deleteVariable':
        await this.deleteVariableById(message.data.id);
        break;

      case 'insertVariable':
        this.insertVariableToEditor(message.data.id);
        break;

      case 'search':
        this.searchQuery = message.data.query;
        this.refresh();
        break;
    }
  }

  private async saveVariable(data: any): Promise<void> {
    if (data.id) {
      const variables = this.storage.getVariables();
      const index = variables.findIndex(v => v.id === data.id);
      if (index >= 0) {
        variables[index] = {
          ...variables[index],
          name: data.name,
          description: data.description,
          defaultValue: data.defaultValue,
          type: data.type,
          category: data.category || '未分类',
          options: data.options,
        };
        await this.storage.saveVariables(variables);
      }
    } else {
      const newVariable: Variable = {
        id: generateId('var_'),
        name: data.name,
        description: data.description,
        defaultValue: data.defaultValue,
        type: data.type,
        category: data.category || '未分类',
        options: data.options,
      };
      const variables = this.storage.getVariables();
      variables.unshift(newVariable);
      await this.storage.saveVariables(variables);
      this.selectedVariableId = newVariable.id;
    }
    
    this.refresh();
  }

  private async deleteVariableById(id: string): Promise<void> {
    await this.storage.deleteVariable(id);
    if (this.selectedVariableId === id) {
      this.selectedVariableId = null;
    }
    this.refresh();
  }

  private insertVariableToEditor(id: string): void {
    const variables = this.storage.getVariables();
    const variable = variables.find(v => v.id === id);
    if (!variable) return;

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('没有打开的编辑器');
      return;
    }

    const variableText = `{{${variable.name}}}`;
    editor.edit((editBuilder) => {
      editBuilder.insert(editor.selection.active, variableText);
    });

    vscode.window.showInformationMessage(`已插入变量: ${variable.name}`);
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
