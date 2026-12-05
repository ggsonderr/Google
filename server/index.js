import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  hasGeminiApiKey,
  triageEvent,
  discoverPrerequisites,
  linkEventToExistingGraphs,
  generateJitPrep,
  generateSpeechAudio,
} from './geminiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: hasGeminiApiKey(),
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  });
});

app.post('/api/triage', async (req, res) => {
  try {
    const { event, userProfile } = req.body || {};
    if (!event || !userProfile) {
      return res.status(400).json({ error: 'Missing event or userProfile' });
    }
    const result = await triageEvent({ event, userProfile });
    res.json(result);
  } catch (err) {
    console.error('[/api/triage]', err);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Failed to triage calendar event',
    });
  }
});

app.post('/api/discover', async (req, res) => {
  try {
    const { event, userProfile, targetNode, existingNodes, depth } = req.body || {};
    if (!event || !userProfile) {
      return res.status(400).json({ error: 'Missing event or userProfile' });
    }
    const result = await discoverPrerequisites({
      event,
      userProfile,
      targetNode: targetNode || null,
      existingNodes: Array.isArray(existingNodes) ? existingNodes : [],
      depth: Number(depth) || 1,
    });
    res.json(result);
  } catch (err) {
    console.error('[/api/discover]', err);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Failed to discover prerequisites',
    });
  }
});

app.post('/api/link-event', async (req, res) => {
  try {
    const { newEvent, existingGraphs, userProfile } = req.body || {};
    if (!newEvent || !userProfile) {
      return res.status(400).json({ error: 'Missing newEvent or userProfile' });
    }
    const result = await linkEventToExistingGraphs({
      newEvent,
      existingGraphs: Array.isArray(existingGraphs) ? existingGraphs : [],
      userProfile,
    });
    res.json(result);
  } catch (err) {
    console.error('[/api/link-event]', err);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Failed to check event linking',
    });
  }
});

app.post('/api/jit-prep', async (req, res) => {
  try {
    const { event, graphNodes, userProfile } = req.body || {};
    if (!event || !userProfile) {
      return res.status(400).json({ error: 'Missing event or userProfile' });
    }
    const result = await generateJitPrep({
      event,
      graphNodes: Array.isArray(graphNodes) ? graphNodes : [],
      userProfile,
    });
    res.json(result);
  } catch (err) {
    console.error('[/api/jit-prep]', err);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Failed to generate tomorrow briefing',
    });
  }
});

app.post('/api/tts', async (req, res) => {
  try {
    const { text } = req.body || {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Missing text for speech synthesis' });
    }
    const result = await generateSpeechAudio(text.trim().slice(0, 1800));
    res.json(result);
  } catch (err) {
    console.error('[/api/tts]', err);
    res.status(err.statusCode || 500).json({
      error: err.message || 'Failed to synthesize briefing audio',
    });
  }
});

// Serve built production frontend if present
const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(
    `[Before You Go] API server listening on http://localhost:${PORT} (Gemini API key: ${
      hasGeminiApiKey() ? 'configured' : 'not set — cached mode ready'
    })`
  );
});
