import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createCareerApiRouter, type GeminiClientLike } from '../server/createCareerApiRouter.ts';

let server: http.Server;
let baseUrl = '';
let aiCalls = 0;

const stubClient: GeminiClientLike = {
  models: {
    generateContent: async (params) => {
      aiCalls += 1;
      const contents = String(params.contents ?? '');

      if (contents.includes('Skill:')) {
        return {
          text: JSON.stringify({
            studyBrief: 'Focus on structured evaluation harnesses.',
            questions: [
              {
                prompt: 'Which signal catches regression earliest?',
                options: ['Golden dataset eval', 'Manual vibes', 'Random logs', 'None'],
                correctIndex: 0,
                explanation: 'Golden datasets ensure deterministic checks.',
              },
            ],
          }),
        };
      }

      if (contents.includes('LIVE CAREEROS WORKSPACE SNAPSHOT')) {
        return {
          text: JSON.stringify({
            reply: 'Add an evaluation skill and benchmark project.',
            suggestedActions: [
              {
                type: 'add_skill',
                label: 'Add Evals',
                summary: 'Systematic LLM checks',
                payloadJson: JSON.stringify({ name: 'LLM Evals', category: 'AI' }),
              },
            ],
          }),
        };
      }

      return {
        text: JSON.stringify([
          {
            title: 'Grounded Benchmark Update',
            category: 'AI & Models',
            publishedLabel: 'Dec 2026',
            summary: 'New evaluation benchmarks released.',
            whyItMatters: 'Helps you calibrate project metrics.',
            actionPrompt: 'Compare against our capstone baseline.',
          },
        ]),
        candidates: [
          {
            groundingMetadata: {
              groundingChunks: [
                { web: { uri: 'javascript:alert(1)', title: 'Bad Link' } },
                { web: { uri: 'https://docs.example.com/evals', title: 'Trusted Docs' } },
              ],
            },
          },
        ],
      };
    },
  },
};

before(async () => {
  const app = express();
  app.use(express.json());
  app.use(
    createCareerApiRouter({
      getAiClient: () => stubClient,
      retryDelayMs: 0,
      rateLimitMax: 6,
      rateLimitWindowMs: 60_000,
      signalsCacheTtlMs: 60_000,
    })
  );

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('CareerOS Express API Integration', () => {
  it('returns healthy status from GET /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', service: 'careeros' });
  });

  it('validates POST /api/career/drill inputs and returns structured drill JSON', async () => {
    const badRes = await fetch(`${baseUrl}/api/career/drill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/career/drill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skillName: 'LLM Evals', targetTrack: 'AI Product Engineer' }),
    });
    assert.equal(okRes.status, 200);
    const data = (await okRes.json()) as { studyBrief: string; questions: unknown[] };
    assert.equal(data.studyBrief, 'Focus on structured evaluation harnesses.');
    assert.equal(data.questions.length, 1);
  });

  it('validates POST /api/agent/chat and parses payloadJson into objects', async () => {
    const badRes = await fetch(`${baseUrl}/api/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/agent/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'What should I study next?', osSnapshot: {} }),
    });
    assert.equal(okRes.status, 200);
    const data = (await okRes.json()) as {
      reply: string;
      suggestedActions: Array<{ payload: { name: string }; applied: boolean }>;
    };
    assert.equal(data.reply, 'Add an evaluation skill and benchmark project.');
    assert.equal(data.suggestedActions[0].payload.name, 'LLM Evals');
    assert.equal(data.suggestedActions[0].applied, false);
  });

  it('sanitizes grounded URLs and caches repeated POST /api/career/signals queries', async () => {
    const callsBefore = aiCalls;
    const body = JSON.stringify({
      targetTrack: 'AI Product Engineer',
      focusCategory: 'AI & Models',
      skills: ['TypeScript'],
    });

    const first = await fetch(`${baseUrl}/api/career/signals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(first.status, 200);
    const firstJson = (await first.json()) as {
      signals: Array<{ sources: Array<{ uri: string }> }>;
      cached?: boolean;
    };
    assert.equal(firstJson.cached, undefined);
    assert.deepEqual(firstJson.signals[0].sources.map((s) => s.uri), [
      'https://docs.example.com/evals',
    ]);
    assert.equal(aiCalls, callsBefore + 1);

    const second = await fetch(`${baseUrl}/api/career/signals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    assert.equal(second.status, 200);
    const secondJson = (await second.json()) as { cached?: boolean };
    assert.equal(secondJson.cached, true);
    assert.equal(aiCalls, callsBefore + 1);
  });

  it('enforces per-IP rate limiting with 429 and Retry-After while keeping /api/health exempt', async () => {
    // 6 POST requests were already executed across prior tests? Let's send until 429 triggers.
    let status = 200;
    let retryAfter: string | null = null;
    for (let i = 0; i < 6; i += 1) {
      const res = await fetch(`${baseUrl}/api/career/drill`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skillName: 'Caching' }),
      });
      status = res.status;
      retryAfter = res.headers.get('retry-after');
      if (status === 429) break;
    }

    assert.equal(status, 429);
    assert.ok(retryAfter && Number(retryAfter) >= 1);

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
  });
});
