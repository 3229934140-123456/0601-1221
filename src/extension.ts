import * as vscode from 'vscode';
import { StorageService } from './services/storage';
import { AIService } from './services/ai';
import { ChatViewProvider } from './views/ChatViewProvider';
import { PromptViewProvider } from './views/PromptViewProvider';
import { SamplesViewProvider } from './views/SamplesViewProvider';
import { CompareViewProvider } from './views/CompareViewProvider';
import { VariablesViewProvider } from './views/VariablesViewProvider';
import { ReviewViewProvider } from './views/ReviewViewProvider';
import { FavoritesViewProvider } from './views/FavoritesViewProvider';
import { generateId, interpolateVariables } from './utils/helpers';
import {
  ChatSession,
  ChatMessage,
  Prompt,
  PromptVersion,
  Sample,
  Variable,
  Snippet,
  CompareRun,
  CompareResponse,
  FavoriteItem,
} from './types';

let chatViewProvider: ChatViewProvider;
let promptViewProvider: PromptViewProvider;
let samplesViewProvider: SamplesViewProvider;
let compareViewProvider: CompareViewProvider;
let variablesViewProvider: VariablesViewProvider;
let reviewViewProvider: ReviewViewProvider;
let favoritesViewProvider: FavoritesViewProvider;

export function activate(context: vscode.ExtensionContext) {
  console.log('AI Prompt Studio is now active!');

  const storage = StorageService.getInstance(context);
  const aiService = AIService.getInstance();

  initializeDefaultData(storage);

  chatViewProvider = new ChatViewProvider(context);
  promptViewProvider = new PromptViewProvider(context);
  samplesViewProvider = new SamplesViewProvider(context);
  compareViewProvider = new CompareViewProvider(context);
  variablesViewProvider = new VariablesViewProvider(context);
  reviewViewProvider = new ReviewViewProvider(context);
  favoritesViewProvider = new FavoritesViewProvider(context);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.chatView',
      chatViewProvider
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.promptView',
      promptViewProvider
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.samplesView',
      samplesViewProvider
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.compareView',
      compareViewProvider
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.variablesView',
      variablesViewProvider
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.reviewView',
      reviewViewProvider
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'ai-prompt-studio.favoritesView',
      favoritesViewProvider
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.askSelectedText', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showErrorMessage('没有活动的编辑器');
        return;
      }

      const selectedText = editor.document.getText(editor.selection);
      if (!selectedText) {
        vscode.window.showErrorMessage('请先选择文本');
        return;
      }

      vscode.commands.executeCommand('ai-prompt-studio.chatView.focus');

      setTimeout(() => {
        chatViewProvider.askWithSelectedText(selectedText);
      }, 300);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.savePromptVersion', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showErrorMessage('没有活动的编辑器');
        return;
      }

      const content = editor.document.getText();
      const fileName = editor.document.fileName.split('\\').pop() || '未命名';

      vscode.window
        .showInputBox({
          prompt: '请输入版本说明',
          placeHolder: '描述这个版本的改动...',
        })
        .then((description) => {
          if (description === undefined) return;

          const prompts = storage.getPrompts();
          let prompt = prompts.find((p) => p.name === fileName);

          if (!prompt) {
            prompt = {
              id: generateId('prompt_'),
              name: fileName,
              description: description || '从编辑器创建',
              currentVersion: 1,
              versions: [],
              variables: [],
              category: '通用',
              createdAt: Date.now(),
              updatedAt: Date.now(),
              isFavorite: false,
              tags: [],
            };
          }

          const newVersion: PromptVersion = {
            id: generateId('ver_'),
            version: prompt.currentVersion + 1,
            content,
            description: description || '无说明',
            createdAt: Date.now(),
            createdBy: 'user',
          };

          prompt.versions.push(newVersion);
          prompt.currentVersion = newVersion.version;
          prompt.updatedAt = Date.now();

          storage.savePrompt(prompt);

          vscode.window.showInformationMessage(
            `提示词版本 v${newVersion.version} 已保存`
          );

          vscode.commands.executeCommand('ai-prompt-studio.promptView.focus');
        });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.insertVariable', () => {
      const variables = storage.getVariables();

      if (variables.length === 0) {
        vscode.window.showErrorMessage('没有可用的变量，请先在变量面板中创建');
        return;
      }

      const quickPick = vscode.window.createQuickPick();
      quickPick.items = variables.map((v) => ({
        label: v.name,
        description: v.description,
        detail: `默认值: ${v.defaultValue}`,
      }));
      quickPick.placeholder = '选择要插入的变量';

      quickPick.onDidChangeSelection((selection) => {
        if (selection[0]) {
          const varName = selection[0].label;
          const editor = vscode.window.activeTextEditor;
          if (editor) {
            editor.edit((editBuilder) => {
              editBuilder.insert(editor.selection.active, `{{${varName}}}`);
            });
          }
          quickPick.hide();
        }
      });

      quickPick.show();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.rollbackPrompt', () => {
      const prompts = storage.getPrompts();

      if (prompts.length === 0) {
        vscode.window.showErrorMessage('没有可回滚的提示词');
        return;
      }

      const quickPick = vscode.window.createQuickPick();
      quickPick.items = prompts.map((p) => ({
        label: p.name,
        description: `当前版本: v${p.currentVersion}`,
        detail: p.description,
      }));
      quickPick.placeholder = '选择要回滚的提示词';

      quickPick.onDidChangeSelection((selection) => {
        if (selection[0]) {
          const promptName = selection[0].label;
          const prompt = prompts.find((p) => p.name === promptName);
          if (prompt && prompt.versions.length > 1) {
            showVersionPicker(prompt, storage);
          } else {
            vscode.window.showErrorMessage('该提示词没有历史版本');
          }
          quickPick.hide();
        }
      });

      quickPick.show();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.exportTestRecord', () => {
      const runs = storage.getCompareRuns();

      if (runs.length === 0) {
        vscode.window.showErrorMessage('没有可导出的测试记录');
        return;
      }

      vscode.window
        .showQuickPick(['JSON 格式', 'CSV 格式', 'Markdown 格式'], {
          placeHolder: '选择导出格式',
        })
        .then((format) => {
          if (!format) return;

          const formatMap: { [key: string]: 'json' | 'csv' | 'markdown' } = {
            'JSON 格式': 'json',
            'CSV 格式': 'csv',
            'Markdown 格式': 'markdown',
          };

          exportTestRecords(runs, formatMap[format]);
        });
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.shareTemplate', () => {
      const prompts = storage.getPrompts();

      if (prompts.length === 0) {
        vscode.window.showErrorMessage('没有可分享的提示词模板');
        return;
      }

      const quickPick = vscode.window.createQuickPick();
      quickPick.items = prompts.map((p) => ({
        label: p.name,
        description: `v${p.currentVersion} - ${p.description}`,
      }));
      quickPick.placeholder = '选择要分享的提示词模板';

      quickPick.onDidChangeSelection((selection) => {
        if (selection[0]) {
          const promptName = selection[0].label;
          const prompt = prompts.find((p) => p.name === promptName);
          if (prompt) {
            generateShareTemplate(prompt, storage);
          }
          quickPick.hide();
        }
      });

      quickPick.show();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('ai-prompt-studio.openSettings', () => {
      vscode.commands.executeCommand(
        'workbench.action.openSettings',
        'aiPromptStudio'
      );
    })
  );

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('aiPromptStudio')) {
        aiService.refreshSettings();
      }
    })
  );
}

