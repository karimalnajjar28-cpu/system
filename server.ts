import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DEFAULT_ZAI_BASE_URL = 'https://api.z.ai/api/paas/v4/chat/completions';
const DEFAULT_ZAI_MODEL = 'glm-5.3';
const ALLOWED_AI_HOSTS = new Set([
  'api.z.ai',
  'open.bigmodel.cn',
  'openrouter.ai',
  'integrate.api.nvidia.com',
]);

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const current = rateBuckets.get(clientKey);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    if (rateBuckets.size > 500) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    return true;
  }
  if (current.count >= RATE_LIMIT_MAX) {
    return false;
  }
  current.count += 1;
  return true;
}

const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_OPENROUTER_MODEL = 'z-ai/glm-5.3:free';
const OPENROUTER_FREE_FALLBACKS = [
  '~z-ai/glm-latest:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'openrouter/free',
];

function normalizeModelName(rawModel: string, isOpenRouter: boolean): string {
  const trimmed = rawModel.trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower.includes('glm 5.3') || lower === 'z.ai: glm 5.3 (free)') {
    return isOpenRouter ? DEFAULT_OPENROUTER_MODEL : DEFAULT_ZAI_MODEL;
  }
  if (isOpenRouter && lower === 'glm-5.3') {
    return DEFAULT_OPENROUTER_MODEL;
  }
  return trimmed;
}

function resolveAiConfig(): { apiKey: string; model: string; endpoint: string; provider: string } | null {
  const apiKey = (process.env.ZAI_API_KEY || '').trim();
  const isOpenRouterKey = apiKey.startsWith('sk-or-');
  const rawBaseUrl = (process.env.ZAI_BASE_URL || '').trim();
  const fallbackUrl = isOpenRouterKey ? DEFAULT_OPENROUTER_BASE_URL : DEFAULT_ZAI_BASE_URL;

  let endpoint = fallbackUrl;
  let isOpenRouter = isOpenRouterKey;

  if (rawBaseUrl) {
    try {
      const parsed = new URL(rawBaseUrl);
      if (parsed.protocol === 'https:' && ALLOWED_AI_HOSTS.has(parsed.hostname)) {
        endpoint = parsed.toString();
        isOpenRouter = parsed.hostname === 'openrouter.ai';
      } else if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return null;
      }
      // If rawBaseUrl is not a URL (e.g. a label/placeholder), safely fall back to provider default.
    } catch {
      endpoint = fallbackUrl;
    }
  }

  const model = normalizeModelName(process.env.ZAI_MODEL || '', isOpenRouter);
  const provider = isOpenRouter ? 'OpenRouter · Z.ai' : 'Z.ai';
  return { apiKey, model, endpoint, provider };
}

function sanitizeMessages(input: unknown): ChatMessageInput[] {
  if (!Array.isArray(input)) return [];
  const cleaned: ChatMessageInput[] = [];
  for (const item of input.slice(-16)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if ((role === 'user' || role === 'assistant') && typeof content === 'string') {
      const trimmed = content.trim().slice(0, 2000);
      if (trimmed.length > 0) {
        cleaned.push({ role, content: trimmed });
      }
    }
  }
  return cleaned;
}

