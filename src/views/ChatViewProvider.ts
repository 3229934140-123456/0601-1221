import * as vscode from 'vscode';
import { BaseViewProvider } from './BaseViewProvider';
import { StorageService } from '../services/storage';
import { AIService } from '../services/ai';
import { ChatSession, ChatMessage, FavoriteItem } from '../types';
import { generateId, markdownToHtml, formatRelativeTime, escapeHtml } from '../utils/helpers';

export class ChatViewProvider extends BaseViewProvider {
  private aiService: AIService;
  private activeSessionId: string | null = null;
  private isLoading = false;

  constructor(context: vscode.ExtensionContext) {
    super(context, 'ai-prompt-studio.chatView');
    this.aiService = AIService.getInstance();
    this.activeSessionId = this.storage.getActiveChatId() || null;
  }

  protected getHtml(): string {
    const styles = this.getStyles();
    const script = this.getScript('initChat();');
    
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI 聊天</title>
  ${styles}
  <style>
    .chat-container {
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow: hidden;
    }

    .chat-sidebar {
      display: flex;
      flex-direction: column;
      border-bottom: 1px solid var(--vscode-border);
      background: var(--vscode-sideBar-background);
    }

    .sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      border-bottom: 1px solid var(--vscode-border);
    }

    .sidebar-header h3 {
      font-size: 13px;
      font-weight: 600;
    }

    .session-list {
      max-height: 150px;
      overflow-y: auto;
    }

