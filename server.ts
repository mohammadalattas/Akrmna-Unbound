import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { initialAkrmnaState } from './src/data/seedData.ts';
import type { AkrmnaState } from './src/types/akrmna.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'akrmna_db.json');

function ensureDbFile(): AkrmnaState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(initialAkrmnaState, null, 2), 'utf8');
    return structuredClone(initialAkrmnaState);
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as AkrmnaState;
  } catch {
    fs.writeFileSync(DB_FILE, JSON.stringify(initialAkrmnaState, null, 2), 'utf8');
    return structuredClone(initialAkrmnaState);
  }
}

let cachedState: AkrmnaState = ensureDbFile();

function persistState(nextState: AkrmnaState): void {
  cachedState = nextState;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE);
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'akrmna-platform' });
  });

  app.get('/api/state', (_req, res) => {
    res.json(cachedState);
  });

  app.put('/api/state', (req, res) => {
    const body = req.body as Partial<AkrmnaState> & { actorEmail?: string };
    if (!body || !Array.isArray(body.users) || !body.adminConfig) {
      res.status(400).json({ error: 'Invalid Akrmna state payload.' });
      return;
    }

    // Protect AdminConfig mutations: only Primary Admin or elected Acting Admin / Delegated Admin may update adminConfig
    const actorEmail = (req.headers['x-actor-email'] as string | undefined)?.toLowerCase() ?? '';
    const existingAdminCfg = cachedState.adminConfig;
    const adminChanged = JSON.stringify(body.adminConfig) !== JSON.stringify(existingAdminCfg);

    if (adminChanged) {
      const actorUser = cachedState.users.find((u) => u.email.toLowerCase() === actorEmail);
      const isPrimary = actorEmail === existingAdminCfg.primaryAdminEmail.toLowerCase();
      const isDelegated =
        Boolean(actorUser) &&
        (existingAdminCfg.delegatedAdminIds.includes(actorUser!.id) ||
          existingAdminCfg.actingPrimaryAdminId === actorUser!.id);
      if (!isPrimary && !isDelegated) {
        res.status(403).json({ error: 'Only Primary or Delegated Admins can modify admin configuration.' });
        return;
      }
    }

    const sanitizedState: AkrmnaState = {
      users: body.users,
      recognitions: body.recognitions ?? cachedState.recognitions,
      notifications: body.notifications ?? cachedState.notifications,
      networkingPosts: body.networkingPosts ?? cachedState.networkingPosts,
      interests: body.interests ?? cachedState.interests,
      knowledgeNodes: body.knowledgeNodes ?? cachedState.knowledgeNodes,
      knowledgeLessons: body.knowledgeLessons ?? cachedState.knowledgeLessons,
      certificates: body.certificates ?? cachedState.certificates,
      aiFunctions: body.aiFunctions ?? cachedState.aiFunctions,
      physicalGuides: body.physicalGuides ?? cachedState.physicalGuides,
      gameQuests: body.gameQuests ?? cachedState.gameQuests,
      gameChallenges: body.gameChallenges ?? cachedState.gameChallenges,
      flagLeaderboards: body.flagLeaderboards ?? cachedState.flagLeaderboards,
      tournaments: body.tournaments ?? cachedState.tournaments,
      healthGuides: body.healthGuides ?? cachedState.healthGuides,
      doctors: body.doctors ?? cachedState.doctors,
      healthBookings: body.healthBookings ?? cachedState.healthBookings,
      reports: body.reports ?? cachedState.reports,
      aliradaTransactions: body.aliradaTransactions ?? cachedState.aliradaTransactions ?? [],
      adminConfig: body.adminConfig,
    };

    persistState(sanitizedState);
    res.json({ ok: true });
  });

  app.post('/api/reset-demo', (_req, res) => {
    const fresh = structuredClone(initialAkrmnaState);
    persistState(fresh);
    res.json(fresh);
  });

  // Server-side Gemini AI Endpoint 1: Suggest Assessment Quiz Question for Education Lesson
  app.post('/api/ai/suggest-quiz', async (req, res) => {
    const { lessonTitle, stepText, existingQuestions } = req.body as {
      lessonTitle?: string;
      stepText?: string;
      existingQuestions?: string[];
    };

    if (!stepText || stepText.trim().length < 12) {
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
        contents: `Lesson Title: ${lessonTitle || 'Untitled Lesson'}\nLesson Content:\n${stepText}\n\nExisting questions to avoid repeating:\n${(existingQuestions || []).join('\n')}\n\nGenerate ONE crisp, accurate multiple-choice quiz question with 3 options, the zero-based correctIndex (0, 1, or 2), and a concise self-correction explanation.`,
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
      console.error('Gemini suggest-quiz error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate quiz question via Gemini API.',
      });
    }
  });

  // Server-side Gemini AI Endpoint 2: Tournament Mathematical Feasibility & Reward Plan
  app.post('/api/ai/tournament-feasibility', async (req, res) => {
    const { name, pillarName, scope, maxParticipants, desiredPrizePool } = req.body as {
      name?: string;
      pillarName?: string;
      scope?: string;
      maxParticipants?: number;
      desiredPrizePool?: number;
    };

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({ error: 'Gemini API key is not configured in server environment Secrets.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Tournament: ${name || 'Global Challenge'}\nPillar: ${pillarName || 'General'}\nScope: ${scope || 'global'}\nExpected Max Participants: ${maxParticipants || 64}\nTarget Prize Pool (Karam): ${desiredPrizePool || 1500}\n\nCalculate a mathematically feasible entry fee in Karam (accounting for a 5% Akrmna platform service fee and 10% organizer buffer), recommended prize pool split, break-even participant count, and concise feasibility verdict.`,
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
      console.error('Gemini tournament-feasibility error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to compute tournament feasibility.',
      });
    }
  });

  // Server-side Gemini AI Endpoint 3: Platform AI Function Store Execution Sandbox
  app.post('/api/ai/execute-function', async (req, res) => {
    const { functionName, sector, targetDevice, codebase, sourceCode, inputPayload } = req.body as {
      functionName?: string;
      sector?: string;
      targetDevice?: string;
      codebase?: string;
      sourceCode?: string;
      inputPayload?: string;
    };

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
      console.error('Gemini execute-function error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to run function in execution sandbox.',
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
