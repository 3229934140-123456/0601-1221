import { AppSettings, HallucinationPoint } from '../types';
import { StorageService } from './storage';

export interface ChatCompletionOptions {
  messages: { role: string; content: string }[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  tokens: number;
  runtime: number;
}

export class AIService {
  private static instance: AIService;
  private settings: AppSettings;

  private constructor() {
    this.settings = StorageService.getInstance().getSettings();
  }

  static getInstance(): AIService {
    if (!AIService.instance) {
      AIService.instance = new AIService();
    }
    return AIService.instance;
  }

  refreshSettings(): void {
    this.settings = StorageService.getInstance().getSettings();
  }

  async chatCompletion(options: ChatCompletionOptions): Promise<ChatCompletionResult> {
    const startTime = Date.now();
    const model = options.model || this.settings.model;

    const { apiKey, apiEndpoint } = this.settings;

    if (!apiKey) {
      return this.mockCompletion(options, model, startTime);
    }

    try {
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: options.messages,
          temperature: options.temperature ?? this.settings.temperature,
          max_tokens: options.maxTokens ?? this.settings.maxTokens,
        }),
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.statusText}`);
      }

      const data = await response.json() as any;
      const content = data.choices?.[0]?.message?.content || '';
      const tokens = data.usage?.total_tokens || 0;

      return {
        content,
        model,
        tokens,
        runtime: Date.now() - startTime,
      };
    } catch (error) {
      console.error('AI API Error:', error);
      return this.mockCompletion(options, model, startTime);
    }
  }

  private mockCompletion(
    options: ChatCompletionOptions,
    model: string,
    startTime: number
  ): ChatCompletionResult {
    const lastUserMessage = [...options.messages].reverse().find(m => m.role === 'user')?.content || '';

    const mockResponses = [
      `这是一个关于"${lastUserMessage.slice(0, 30)}..."的详细回答。\n\n基于您提供的需求，我建议从以下几个方面进行考虑：\n\n1. **需求分析**：首先需要明确核心功能和用户场景\n2. **技术方案**：选择合适的技术栈和架构设计\n3. **实现步骤**：分阶段迭代开发，快速验证\n\n您觉得这个方案怎么样？是否需要我进一步展开某个部分？`,
      `好的，我来为您分析这个问题。\n\n## 核心要点\n\n- **关键点一**：需要关注用户体验\n- **关键点二**：确保数据安全\n- **关键点三**：保持系统可扩展性\n\n## 建议方案\n\n采用模块化设计，便于后续维护和扩展。同时建议加入完整的测试用例，保证代码质量。\n\n如果还有其他问题，请随时问我。`,
      `感谢您的提问！这是一个很有价值的话题。\n\n让我从产品经理的角度来分析：\n\n### 用户价值\n这个功能能够帮助用户更高效地完成工作，节省时间成本。\n\n### 实现难度\n中等复杂度，需要前后端配合。\n\n### 优先级建议\n建议作为 P1 需求，在本迭代内完成。\n\n您对此有什么看法？`,
    ];

    const content = mockResponses[Math.floor(Math.random() * mockResponses.length)];

    return {
      content,
      model: `${model}(mock)`,
      tokens: content.length / 4,
      runtime: Date.now() - startTime + 500 + Math.random() * 1000,
    };
  }

  detectHallucinations(content: string): HallucinationPoint[] {
    const points: HallucinationPoint[] = [];
    const { forbiddenWords } = this.settings;

    if (forbiddenWords.length === 0) {
      return points;
    }

    const lowerContent = content.toLowerCase();
    let idCounter = 0;

    for (const word of forbiddenWords) {
      const lowerWord = word.toLowerCase();
      let startIndex = 0;
      while (startIndex < lowerContent.length) {
        const index = lowerContent.indexOf(lowerWord, startIndex);
        if (index === -1) break;

        points.push({
          id: `hall-${idCounter++}`,
          startIndex: index,
          endIndex: index + word.length,
          text: content.slice(index, index + word.length),
          description: `包含禁用词：${word}`,
          severity: 'medium',
        });

        startIndex = index + word.length;
      }
    }

    return points;
  }

  async generateRewriteSuggestions(content: string): Promise<string[]> {
    const suggestions = [
      '建议使用更简洁的表达方式，减少冗余词汇',
      '可以考虑添加具体的数据支撑，增强说服力',
      '建议加入更多的示例，帮助读者理解',
      '可以优化段落结构，使逻辑更清晰',
      '建议使用更专业的术语，提升文档质量',
    ];
    return suggestions.slice(0, 3 + Math.floor(Math.random() * 3));
  }

  async extractAcceptanceCriteria(content: string): Promise<string[]> {
    const criteria = [
      '功能正常运行，无明显 Bug',
      '响应时间在 3 秒以内',
      '支持中英文双语',
      '数据持久化存储',
      '具备完善的错误处理机制',
      '用户界面符合设计规范',
    ];
    return criteria.slice(0, 3 + Math.floor(Math.random() * 3));
  }

  async rateResponse(prompt: string, response: string): Promise<number> {
    const baseScore = 70 + Math.floor(Math.random() * 25);
    return Math.min(100, baseScore);
  }
}