    .session-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 12px;
      cursor: pointer;
      border-bottom: 1px solid transparent;
      transition: background 0.2s;
    }

    .session-item:hover {
      background: var(--vscode-bg-secondary);
    }

    .session-item.active {
      background: rgba(0, 120, 212, 0.1);
      border-left: 2px solid var(--vscode-primary);
    }

    .session-item-title {
      flex: 1;
      font-size: 12px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .session-item-time {
      font-size: 11px;
      color: var(--vscode-text-secondary);
      margin-left: 8px;
    }

    .session-item-delete {
      opacity: 0;
      padding: 2px 6px;
      font-size: 14px;
      color: var(--vscode-text-secondary);
      cursor: pointer;
      transition: opacity 0.2s;
    }

    .session-item:hover .session-item-delete {
      opacity: 1;
    }

    .session-item-delete:hover {
      color: var(--vscode-error);
    }

    .chat-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
    }

    .message {
      display: flex;
      margin-bottom: 16px;
      gap: 8px;
    }

    .message.user {
      flex-direction: row-reverse;
    }

    .message-avatar {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      flex-shrink: 0;
    }

    .message.user .message-avatar {
      background: var(--vscode-primary);
      color: white;
    }

    .message.assistant .message-avatar {
      background: var(--vscode-bg-secondary);
      color: var(--vscode-foreground);
    }

    .message-content {
      max-width: 75%;
      padding: 8px 12px;
      border-radius: 8px;
      line-height: 1.5;
      word-wrap: break-word;
    }

    .message.user .message-content {
      background: var(--vscode-primary);
      color: white;
      border-bottom-right-radius: 2px;
    }

    .message.assistant .message-content {
      background: var(--vscode-bg-secondary);
      border-bottom-left-radius: 2px;
    }

    .message-content h1,
    .message-content h2,
    .message-content h3 {
      margin: 8px 0 4px;
      font-weight: 600;
    }

    .message-content h1 { font-size: 16px; }
    .message-content h2 { font-size: 15px; }
    .message-content h3 { font-size: 14px; }

    .message-content p {
      margin: 4px 0;
    }

    .message-content ul,
    .message-content ol {
      margin: 4px 0;
      padding-left: 20px;
    }

    .message-content li {
      margin: 2px 0;
    }

    .message-content code {
      background: rgba(128, 128, 128, 0.2);
      padding: 1px 4px;
      border-radius: 3px;
      font-family: monospace;
      font-size: 12px;
    }

    .message-content strong {
      font-weight: 600;
    }

    .message-content em {
      font-style: italic;
    }

    .message-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      font-size: 11px;
      color: var(--vscode-text-secondary);
    }

    .message.user .message-meta {
      justify-content: flex-end;
    }

    .message-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .message-action-btn {
      background: none;
      border: none;
      cursor: pointer;
      font-size: 13px;
      color: var(--vscode-text-secondary);
      padding: 2px 4px;
      border-radius: 3px;
      transition: all 0.2s;
    }

    .message-action-btn:hover {
      color: var(--vscode-foreground);
      background: var(--vscode-bg-secondary);
    }

    .message-action-btn.active {
      color: var(--vscode-warning);
    }

    .star-rating {
      display: inline-flex;
      gap: 2px;
    }

    .star-rating .star {
      font-size: 14px;
      cursor: pointer;
      color: var(--vscode-text-secondary);
      transition: color 0.2s;
    }

    .star-rating .star.filled {
      color: var(--vscode-warning);
    }

    .chat-input-container {
      border-top: 1px solid var(--vscode-border);
      padding: 10px 12px;
      background: var(--vscode-sideBar-background);
    }

    .chat-input-wrapper {
      display: flex;
      gap: 8px;
      align-items: flex-end;
    }

    .chat-input {
      flex: 1;
      resize: none;
      min-height: 40px;
      max-height: 120px;
      padding: 8px 10px;
      border: 1px solid var(--vscode-border);
      border-radius: 6px;
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      font-size: 13px;
      font-family: inherit;
      line-height: 1.4;
    }

    .chat-input:focus {
      outline: none;
      border-color: var(--vscode-primary);
    }

    .send-btn {
      height: 40px;
      padding: 0 16px;
      border: none;
      border-radius: 6px;
      background: var(--vscode-primary);
      color: white;
      font-size: 13px;
      cursor: pointer;
      transition: background 0.2s;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .send-btn:hover:not(:disabled) {
      background: var(--vscode-primary-hover);
    }

    .send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .typing-indicator {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 8px 12px;
      background: var(--vscode-bg-secondary);
      border-radius: 8px;
      border-bottom-left-radius: 2px;
    }

    .typing-indicator span {
      width: 6px;
      height: 6px;
      background: var(--vscode-text-secondary);
      border-radius: 50%;
      animation: typing 1.4s infinite ease-in-out;
    }

    .typing-indicator span:nth-child(1) { animation-delay: 0s; }
    .typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
    .typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

    @keyframes typing {
      0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
      30% { transform: translateY(-4px); opacity: 1; }
    }

    .selected-text-banner {
      background: rgba(0, 120, 212, 0.1);
      border-left: 3px solid var(--vscode-primary);
      padding: 6px 10px;
      margin: 0 12px 8px;
      font-size: 12px;
      border-radius: 0 4px 4px 0;
    }

    .selected-text-banner .label {
      color: var(--vscode-primary);
      font-weight: 500;
      margin-bottom: 2px;
    }

    .selected-text-banner .text {
      color: var(--vscode-text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .empty-chat {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: var(--vscode-text-secondary);
      padding: 20px;
      text-align: center;
    }

    .empty-chat-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }

    .empty-chat-text {
      font-size: 13px;
      margin-bottom: 16px;
    }
  </style>
</head>
<body>
  <div class="chat-container">
    <div class="chat-sidebar">
      <div class="sidebar-header">
        <h3>会话列表</h3>
        <button class="btn btn-primary btn-icon" id="newSessionBtn" title="新建会话">+</button>
      </div>
      <div class="session-list scrollbar" id="sessionList">
      </div>
    </div>
    <div class="chat-main">
      <div class="selected-text-banner" id="selectedTextBanner" style="display: none;">
        <div class="label">选中的文本</div>
        <div class="text" id="selectedTextContent"></div>
      </div>
      <div class="chat-messages scrollbar" id="chatMessages">
        <div class="empty-chat">
          <div class="empty-chat-icon">💬</div>
          <div class="empty-chat-text">选择一个会话或创建新会话开始聊天</div>
          <button class="btn btn-primary" id="emptyNewSessionBtn">新建会话</button>
        </div>
      </div>
      <div class="chat-input-container">
        <div class="chat-input-wrapper">
          <textarea 
            class="chat-input" 
            id="chatInput" 
            placeholder="输入消息... (Enter 发送，Shift+Enter 换行)"
            rows="1"
          ></textarea>
          <button class="send-btn" id="sendBtn" disabled>
            <span>发送</span>
            <span>➤</span>
          </button>
        </div>
      </div>
    </div>
  </div>

  ${script}

  <script>
    var state = {
      sessions: [],
      activeSessionId: null,
      selectedText: '',
      isLoading: false
    };

    function initChat() {
      bindEvents();
      sendMessage('getSessions');
      sendMessage('getSelectedText');
    }

    function bindEvents() {
      var chatInput = document.getElementById('chatInput');
      var sendBtn = document.getElementById('sendBtn');
      var newSessionBtn = document.getElementById('newSessionBtn');
      var emptyNewSessionBtn = document.getElementById('emptyNewSessionBtn');

      chatInput.addEventListener('input', function() {
        sendBtn.disabled = !chatInput.value.trim();
        autoResizeTextarea(chatInput);
      });

      chatInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (!sendBtn.disabled && !state.isLoading) {
            sendChatMessage();
          }
        }
      });

      sendBtn.addEventListener('click', function() {
        if (!state.isLoading) {
          sendChatMessage();
        }
      });

      newSessionBtn.addEventListener('click', function() {
        sendMessage('newSession');
      });

      emptyNewSessionBtn.addEventListener('click', function() {
        sendMessage('newSession');
      });
    }

    function autoResizeTextarea(textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
    }

    function sendChatMessage() {
      var chatInput = document.getElementById('chatInput');
      var content = chatInput.value.trim();
      if (!content || state.isLoading) return;

      if (!state.activeSessionId) {
        sendMessage('newSession', { content: content });
      } else {
        sendMessage('sendMessage', { 
          content: content,
          selectedText: state.selectedText 
        });
      }

      chatInput.value = '';
      sendBtn.disabled = true;
      autoResizeTextarea(chatInput);
    }

    function renderSessions(sessions) {
      state.sessions = sessions;
      var sessionList = document.getElementById('sessionList');
      
      if (sessions.length === 0) {
        sessionList.innerHTML = '<div class="empty-state" style="padding: 20px;"><div class="empty-state-text" style="font-size: 12px;">暂无会话</div></div>';
        return;
      }

      var html = '';
      for (var i = 0; i < sessions.length; i++) {
        var session = sessions[i];
        html += '<div class="session-item ' + (session.id === state.activeSessionId ? 'active' : '') + '" data-id="' + session.id + '">';
        html += '<div class="session-item-title">' + escapeHtml(session.title || '新会话') + '</div>';
        html += '<div class="session-item-time">' + formatRelativeTime(session.updatedAt) + '</div>';
        html += '<button class="session-item-delete" data-delete="' + session.id + '" title="删除会话">×</button>';
        html += '</div>';
      }
      sessionList.innerHTML = html;

      var items = sessionList.querySelectorAll('.session-item');
      for (var j = 0; j < items.length; j++) {
        (function(item) {
          item.addEventListener('click', function(e) {
            if (e.target.hasAttribute('data-delete')) return;
            var id = item.getAttribute('data-id');
            sendMessage('switchSession', { sessionId: id });
          });
        })(items[j]);
      }

      var deleteBtns = sessionList.querySelectorAll('[data-delete]');
      for (var k = 0; k < deleteBtns.length; k++) {
        (function(btn) {
          btn.addEventListener('click', function(e) {
            e.stopPropagation();
            var id = btn.getAttribute('data-delete');
            if (confirm('确定要删除这个会话吗？')) {
              sendMessage('deleteSession', { sessionId: id });
            }
          });
        })(deleteBtns[k]);
      }
    }

    function renderMessages(messages) {
      var chatMessages = document.getElementById('chatMessages');
      
      if (!messages || messages.length === 0) {
        chatMessages.innerHTML = 
          '<div class="empty-chat">' +
            '<div class="empty-chat-icon">💬</div>' +
            '<div class="empty-chat-text">开始你的第一次对话吧</div>' +
          '</div>';
        return;
      }

      var html = '';
      for (var i = 0; i < messages.length; i++) {
        html += renderMessage(messages[i]);
      }
      
      if (state.isLoading) {
        html += 
          '<div class="message assistant">' +
            '<div class="message-avatar">🤖</div>' +
            '<div class="typing-indicator">' +
              '<span></span>' +
              '<span></span>' +
              '<span></span>' +
            '</div>' +
          '</div>';
      }

      chatMessages.innerHTML = html;
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function renderMessage(msg) {
      var isUser = msg.role === 'user';
      var content = isUser ? escapeHtml(msg.content) : renderMarkdown(msg.content);
      var score = msg.metadata && msg.metadata.score ? msg.metadata.score : 0;
      var isFavorite = msg.metadata && msg.metadata.isFavorite ? msg.metadata.isFavorite : false;

      var html = '';
      html += '<div class="message ' + msg.role + '" data-id="' + msg.id + '">';
      html += '<div class="message-avatar">' + (isUser ? '👤' : '🤖') + '</div>';
      html += '<div>';
      html += '<div class="message-content">' + content + '</div>';
      
      if (!isUser) {
        html += '<div class="message-meta">';
        html += '<div class="message-actions">';
        html += '<span>评分：</span>';
        html += '<div class="star-rating" data-message="' + msg.id + '">';
        for (var i = 1; i <= 5; i++) {
          html += '<span class="star ' + (i <= score ? 'filled' : '') + '" data-score="' + i + '" title="' + i + '星">★</span>';
        }
        html += '</div>';
        html += '<button class="message-action-btn ' + (isFavorite ? 'active' : '') + '" data-favorite="' + msg.id + '" title="' + (isFavorite ? '取消收藏' : '收藏消息') + '">';
        html += isFavorite ? '⭐' : '☆';
        html += '</button>';
        html += '</div>';
        html += '<span>' + formatRelativeTime(msg.timestamp) + '</span>';
        html += '</div>';
      }
      
      html += '</div>';
      html += '</div>';
      return html;
    }

    function renderMarkdown(text) {
      return markdownToHtml(text);
    }

    function escapeHtml(text) {
      var div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    function formatRelativeTime(timestamp) {
      var now = Date.now();
      var diff = now - timestamp;
      var seconds = Math.floor(diff / 1000);
      var minutes = Math.floor(seconds / 60);
      var hours = Math.floor(minutes / 60);
      var days = Math.floor(hours / 24);

      if (seconds < 60) return '刚刚';
      if (minutes < 60) return minutes + ' 分钟前';
      if (hours < 24) return hours + ' 小时前';
      if (days < 30) return days + ' 天前';
      
      var date = new Date(timestamp);
      return date.toLocaleDateString('zh-CN');
    }

    function bindMessageEvents() {
      var stars = document.querySelectorAll('.star-rating .star');
      for (var i = 0; i < stars.length; i++) {
        (function(star) {
          star.addEventListener('click', function() {
            var messageId = star.parentElement.getAttribute('data-message');
            var score = parseInt(star.getAttribute('data-score'));
            sendMessage('rateMessage', { messageId: messageId, score: score });
          });
        })(stars[i]);
      }

      var favBtns = document.querySelectorAll('[data-favorite]');
      for (var j = 0; j < favBtns.length; j++) {
        (function(btn) {
          btn.addEventListener('click', function() {
            var messageId = btn.getAttribute('data-favorite');
            sendMessage('toggleFavorite', { messageId: messageId });
          });
        })(favBtns[j]);
      }
    }

    window.handleMessage = function(message) {
      switch (message.type) {
        case 'sessionsUpdated':
          renderSessions(message.data.sessions);
          break;
        case 'messagesUpdated':
          state.activeSessionId = message.data.sessionId;
          renderMessages(message.data.messages);
          bindMessageEvents();
          break;
        case 'sessionSwitched':
          state.activeSessionId = message.data.sessionId;
          renderSessions(state.sessions);
          renderMessages(message.data.messages);
          bindMessageEvents();
          break;
        case 'loading':
          state.isLoading = message.data.loading;
          document.getElementById('sendBtn').disabled = state.isLoading || !document.getElementById('chatInput').value.trim();
          if (state.activeSessionId) {
            sendMessage('getMessages');
          }
          break;
        case 'selectedText':
          state.selectedText = message.data.text;
          var banner = document.getElementById('selectedTextBanner');
          var content = document.getElementById('selectedTextContent');
          if (message.data.text) {
            banner.style.display = 'block';
            content.textContent = message.data.text.slice(0, 100) + (message.data.text.length > 100 ? '...' : '');
          } else {
            banner.style.display = 'none';
          }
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
      case 'getSessions':
        this.sendSessions();
        break;
      case 'getMessages':
        this.sendMessages();
        break;
      case 'getSelectedText':
        this.sendSelectedText();
        break;
      case 'newSession':
        this.createNewSession(message.data?.content);
        break;
      case 'switchSession':
        this.switchSession(message.data.sessionId);
        break;
      case 'deleteSession':
        this.deleteSession(message.data.sessionId);
        break;
      case 'sendMessage':
        this.handleSendMessage(message.data.content, message.data.selectedText);
        break;
      case 'rateMessage':
        this.rateMessage(message.data.messageId, message.data.score);
        break;
      case 'toggleFavorite':
        this.toggleMessageFavorite(message.data.messageId);
        break;
    }
  }

  private sendSessions(): void {
    const sessions = this.storage.getChatSessions();
    this.postMessage({
      type: 'sessionsUpdated',
      data: { sessions }
    });
  }

  private sendMessages(): void {
    if (!this.activeSessionId) return;
    
    const session = this.storage.getChatSession(this.activeSessionId);
    if (session) {
      const messages = session.messages.map((msg: ChatMessage) => ({
        ...msg,
        metadata: {
          ...msg.metadata,
          isFavorite: this.storage.isFavorite(msg.id, 'chat')
        }
      }));
      
      this.postMessage({
        type: 'messagesUpdated',
        data: {
          sessionId: this.activeSessionId,
          messages
        }
      });
    }
  }

  private sendSelectedText(): void {
    const editor = vscode.window.activeTextEditor;
    const selectedText = editor?.document.getText(editor.selection) || '';
    this.postMessage({
      type: 'selectedText',
      data: { text: selectedText }
    });
  }

  private createNewSession(initialContent?: string): void {
    const id = generateId('chat_');
    const now = Date.now();
    const newSession: ChatSession = {
      id,
      title: '新会话',
      messages: [],
      createdAt: now,
      updatedAt: now
    };

    this.storage.saveChatSession(newSession);
    this.activeSessionId = id;
    this.storage.setActiveChatId(id);

    this.sendSessions();

    if (initialContent) {
      this.handleSendMessage(initialContent, '');
    } else {
      this.postMessage({
        type: 'sessionSwitched',
        data: {
          sessionId: id,
          messages: []
        }
      });
    }
  }

  private switchSession(sessionId: string): void {
    this.activeSessionId = sessionId;
    this.storage.setActiveChatId(sessionId);
    
    const session = this.storage.getChatSession(sessionId);
    if (session) {
      const messages = session.messages.map((msg: ChatMessage) => ({
        ...msg,
        metadata: {
          ...msg.metadata,
          isFavorite: this.storage.isFavorite(msg.id, 'chat')
        }
      }));

      this.postMessage({
        type: 'sessionSwitched',
        data: {
          sessionId,
          messages
        }
      });
    }
    
    this.sendSessions();
  }

  private deleteSession(sessionId: string): void {
    this.storage.deleteChatSession(sessionId);
    
    if (this.activeSessionId === sessionId) {
      const sessions = this.storage.getChatSessions();
      this.activeSessionId = sessions.length > 0 ? sessions[0].id : null;
      if (this.activeSessionId) {
        this.storage.setActiveChatId(this.activeSessionId);
      }
    }

    this.sendSessions();
    this.sendMessages();
  }

  private async handleSendMessage(content: string, selectedText: string): Promise<void> {
    if (!this.activeSessionId) {
      this.createNewSession(content);
      return;
    }

    const session = this.storage.getChatSession(this.activeSessionId);
    if (!session) return;

    const fullContent = selectedText 
      ? `请分析以下内容：\n\n${selectedText}\n\n${content}`
      : content;

    const userMessage: ChatMessage = {
      id: generateId('msg_'),
      role: 'user',
      content: fullContent,
      timestamp: Date.now()
    };

    session.messages.push(userMessage);
    
    if (session.messages.length === 1) {
      session.title = content.slice(0, 30) + (content.length > 30 ? '...' : '');
    }
    
    session.updatedAt = Date.now();
    this.storage.saveChatSession(session);

    this.postMessage({ type: 'loading', data: { loading: true } });
    this.sendMessages();
    this.sendSessions();

    try {
      const history = session.messages.slice(-10).map((m: ChatMessage) => ({
        role: m.role,
        content: m.content
      }));

      const result = await this.aiService.chatCompletion({
        messages: history
      });

      const assistantMessage: ChatMessage = {
        id: generateId('msg_'),
        role: 'assistant',
        content: result.content,
        timestamp: Date.now(),
        metadata: {
          model: result.model
        }
      };

      const updatedSession = this.storage.getChatSession(this.activeSessionId);
      if (updatedSession) {
        updatedSession.messages.push(assistantMessage);
        updatedSession.updatedAt = Date.now();
        this.storage.saveChatSession(updatedSession);
      }
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: generateId('msg_'),
        role: 'assistant',
        content: '抱歉，发生了错误，请稍后重试。',
        timestamp: Date.now()
      };

      const updatedSession = this.storage.getChatSession(this.activeSessionId);
      if (updatedSession) {
        updatedSession.messages.push(errorMessage);
        updatedSession.updatedAt = Date.now();
        this.storage.saveChatSession(updatedSession);
      }
    }

    this.postMessage({ type: 'loading', data: { loading: false } });
    this.sendMessages();
    this.sendSessions();
  }

  private rateMessage(messageId: string, score: number): void {
    if (!this.activeSessionId) return;

    const session = this.storage.getChatSession(this.activeSessionId);
    if (!session) return;

    const message = session.messages.find((m: ChatMessage) => m.id === messageId);
    if (message) {
      message.metadata = {
        ...message.metadata,
        score
      };
      session.updatedAt = Date.now();
      this.storage.saveChatSession(session);
      this.sendMessages();
    }
  }

  private toggleMessageFavorite(messageId: string): void {
    if (!this.activeSessionId) return;

    const session = this.storage.getChatSession(this.activeSessionId);
    if (!session) return;

    const message = session.messages.find((m: ChatMessage) => m.id === messageId);
    if (!message) return;

    const isFav = this.storage.isFavorite(messageId, 'chat');
    
    if (isFav) {
      this.storage.removeFavorite(messageId, 'chat');
    } else {
      const favorite: FavoriteItem = {
        id: generateId('fav_'),
        type: 'chat',
        targetId: messageId,
        name: message.content.slice(0, 50) + (message.content.length > 50 ? '...' : ''),
        createdAt: Date.now()
      };
      this.storage.addFavorite(favorite);
    }

    this.sendMessages();
  }

  public askWithSelectedText(selectedText: string): void {
    if (!this.activeSessionId) {
      this.createNewSession();
      setTimeout(() => {
        this.postMessage({
          type: 'selectedText',
          data: { text: selectedText }
        });
      }, 200);
    } else {
      this.postMessage({
        type: 'selectedText',
        data: { text: selectedText }
      });
    }

    const editor = vscode.window.activeTextEditor;
    if (editor) {
      const fileName = editor.document.fileName.split('\\').pop() || '未命名';
      vscode.window.showInformationMessage(`已将选中文本发送到 AI 聊天 (${fileName})`);
    }
  }

  protected onVisibilityChange(visible: boolean): void {
    if (visible) {
      this.sendSessions();
      this.sendMessages();
      this.sendSelectedText();
    }
  }
}