function initializeDefaultData(storage: StorageService): void {
  const variables = storage.getVariables();
  if (variables.length === 0) {
    const defaultVariables: Variable[] = [
      {
        id: generateId('var_'),
        name: 'product_name',
        description: '产品名称',
        defaultValue: 'AI Prompt Studio',
        type: 'string',
        category: '产品信息',
      },
      {
        id: generateId('var_'),
        name: 'user_role',
        description: '用户角色',
        defaultValue: '产品经理',
        type: 'list',
        options: ['产品经理', '开发工程师', '设计师', '测试工程师'],
        category: '用户信息',
      },
      {
        id: generateId('var_'),
        name: 'target_language',
        description: '目标语言',
        defaultValue: '中文',
        type: 'list',
        options: ['中文', '英文', '日文', '韩文'],
        category: '语言设置',
      },
      {
        id: generateId('var_'),
        name: 'max_length',
        description: '最大长度',
        defaultValue: '500',
        type: 'number',
        category: '输出控制',
      },
    ];
    storage.saveVariables(defaultVariables);
  }

  const snippets = storage.getSnippets();
  if (snippets.length === 0) {
    const defaultSnippets: Snippet[] = [
      {
        id: generateId('snippet_'),
        name: '需求分析模板',
        content:
          '## 需求分析\n\n### 背景\n\n### 目标\n\n### 用户故事\n\n### 功能需求\n\n### 非功能需求\n\n### 验收标准',
        description: '标准的需求文档模板',
        category: '文档模板',
        shortcut: 'req_template',
        isFavorite: false,
        usageCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      {
        id: generateId('snippet_'),
        name: '提示词框架',
        content:
          '你是一位{{user_role}}专家。\n\n请根据以下要求完成任务：\n\n任务描述：\n{{task_description}}\n\n输出要求：\n{{output_requirements}}\n\n请用{{target_language}}回答。',
        description: '通用的提示词模板框架',
        category: '提示词模板',
        shortcut: 'prompt_framework',
        isFavorite: false,
        usageCount: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ];
    storage.saveSnippets(defaultSnippets);
  }

  const samples = storage.getSamples();
  if (samples.length === 0) {
    const defaultSamples: Sample[] = [
      {
        id: generateId('sample_'),
        name: '产品需求示例',
        input: '请帮我写一个用户登录功能的需求文档',
        expectedOutput: '包含功能描述、用户故事、验收标准等的完整需求文档',
        description: '测试生成需求文档的能力',
        category: '产品文档',
        variables: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isFavorite: false,
        tags: ['产品', '需求'],
      },
      {
        id: generateId('sample_'),
        name: '代码评审示例',
        input: '请评审这段代码的质量：function add(a, b) { return a + b; }',
        expectedOutput: '包含代码质量评估、改进建议的评审报告',
        description: '测试代码评审能力',
        category: '代码开发',
        variables: {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isFavorite: false,
        tags: ['代码', '评审'],
      },
    ];
    storage.saveSamples(defaultSamples);
  }
}

function showVersionPicker(prompt: Prompt, storage: StorageService): void {
  const quickPick = vscode.window.createQuickPick();
  quickPick.items = prompt.versions
    .slice()
    .reverse()
    .map((v) => ({
      label: `v${v.version}`,
      description: v.description,
      detail: new Date(v.createdAt).toLocaleString('zh-CN'),
    }));
  quickPick.placeholder = '选择要回滚到的版本';

  quickPick.onDidChangeSelection((selection) => {
    if (selection[0]) {
      const versionStr = selection[0].label.replace('v', '');
      const versionNum = parseInt(versionStr);
      const version = prompt.versions.find((v) => v.version === versionNum);

      if (version) {
        vscode.window
          .showWarningMessage(
            `确定要回滚到 v${version.version} 吗？这将创建一个新版本并恢复该版本的内容。`,
            '确认回滚',
            '取消'
          )
          .then((answer) => {
            if (answer === '确认回滚') {
              const newVersion: PromptVersion = {
                id: generateId('ver_'),
                version: prompt.currentVersion + 1,
                content: version.content,
                description: `回滚到 v${version.version}`,
                createdAt: Date.now(),
                createdBy: 'user',
              };

              prompt.versions.push(newVersion);
              prompt.currentVersion = newVersion.version;
              prompt.updatedAt = Date.now();

              storage.savePrompt(prompt);

              const editor = vscode.window.activeTextEditor;
              if (editor) {
                editor.edit((editBuilder) => {
                  const fullRange = new vscode.Range(
                    editor.document.positionAt(0),
                    editor.document.positionAt(editor.document.getText().length)
                  );
                  editBuilder.replace(fullRange, version.content);
                });
              }

              vscode.window.showInformationMessage(
                `已回滚到 v${version.version}，新版本 v${newVersion.version} 已创建`
              );
            }
          });
      }
      quickPick.hide();
    }
  });

  quickPick.show();
}

function exportTestRecords(runs: CompareRun[], format: 'json' | 'csv' | 'markdown'): void {
  let content = '';
  let fileName = '';
  let language = '';

  switch (format) {
    case 'json':
      content = JSON.stringify(runs, null, 2);
      fileName = 'test-records.json';
      language = 'json';
      break;
    case 'csv':
      content = generateCSV(runs);
      fileName = 'test-records.csv';
      language = 'csv';
      break;
    case 'markdown':
      content = generateMarkdownReport(runs);
      fileName = 'test-records.md';
      language = 'markdown';
      break;
  }

  vscode.workspace
    .openTextDocument({
      content,
      language,
    })
    .then((doc) => {
      vscode.window.showTextDocument(doc);
      vscode.window.showInformationMessage('测试记录已导出到新编辑器');
    });
}

function generateCSV(runs: CompareRun[]): string {
  const headers = [
    '运行名称',
    '输入',
    '模型',
    '回答内容',
    '得分',
    '运行时间(ms)',
    'Token数',
    '状态',
    '创建时间',
  ];

  const rows: string[] = [headers.join(',')];

  for (const run of runs) {
    for (const response of run.responses) {
      const content = response.content.replace(/"/g, '""').replace(/\n/g, ' ');
      rows.push(
        [
          `"${run.name}"`,
          `"${run.input.slice(0, 50).replace(/"/g, '""')}"`,
          `"${response.model}"`,
          `"${content.slice(0, 200)}"`,
          response.score ?? '',
          response.runtime ?? '',
          response.tokens ?? '',
          response.status,
          new Date(run.createdAt).toISOString(),
        ].join(',')
      );
    }
  }

  return rows.join('\n');
}

function generateMarkdownReport(runs: CompareRun[]): string {
  let md = '# AI 测试记录报告\n\n';
  md += `生成时间: ${new Date().toLocaleString('zh-CN')}\n\n`;
  md += `总运行次数: ${runs.length}\n\n`;
  md += '---\n\n';

  for (const run of runs) {
    md += `## ${run.name}\n\n`;
    md += `**创建时间**: ${new Date(run.createdAt).toLocaleString('zh-CN')}\n\n`;
    md += `**输入**:\n\n\`\`\`\n${run.input}\n\`\`\`\n\n`;
    md += `**回答对比**:\n\n`;

    for (const response of run.responses) {
      md += `### ${response.model}\n\n`;
      md += `- **状态**: ${response.status}\n`;
      if (response.score !== undefined) {
        md += `- **得分**: ${response.score}/100\n`;
      }
      if (response.runtime !== undefined) {
        md += `- **运行时间**: ${response.runtime}ms\n`;
      }
      if (response.tokens !== undefined) {
        md += `- **Token 数**: ${response.tokens}\n`;
      }
      md += `\n**内容**:\n\n${response.content}\n\n`;
    }

    md += '---\n\n';
  }

  return md;
}

function generateShareTemplate(prompt: Prompt, storage: StorageService): void {
  const shareCode = generateId('share_');
  const shareData = {
    name: prompt.name,
    description: prompt.description,
    content: prompt.versions[prompt.versions.length - 1]?.content || '',
    variables: prompt.variables,
    category: prompt.category,
    version: prompt.currentVersion,
    shareCode,
    createdAt: Date.now(),
  };

  vscode.env.clipboard.writeText(JSON.stringify(shareData, null, 2));

  vscode.window.showInformationMessage(
    '分享模板已复制到剪贴板！您可以将 JSON 内容分享给他人。',
    '查看内容'
  ).then((selection) => {
    if (selection === '查看内容') {
      vscode.workspace
        .openTextDocument({
          content: JSON.stringify(shareData, null, 2),
          language: 'json',
        })
        .then((doc) => {
          vscode.window.showTextDocument(doc);
        });
    }
  });
}

export function deactivate(): void {
  console.log('AI Prompt Studio has been deactivated.');
}
