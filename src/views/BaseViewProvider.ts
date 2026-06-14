import * as vscode from 'vscode';
import { StorageService } from '../services/storage';

export abstract class BaseViewProvider implements vscode.WebviewViewProvider {
  protected view?: vscode.WebviewView;
  protected storage: StorageService;
  protected context: vscode.ExtensionContext;
  protected viewId: string;

  constructor(context: vscode.ExtensionContext, viewId: string) {
    this.context = context;
    this.viewId = viewId;
    this.storage = StorageService.getInstance(context);
  }

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    token: vscode.CancellationToken
  ): void | Thenable<void> {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri],
    };

    webviewView.webview.html = this.getHtml();

    webviewView.webview.onDidReceiveMessage(
      (message) => {
        this.handleMessage(message);
      },
      undefined,
      this.context.subscriptions
    );

    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible) {
        this.onVisibilityChange?.(true);
      }
    });
  }

  protected abstract getHtml(): string;
  protected abstract handleMessage(message: any): void;
  protected onVisibilityChange?(visible: boolean): void;

  protected postMessage(message: any): void {
    if (this.view?.visible) {
      this.view.webview.postMessage(message);
    }
  }

  protected getStyles(): string {
    return `
      <style>
        :root {
          --vscode-font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen',
            'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
          --vscode-font-size: 13px;
          --vscode-primary: #0078d4;
          --vscode-primary-hover: #106ebe;
          --vscode-border: rgba(128, 128, 128, 0.3);
          --vscode-bg-secondary: rgba(128, 128, 128, 0.1);
          --vscode-text-secondary: #cccccc;
          --vscode-success: #4ec9b0;
          --vscode-warning: #f1e05a;
          --vscode-error: #f85149;
          --vscode-info: #3794ff;
        }

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        body {
          font-family: var(--vscode-font-family);
          font-size: var(--vscode-font-size);
          color: var(--vscode-foreground);
          background: var(--vscode-sideBar-background);
          padding: 0;
        }

        .container {
          padding: 12px;
        }

        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 12px;
          border-bottom: 1px solid var(--vscode-border);
          background: var(--vscode-sideBar-background);
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .header h3 {
          font-size: 13px;
          font-weight: 600;
        }

        .toolbar {
          display: flex;
          gap: 4px;
        }

        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 4px 10px;
          border: 1px solid var(--vscode-border);
          border-radius: 4px;
          background: var(--vscode-button-background);
          color: var(--vscode-button-foreground);
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
          gap: 4px;
        }

        .btn:hover {
          background: var(--vscode-button-hoverBackground);
        }

        .btn-primary {
          background: var(--vscode-primary);
          border-color: var(--vscode-primary);
        }

        .btn-primary:hover {
          background: var(--vscode-primary-hover);
        }

        .btn-secondary {
          background: transparent;
        }

        .btn-icon {
          padding: 4px 6px;
          font-size: 14px;
        }

        .btn-danger {
          background: var(--vscode-error);
          border-color: var(--vscode-error);
        }

        .input, .textarea, .select {
          width: 100%;
          padding: 6px 10px;
          border: 1px solid var(--vscode-border);
          border-radius: 4px;
          background: var(--vscode-input-background);
          color: var(--vscode-input-foreground);
          font-size: 13px;
          font-family: inherit;
        }

        .textarea {
          min-height: 80px;
          resize: vertical;
        }

        .input:focus, .textarea:focus, .select:focus {
          outline: none;
          border-color: var(--vscode-primary);
        }

        .card {
          background: var(--vscode-bg-secondary);
          border: 1px solid var(--vscode-border);
          border-radius: 6px;
          padding: 12px;
          margin-bottom: 8px;
        }

        .card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
        }

        .card-title {
          font-weight: 600;
          font-size: 13px;
        }

        .card-actions {
          display: flex;
          gap: 4px;
        }

        .card-content {
          font-size: 12px;
          color: var(--vscode-text-secondary);
          line-height: 1.5;
        }

        .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 10px;
          font-size: 11px;
          font-weight: 500;
        }

        .badge-success {
          background: rgba(78, 201, 176, 0.2);
          color: var(--vscode-success);
        }

        .badge-warning {
          background: rgba(241, 224, 90, 0.2);
          color: var(--vscode-warning);
        }

        .badge-error {
          background: rgba(248, 81, 73, 0.2);
          color: var(--vscode-error);
        }

        .badge-info {
          background: rgba(55, 148, 255, 0.2);
          color: var(--vscode-info);
        }

        .empty-state {
          text-align: center;
          padding: 40px 20px;
          color: var(--vscode-text-secondary);
        }

        .empty-state-icon {
          font-size: 48px;
          margin-bottom: 12px;
          opacity: 0.5;
        }

        .empty-state-text {
          font-size: 13px;
        }

        .divider {
          height: 1px;
          background: var(--vscode-border);
          margin: 12px 0;
        }

        .flex {
          display: flex;
        }

        .flex-1 {
          flex: 1;
        }

        .gap-2 {
          gap: 8px;
        }

        .gap-3 {
          gap: 12px;
        }

        .items-center {
          align-items: center;
        }

        .justify-between {
          justify-content: space-between;
        }

        .mb-2 {
          margin-bottom: 8px;
        }

        .mb-3 {
          margin-bottom: 12px;
        }

        .mt-2 {
          margin-top: 8px;
        }

        .mt-3 {
          margin-top: 12px;
        }

        .text-sm {
          font-size: 12px;
        }

        .text-muted {
          color: var(--vscode-text-secondary);
        }

        .truncate {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }

        .scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }

        .scrollbar::-webkit-scrollbar-thumb {
          background: var(--vscode-border);
          border-radius: 3px;
        }

        .scrollbar::-webkit-scrollbar-thumb:hover {
          background: var(--vscode-text-secondary);
        }

        .tab-bar {
          display: flex;
          border-bottom: 1px solid var(--vscode-border);
          margin-bottom: 12px;
        }

        .tab-item {
          padding: 8px 16px;
          cursor: pointer;
          border-bottom: 2px solid transparent;
          font-size: 12px;
          color: var(--vscode-text-secondary);
          transition: all 0.2s;
        }

        .tab-item:hover {
          color: var(--vscode-foreground);
        }

        .tab-item.active {
          color: var(--vscode-primary);
          border-bottom-color: var(--vscode-primary);
        }

        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 100;
        }

        .modal {
          background: var(--vscode-sideBar-background);
          border: 1px solid var(--vscode-border);
          border-radius: 8px;
          padding: 20px;
          max-width: 500px;
          width: 90%;
          max-height: 80vh;
          overflow-y: auto;
        }

        .modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 16px;
        }

        .modal-title {
          font-size: 15px;
          font-weight: 600;
        }

        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 20px;
        }

        .star {
          cursor: pointer;
          color: var(--vscode-text-secondary);
          transition: color 0.2s;
        }

        .star.active {
          color: var(--vscode-warning);
        }

        .loading {
          display: inline-block;
          width: 16px;
          height: 16px;
          border: 2px solid var(--vscode-border);
          border-top-color: var(--vscode-primary);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      </style>
    `;
  }

  protected getScript(initFunction: string): string {
    return `
      <script>
        const vscode = acquireVsCodeApi();
        
        function sendMessage(type, data = {}) {
          vscode.postMessage({ type, data });
        }
        
        document.addEventListener('DOMContentLoaded', () => {
          ${initFunction}
        });
        
        window.addEventListener('message', (event) => {
          const message = event.data;
          if (window.handleMessage) {
            window.handleMessage(message);
          }
        });
      </script>
    `;
  }
}
