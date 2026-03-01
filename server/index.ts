import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as fs from 'fs';

// ✅ pdf-parse (ESM/TS safe)
import pdfParsePkg from 'pdf-parse';
const pdfParse: any = (pdfParsePkg as any)?.default ?? (pdfParsePkg as any);

import mammoth from 'mammoth';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Ensure uploads directory exists
const uploadsDir = 'uploads';
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  dest: uploadsDir,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ];
    if (!allowed.includes(file.mimetype)) cb(new Error('Unsupported file type. Only PDF, DOCX, and TXT are allowed.'));
    else cb(null, true);
  },
});

// Initialize Gemini
console.log('GEMINI_API_KEY status:', process.env.GEMINI_API_KEY ? 'SET' : 'NOT SET');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'dummy-key');

// ─── Fallback Responses ────────────────────────────────────────────────────────
const FALLBACKS: Record<string, string> = {
  default_en: `Great question! Let me guide you through this concept step by step.

**Core Principle**: Every complex idea can be broken down into smaller, understandable pieces.

Let me ask you this: What do you already know about this topic?`,
  default_uz: `Ajoyib savol! Keling, bu tushunchani bosqichma-bosqich ko'rib chiqaylik.

Sizdan so'ramoqchiman: Bu mavzu haqida allaqachon nima bilasiz?`,
  default_ru: `Отличный вопрос! Давайте разберём это шаг за шагом.

Скажите, что вы уже знаете по этой теме?`,
};

// ─── Model Discovery (ListModels via REST) ────────────────────────────────────
type GeminiModelInfo = {
  name: string; // e.g. "models/gemini-1.5-pro"
  supportedGenerationMethods?: string[];
};

let ACTIVE_MODEL = 'gemini-1.5-flash'; // desired
let CACHED_MODELS: GeminiModelInfo[] = [];