function buildSystemPrompt(contextText: string): string {
  const basePrompt = [
    'أنت "مساعد صندوقي الذكي"، مستشار مالي وتشغيلي خبير في إدارة العمارات وصناديق المباني السكنية والتجارية.',
    'أجب دائماً باللغة العربية الواضحة والعملية وبأسلوب مختصر ومرتب.',
    'التزم بالأرقام والحقائق المرفقة عن المبنى النشط فقط، ولا تخترع أي مبالغ أو أسماء أو تواريخ غير موجودة.',
    'إذا طُلب منك اقتراح رسالة تذكير عبر واتساب أو خطة لتحصيل المتأخرات أو تحليل المصاريف، قدّم إجابة مباشرة وجاهزة للاستخدام.',
    'لا تستخدم رموز تنسيق مثل ** أو #، واكتب نصاً عربياً نظيفاً وواضحاً فقط.',
    'إذا لم تتوفر معلومة في البيانات المرفقة، وضّح ذلك بلطف واذكر ما هو متوفر بدلاً منها.',
  ].join('\n');

  if (!contextText) return basePrompt;
  return `${basePrompt}\n\nبيانات المبنى النشط الحالية:\n${contextText}`;
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/assistant/status', (_req, res) => {
    const config = resolveAiConfig();
    res.json({
      configured: Boolean(config && config.apiKey),
      model: config?.model || DEFAULT_ZAI_MODEL,
      provider: config?.provider || 'Z.ai',
    });
  });

  app.post('/api/assistant/chat', async (req, res) => {
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً. انتظر دقيقة وحاول مجدداً.',
      });
      return;
    }

    const config = resolveAiConfig();
    if (!config) {
      res.status(500).json({
        error: 'عنوان مزوّد المساعد الذكي غير مدعوم. تأكد من إعدادات الخادم.',
      });
      return;
    }
    if (!config.apiKey) {
      res.status(503).json({
        error: 'مفتاح ZAI_API_KEY غير مضاف في إعدادات الخادم بعد.',
        code: 'KEY_MISSING',
      });
      return;
    }

    const body = req.body as { messages?: unknown; context?: unknown } | undefined;
    const messages = sanitizeMessages(body?.messages);
    if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
      res.status(400).json({
        error: 'يرجى إرسال سؤال صالح قبل المحاولة.',
      });
      return;
    }

    const contextText = typeof body?.context === 'string' ? body.context.trim().slice(0, 4000) : '';
    const upstreamMessages = [
      { role: 'system', content: buildSystemPrompt(contextText) },
      ...messages,
    ];

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50_000);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      };
      const isOpenRouter = config.provider.includes('OpenRouter');
      if (isOpenRouter) {
        headers['X-Title'] = 'Sandoqi';
        if (process.env.APP_URL) {
          headers['HTTP-Referer'] = process.env.APP_URL;
        }
      }

      const candidateModels = isOpenRouter
        ? [config.model, ...OPENROUTER_FREE_FALLBACKS.filter(m => m !== config.model)]
        : [config.model];

      const sendUpstream = (modelId: string, includeReasoningCap: boolean) => {
        const bodyPayload: Record<string, unknown> = {
          model: modelId,
          messages: upstreamMessages,
          temperature: 0.35,
          max_tokens: 4000,
        };
        if (isOpenRouter && includeReasoningCap && modelId.includes('glm')) {
          bodyPayload.reasoning = { max_tokens: 800 };
        }
        return fetch(config.endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(bodyPayload),
          signal: controller.signal,
        });
      };

      const isDailyQuotaError = (errText: string) => {
        const lower = errText.toLowerCase();
        return (
          lower.includes('free-models-per-day') ||
          lower.includes('per day') ||
          lower.includes('daily')
        );
      };

      let lastStatus = 502;
      let lastErrorText = '';
      let lastEmptyReason = 'unknown';
      let lastReasoningLen = 0;

      for (let i = 0; i < candidateModels.length; i++) {
        const modelId = candidateModels[i];
        let upstream = await sendUpstream(modelId, isOpenRouter);

        // If a reasoning-locked model rejects the optional reasoning cap with 400, retry cleanly without it.
        if (upstream.status === 400 && isOpenRouter && modelId.includes('glm')) {
          upstream = await sendUpstream(modelId, false);
        }

        if (!upstream.ok) {
          const errText = await upstream.text().catch(() => '');
          lastStatus = upstream.status;
          lastErrorText = errText;

          if (upstream.status === 401 || upstream.status === 403) {
            console.warn(`[assistant] auth HTTP ${upstream.status} (${config.provider})`);
            res.status(401).json({
              error: 'تعذّر التحقق من المفتاح لدى المزوّد. تأكد من صلاحية ZAI_API_KEY في الإعدادات.',
            });
            return;
          }

          if (upstream.status === 429 && isDailyQuotaError(errText)) {
            res.status(429).json({
              error: 'تم استهلاك الحد اليومي المجاني لمفتاح OpenRouter. أضف رصيداً أو جرّب بعد تجدّد الحصة اليومية.',
              retryable: false,
            });
            return;
          }

          const canFallback =
            i < candidateModels.length - 1 &&
            (upstream.status === 429 ||
              upstream.status === 404 ||
              upstream.status === 502 ||
              upstream.status === 503 ||
              upstream.status === 504);
          if (canFallback) {
            console.info(`[assistant] ${modelId} unavailable (${upstream.status}), switching to ${candidateModels[i + 1]}`);
            continue;
          }
          break;
        }

        const data = (await upstream.json()) as {
          choices?: Array<{
            finish_reason?: unknown;
            message?: {
              content?: unknown;
              reasoning?: unknown;
              reasoning_content?: unknown;
            };
          }>;
          model?: unknown;
        };

        const choice = data?.choices?.[0];
        const msg = choice?.message;
        const rawContent = msg?.content;

        let extracted = '';
        if (typeof rawContent === 'string') {
          extracted = rawContent;
        } else if (Array.isArray(rawContent)) {
          extracted = rawContent
            .map(part =>
              part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'
                ? (part as { text: string }).text
                : ''
            )
            .join('');
        }

        const reply = extracted.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
        if (reply) {
          const resolvedModel = typeof data?.model === 'string' && data.model ? data.model : modelId;
          res.json({
            reply,
            model: resolvedModel,
            fallbackUsed: modelId !== config.model,
          });
          return;
        }

        lastEmptyReason = typeof choice?.finish_reason === 'string' ? choice.finish_reason : 'unknown';
        lastReasoningLen =
          typeof msg?.reasoning === 'string'
            ? msg.reasoning.length
            : typeof msg?.reasoning_content === 'string'
              ? msg.reasoning_content.length
              : 0;
        if (i < candidateModels.length - 1) {
          console.info(`[assistant] empty reply from ${modelId} (${lastEmptyReason}), trying ${candidateModels[i + 1]}`);
          continue;
        }
        lastStatus = 200;
      }

      if (lastStatus === 200) {
        const message =
          lastEmptyReason === 'length' && lastReasoningLen > 0
            ? 'استهلك النموذج حد التوكنات أثناء التفكير قبل إتمام الإجابة. جرّب سؤالاً أقصر أو أعد المحاولة.'
            : 'لم يرجع النموذج نصاً مفيداً. جرّب إعادة صياغة سؤالك.';
        res.status(502).json({ error: message });
        return;
      }

      if (lastStatus === 429) {
        res.status(429).json({
          error: 'النماذج المجانية مزدحمة مؤقتاً على OpenRouter الآن. اضغط إعادة المحاولة بعد ثوانٍ.',
          retryable: true,
        });
        return;
      }
      if (lastStatus === 400 || lastStatus === 404) {
        res.status(502).json({
          error: `النموذج أو الرابط غير متاح (${config.model}). تأكد من تطابق ZAI_MODEL مع المزوّد.`,
        });
        return;
      }
      console.warn(`[assistant] all candidates failed (last=${lastStatus}) ${lastErrorText.slice(0, 140)}`);
      res.status(502).json({
        error: 'تعذّر الحصول على رد من خدمة Z.ai حالياً. يمكنك استخدام التحليل المحلي مؤقتاً.',
      });
      return;
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(isAbort ? 504 : 502).json({
        error: isAbort
          ? 'انتهت مهلة انتظار رد Z.ai. جرّب مرة أخرى أو استخدم التحليل المحلي.'
          : 'حدث خطأ أثناء الاتصال بخدمة Z.ai. يمكنك استخدام التحليل المحلي الآن.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

createApp().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
