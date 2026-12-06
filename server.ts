import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function asBoundedString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function asBoundedInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'akrmna-platform' });
  });

  // Server-side Gemini AI Endpoint 1: Suggest Assessment Quiz Question for Education Lesson
  app.post('/api/ai/suggest-quiz', async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const lessonTitle = asBoundedString(body.lessonTitle, 200) || 'Untitled Lesson';
    const stepText = asBoundedString(body.stepText, 8000);
    const rawExisting = Array.isArray(body.existingQuestions) ? body.existingQuestions : [];
    const existingQuestions = rawExisting
      .slice(0, 20)
      .map((q) => asBoundedString(q, 300))
      .filter(Boolean);

    if (stepText.length < 12) {
      res.status(400).json({ error: 'Please provide lesson step text before requesting an AI quiz suggestion.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured in server environment Secrets.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Lesson Title: ${lessonTitle}\nLesson Content:\n${stepText}\n\nExisting questions to avoid repeating:\n${existingQuestions.join('\n')}\n\nGenerate ONE crisp, accurate multiple-choice quiz question with 3 options, the zero-based correctIndex (0, 1, or 2), and a concise self-correction explanation.`,
        config: {
          systemInstruction: 'You are an expert academic assessment designer. Output strictly valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      console.error('Gemini suggest-quiz error:', err instanceof Error ? err.message : 'Unknown error');
      res.status(500).json({
        error: 'Failed to generate quiz question via Gemini API.',
      });
    }
  });

  // Server-side Gemini AI Endpoint 2: Tournament Mathematical Feasibility & Reward Plan
  app.post('/api/ai/tournament-feasibility', async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const name = asBoundedString(body.name, 160) || 'Global Challenge';
    const pillarName = asBoundedString(body.pillarName, 120) || 'General';
    const scope = asBoundedString(body.scope, 60) || 'global';
    const maxParticipants = asBoundedInt(body.maxParticipants, 64, 2, 10000);
    const desiredPrizePool = asBoundedInt(body.desiredPrizePool, 1500, 1, 10000000);

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured in server environment Secrets.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Tournament: ${name}\nPillar: ${pillarName}\nScope: ${scope}\nExpected Max Participants: ${maxParticipants}\nTarget Prize Pool (Karam): ${desiredPrizePool}\n\nCalculate a mathematically feasible entry fee in Karam (accounting for a 5% Akrmna platform service fee and 10% organizer buffer), recommended prize pool split, break-even participant count, and concise feasibility verdict.`,
        config: {
          systemInstruction: 'You are a tournament economist. Output strictly valid JSON with precise arithmetic.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedEntryFeeKaram: { type: Type.NUMBER },
              recommendedPrizePoolKaram: { type: Type.NUMBER },
              breakEvenParticipants: { type: Type.INTEGER },
              feasibilityNotes: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      console.error('Gemini tournament-feasibility error:', err instanceof Error ? err.message : 'Unknown error');
      res.status(500).json({
        error: 'Failed to compute tournament feasibility.',
      });
    }
  });

  // Server-side Gemini AI Endpoint 3: Platform AI Function Store Execution Sandbox
  app.post('/api/ai/execute-function', async (req, res) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const functionName = asBoundedString(body.functionName, 160);
    const sector = asBoundedString(body.sector, 120);
    const targetDevice = asBoundedString(body.targetDevice, 120);
    const codebase = asBoundedString(body.codebase, 120);
    const sourceCode = asBoundedString(body.sourceCode, 10000);
    const inputPayload = asBoundedString(body.inputPayload, 4000);

    if (!functionName || !sourceCode) {
      res.status(400).json({ error: 'Function name and source code are required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured in server environment Secrets.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Simulate executing this published Akrmna Technology Function deterministically:\nName: ${functionName}\nSector: ${sector}\nTarget Device: ${targetDevice}\nCodebase: ${codebase}\nSource Code:\n${sourceCode}\n\nInput Payload:\n${inputPayload}\n\nReturn the exact simulated output JSON or execution log and runtime summary.`,
        config: {
          systemInstruction: 'You are the Akrmna Function Store execution sandbox evaluator. Return realistic, concise execution output.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              status: { type: Type.STRING },
              outputJson: { type: Type.STRING },
              diagnostics: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      console.error('Gemini execute-function error:', err instanceof Error ? err.message : 'Unknown error');
      res.status(500).json({
        error: 'Failed to run function in execution sandbox.',
      });
    }
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Akrmna Platform running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