async function listModels(): Promise<GeminiModelInfo[]> {
  if (!process.env.GEMINI_API_KEY) return [];
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`;
  const r = await fetch(url);
  if (!r.ok) {
    const t = await r.text();
    throw new Error(`ListModels failed: ${r.status} ${t}`);
  }
  const json = await r.json();
  return (json.models || []) as GeminiModelInfo[];
}

function pickBestModel(models: GeminiModelInfo[]): string {
  const supportsGenerate = (m: GeminiModelInfo) =>
    (m.supportedGenerationMethods || []).includes('generateContent');

  const preferred = ['models/gemini-1.5-flash', 'models/gemini-1.5-pro', 'models/gemini-1.0-pro'];

  for (const p of preferred) {
    const found = models.find(m => m.name === p && supportsGenerate(m));
    if (found) return p.replace('models/', '');
  }

  const any = models.find(m => supportsGenerate(m));
  if (any) return any.name.replace('models/', '');

  if (models[0]?.name) return models[0].name.replace('models/', '');
  return ACTIVE_MODEL;
}

async function initModel() {
  try {
    if (!process.env.GEMINI_API_KEY) {
      console.warn('   No GEMINI_API_KEY, model discovery skipped');
      return;
    }

    const models = await listModels();
    CACHED_MODELS = models;

    ACTIVE_MODEL = pickBestModel(models);

    console.log('   Available models (generateContent capable):');
    models
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .slice(0, 50)
      .forEach(m => console.log(' -', m.name, m.supportedGenerationMethods));

    console.log('   ACTIVE_MODEL selected:', ACTIVE_MODEL);
  } catch (e: any) {
    console.warn('   Model discovery failed:', e?.message);
  }
}

// ─── PDF fallback: pdfjs-dist (for "bad XRef entry" PDFs) ─────────────────────
async function extractPdfTextWithPdfJs(buffer: Buffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');

  // ✅ Buffer -> Uint8Array
  const data = new Uint8Array(buffer);

  const loadingTask = pdfjs.getDocument({
    data,                 // ✅ endi to‘g‘ri
    stopAtErrors: false,
    disableAutoFetch: true,
    disableStream: true,
  });

  const doc = await loadingTask.promise;

  let fullText = '';
  const maxPages = Math.min(doc.numPages, 50);

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((it: any) => (typeof it.str === 'string' ? it.str : ''))
      .join(' ');
    fullText += pageText + '\n';
    if (fullText.length > 15000) break;
  }

  return fullText.substring(0, 15000);
}

// ─── Extract text from uploaded file ──────────────────────────────────────────
async function extractTextFromFile(filePath: string, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf') {
    const buffer = fs.readFileSync(filePath);

    // 1) pdf-parse first
    try {
      const data = await pdfParse(buffer);
      const text = (data?.text || '').substring(0, 15000);
      if (text.trim().length > 0) return text;
    } catch (_e) {
      // ignore → fallback
    }

    // 2) pdfjs fallback for broken PDFs (bad XRef entry, etc.)
    return await extractPdfTextWithPdfJs(buffer);
  }

  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const result = await mammoth.extractRawText({ path: filePath });
    return (result.value || '').substring(0, 15000);
  }

  return fs.readFileSync(filePath, 'utf-8').substring(0, 15000);
}

// ─── Build system prompt ───────────────────────────────────────────────────────
function buildSystemPrompt(opts: {
  mode: 'knowledge_map' | 'file_dive';
  learningStyle: 'nerd' | 'kid';
  language: string;
  topic?: string;
  documentText?: string;
}): string {
  const { mode, learningStyle, language, topic, documentText } = opts;

  const langInstructions: Record<string, string> = {
    en: 'Respond in English.',
    uz: "Respond in Uzbek (O'zbek tilida javob bering).",
    ru: 'Respond in Russian (Отвечайте на русском языке).',
  };

  const styleInstructions =
    learningStyle === 'kid'
      ? `Use simple language, fun metaphors, relatable stories, and analogies a child would understand. Avoid jargon.`
      : `Use precise technical language, formal definitions, mathematical notation where appropriate.`;

  const baseInstructions = `
You are an expert Socratic tutor. Your role is to guide students to understanding through questions, not lectures.
${langInstructions[language] || langInstructions.en}
${styleInstructions}

Socratic Method Rules:
1. Ask one focused question at a time
2. Never give the answer directly — guide the student to discover it
3. Acknowledge correct reasoning briefly
4. Gently redirect misconceptions with a guiding question
5. Build on what the student already knows
6. Keep responses concise (2-4 paragraphs max)
`.trim();

  if (mode === 'knowledge_map' && topic) {
    return `${baseInstructions}

Topic: "${topic}"
First, provide a brief learning roadmap (3-5 key concepts to master). Then begin Socratic dialogue on the first concept. Format the roadmap as a numbered list.`;
  }

  if (mode === 'file_dive' && documentText) {
    return `${baseInstructions}

You have been given the following document to teach from:
---
${documentText}
---
Start by asking the student what they found most interesting or confusing in the document.`;
  }

  return baseInstructions;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function normalizeLanguage(lang: any): 'en' | 'uz' | 'ru' {
  const v = String(lang || 'en').toLowerCase();
  if (v.startsWith('uz')) return 'uz';
  if (v.startsWith('ru')) return 'ru';
  return 'en';
}

function isGeminiQuotaError(error: any): boolean {
  const msg = String(error?.message || '').toLowerCase();
  return (
    error?.status === 429 ||
    msg.includes('quota') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted')
  );
}

// ─── Endpoint: show models ────────────────────────────────────────────────────
app.get('/api/models', async (_req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.json({ activeModel: ACTIVE_MODEL, models: [], note: 'No API key set' });
    }
    const models = await listModels();
    CACHED_MODELS = models;
    return res.json({ activeModel: ACTIVE_MODEL, models });
  } catch (e: any) {
    return res.status(500).json({
      error: 'Failed to list models',
      details: e?.message,
      activeModel: ACTIVE_MODEL,
    });
  }
});

// ─── Chat endpoint ─────────────────────────────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, mode, learningStyle, language, topic, documentText } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Invalid messages format' });
    }
    if (!mode || !learningStyle || !language) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const lang = normalizeLanguage(language);

    if (!process.env.GEMINI_API_KEY) {
      const fallbackKey = `default_${lang}` in FALLBACKS ? `default_${lang}` : 'default_en';
      return res.json({ content: FALLBACKS[fallbackKey], isFallback: true });
    }

    const systemPrompt = buildSystemPrompt({ mode, learningStyle, language: lang, topic, documentText });

    if (!CACHED_MODELS.length) await initModel();

    const model = genAI.getGenerativeModel({ model: ACTIVE_MODEL });

    const chat = model.startChat({
      systemInstruction: {
        role: 'system',
        parts: [{ text: systemPrompt }],
      },
      history: messages
        .slice(0, -1)
        .filter((m: { role: string; content: string }) => m?.role !== 'system')
        .map((m: { role: string; content: string }) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: String(m.content ?? '') }],
        })),
    });

    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage([{ text: String(lastMessage?.content ?? '') }]);
    const text = result.response.text();

    return res.json({ content: text, model: ACTIVE_MODEL });
  } catch (error: any) {
    console.error('Chat error:', error?.message);

    if (isGeminiQuotaError(error)) {
      const lang = normalizeLanguage(req.body?.language || 'en');
      const fallbackKey = `default_${lang}` in FALLBACKS ? `default_${lang}` : 'default_en';
      return res.json({ content: FALLBACKS[fallbackKey], isFallback: true });
    }

    return res.status(500).json({ error: 'Failed to process chat request', details: error?.message });
  }
});

// ─── File upload endpoint ──────────────────────────────────────────────────────
app.post(
  '/api/upload',
  (req, res, next) => {
    upload.single('file')(req, res, (err: any) => {
      if (err) {
        console.error('Upload middleware error:', err?.message);
        return res.status(400).json({ error: err?.message || 'File upload failed' });
      }
      next();
    });
  },
  async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    try {
      const text = await extractTextFromFile(req.file.path, req.file.mimetype);
      fs.unlinkSync(req.file.path);

      return res.json({
        success: true,
        fileName: req.file.originalname,
        textContent: text,
        wordCount: text.trim() ? text.trim().split(/\s+/).length : 0,
      });
    } catch (error: any) {
      console.error('File processing error:', error?.message);
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(500).json({ error: 'Failed to process file', details: error?.message });
    }
  },
);

// ─── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', activeModel: ACTIVE_MODEL, timestamp: new Date().toISOString() });
});

// Start server + discover model
app.listen(PORT, async () => {
  console.log(`🚀 Atlas server running on http://localhost:${PORT}`);
  if (process.env.GEMINI_API_KEY) {
    console.log('✅ GEMINI_API_KEY is set - AI features are active');
    await initModel();
  } else {
    console.warn('⚠️  GEMINI_API_KEY not found - using fallback responses');
  }
});

export default app;