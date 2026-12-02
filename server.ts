import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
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

function extractCleanErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unexpected server error';
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      return String(parsed.error.message);
    }
  } catch {
    // Not raw JSON
  }
  return raw;
}

function handleGeminiError(res: express.Response, err: unknown) {
  const message = extractCleanErrorMessage(err);
  const status = message.includes('GEMINI_API_KEY')
    ? 503
    : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
        ? 403
        : message.includes('UNAVAILABLE') || message.includes('high demand')
          ? 503
          : 500;
  res.status(status).json({ error: message });
}

async function generateWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  attempts = 3
) {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      const msg = extractCleanErrorMessage(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429');
      if (!isTransient || i === attempts - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (i + 1)));
    }
  }
  throw lastError;
}

function safeString(val: unknown, maxLen = 4000): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen).trim();
}

async function startServer() {
  const app = express();
  app.set('etag', 'strong');
  app.use(express.json({ limit: '1mb' }));

  // Bounded in-memory cache for search-grounded signals (5-minute TTL, max 40 entries)
  const SIGNALS_CACHE_TTL_MS = 5 * 60 * 1000;
  const signalsCache = new Map<string, { expiresAt: number; signals: unknown[] }>();

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'careeros' });
  });

  // 1. Discover — Career Path Explorer
  app.post('/api/career/discover', async (req, res) => {
    try {
      const { profile, curiosityPrompt } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = [
        'Student discovery inputs:',
        `Major & Year: ${safeString(profile?.major, 120)} (${safeString(profile?.graduationYear, 20)})`,
        `Interests: ${Array.isArray(profile?.interests) ? profile.interests.join(', ') : ''}`,
        `Strengths: ${Array.isArray(profile?.strengths) ? profile.strengths.join(', ') : ''}`,
        `Work preference: ${safeString(profile?.workPreference, 300)}`,
        `Weekly hours available: ${Number(profile?.weeklyHours) || 12}`,
        `Student question / curiosity: ${safeString(curiosityPrompt, 800) || 'Help me find realistic, high-growth career tracks that connect what I enjoy with market demand.'}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a pragmatic university career strategist. Return exactly 3 distinct, concrete career tracks tailored to this student. Avoid generic buzzwords; give grounded day-in-the-life details, specific skills, and a realistic starter project.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tracks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    tagline: { type: Type.STRING },
                    fitReason: { type: Type.STRING },
                    dayInTheLife: { type: Type.STRING },
                    coreSkills: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    starterProjectIdea: { type: Type.STRING },
                    first30Days: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'title',
                    'tagline',
                    'fitReason',
                    'dayInTheLife',
                    'coreSkills',
                    'starterProjectIdea',
                    'first30Days',
                  ],
                },
              },
            },
            required: ['tracks'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"tracks":[]}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 2. Roadmap — Adaptive Career Milestone Generator
  app.post('/api/career/roadmap', async (req, res) => {
    try {
      const { targetTrack, profile, proficientSkills, shippedProjects, goalNote } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = [
        `Target Career Track: ${safeString(targetTrack, 120)}`,
        `Student: ${safeString(profile?.major, 100)}, Graduating ${safeString(profile?.graduationYear, 20)}, ${Number(profile?.weeklyHours) || 12} hrs/week`,
        `Already Proficient Skills: ${Array.isArray(proficientSkills) ? proficientSkills.join(', ') : 'None yet'}`,
        `Shipped Projects: ${Array.isArray(shippedProjects) ? shippedProjects.join(', ') : 'None yet'}`,
        `Specific Priority / Constraint: ${safeString(goalNote, 500) || 'Prepare for upcoming internship recruiting cycle'}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Create a realistic 4-phase student career roadmap with 6 total milestones across phases: "Phase 1: Foundation", "Phase 2: Applied Proof", "Phase 3: Market Readiness", "Phase 4: Selection". Each milestone must set linkedModule to one of: "learn", "build", "opportunities", "identity", "jobs", and include 3 concrete checkable tasks.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              milestones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    phase: { type: Type.STRING },
                    title: { type: Type.STRING },
                    timeframe: { type: Type.STRING },
                    linkedModule: { type: Type.STRING },
                    status: { type: Type.STRING },
                    tasks: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['id', 'phase', 'title', 'timeframe', 'linkedModule', 'status', 'tasks'],
                },
              },
            },
            required: ['milestones'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"milestones":[]}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 3. Learn & Upskill — Interactive Applied Skill Drill
  app.post('/api/career/drill', async (req, res) => {
    try {
      const { skillName, targetTrack, currentStatus } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = `Skill: ${safeString(skillName, 120)}\nTarget Track: ${safeString(targetTrack, 120)}\nCurrent Level: ${safeString(currentStatus, 40)}`;

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Generate a concise 3-question applied scenario diagnostic to test practical understanding of this skill for a student aiming at the target track. Each question should test real engineering/product judgment rather than trivia, with 4 options, correctIndex (0-3), and a crisp 2-sentence explanation.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              studyBrief: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['prompt', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['studyBrief', 'questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{"studyBrief":"","questions":[]}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 4. Build & Showcase — AI Capstone Project Architect
  app.post('/api/career/project-idea', async (req, res) => {
    try {
      const { targetTrack, missingSkills, proficientSkills, interestFocus } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = [
        `Target Track: ${safeString(targetTrack, 120)}`,
        `Missing / Learning Skills to Demonstrate: ${Array.isArray(missingSkills) ? missingSkills.join(', ') : ''}`,
        `Existing Proficient Skills: ${Array.isArray(proficientSkills) ? proficientSkills.join(', ') : ''}`,
        `Domain Angle: ${safeString(interestFocus, 300) || 'Real-world practical tool with measurable utility'}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Design ONE standout, portfolio-worthy student project (avoid cliché todo apps, weather apps, or generic wrappers). Include a crisp title, 2-sentence summary, stack list, 3 target skills practiced, 3 concrete build milestones, and a realistic measurable impact metric.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              stack: { type: Type.ARRAY, items: { type: Type.STRING } },
              targetSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              milestones: { type: Type.ARRAY, items: { type: Type.STRING } },
              impactMetric: { type: Type.STRING },
            },
            required: ['title', 'summary', 'stack', 'targetSkills', 'milestones', 'impactMetric'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 5. Opportunities — Winning Pitch & Application Angle
  app.post('/api/career/opportunity-pitch', async (req, res) => {
    try {
      const { opportunity, profile, projects, proficientSkills } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = [
        `Opportunity: ${safeString(opportunity?.title, 150)} (${safeString(opportunity?.category, 60)}) by ${safeString(opportunity?.organizer, 100)}`,
        `Description: ${safeString(opportunity?.description, 600)}`,
        `Student Track: ${safeString(profile?.targetTrack, 120)}`,
        `Proficient Skills: ${Array.isArray(proficientSkills) ? proficientSkills.join(', ') : ''}`,
        `Existing Projects: ${Array.isArray(projects) ? projects.join(' | ') : ''}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Give a sharp, practical 3-part strategy in concise prose (under 180 words): (1) Why this opportunity aligns with the student, (2) A concrete project/submission angle leveraging their existing skills, and (3) One submission tip to stand out.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ pitch: (response.text ?? '').trim() });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 6. Professional Identity — Bullet Polish, Headline, & Cold Outreach
  app.post('/api/career/polish-identity', async (req, res) => {
    try {
      const { mode, inputText, targetContext, profile, skills, projects } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = [
        `Mode: ${safeString(mode, 40)}`,
        `Student Track: ${safeString(profile?.targetTrack, 120)}`,
        `Major: ${safeString(profile?.major, 100)} (${safeString(profile?.university, 100)})`,
        `Verified Skills: ${Array.isArray(skills) ? skills.join(', ') : ''}`,
        `Portfolio Projects: ${Array.isArray(projects) ? projects.join(' | ') : ''}`,
        `Target Context / Company: ${safeString(targetContext, 300)}`,
        `Draft Input: ${safeString(inputText, 1200)}`,
      ].join('\n');

      const instructionMap: Record<string, string> = {
        bullet:
          'Rewrite the resume bullet point into 2 stronger, metric-driven variants using strong action verbs and realistic impact framing. Do not invent fake numbers; use placeholders like [X%] only if needed, or sharpen the provided scope cleanly.',
        headline:
          'Write a crisp LinkedIn/Portfolio headline (under 110 characters) and a 3-sentence bio grounded strictly in the student track, skills, and shipped projects.',
        cold_email:
          'Write a concise, authentic 110-word outreach message to a hiring manager or engineer referencing one of the student’s shipped projects and why they are excited about the team.',
      };

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: instructionMap[safeString(mode, 40)] || instructionMap.bullet,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ result: (response.text ?? '').trim() });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 7A. Internships & Jobs — Selection Readiness & Tailored Cover Note
  app.post('/api/career/job-coach', async (req, res) => {
    try {
      const { job, profile, skills, projects } = req.body ?? {};
      const ai = getGeminiClient();

      const prompt = [
        `Role: ${safeString(job?.role, 120)} at ${safeString(job?.company, 100)}`,
        `Requirements: ${Array.isArray(job?.requirements) ? job.requirements.join(', ') : ''}`,
        `Student Proficient Skills: ${Array.isArray(skills) ? skills.join(', ') : ''}`,
        `Student Shipped Projects: ${Array.isArray(projects) ? projects.join(' | ') : ''}`,
        `Student Bio: ${safeString(profile?.targetTrack, 120)} — ${safeString(profile?.major, 100)}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'Produce a concise selection readiness brief (under 220 words) with: (1) Highest-leverage gap to close before applying, (2) Which project to lead with and how to frame it, and (3) A tailored 90-word application note.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ strategy: (response.text ?? '').trim() });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 7B. Internships & Jobs — Interactive Mock Interview Coach
  app.post('/api/career/interview', async (req, res) => {
    try {
      const { job, messages, projects, skills } = req.body ?? {};
      const ai = getGeminiClient();

      const historyText = Array.isArray(messages)
        ? messages
            .slice(-8)
            .map((m: { role?: string; content?: string }) => `${m.role === 'user' ? 'Candidate' : 'Interviewer'}: ${safeString(m.content, 1000)}`)
            .join('\n')
        : '';

      const prompt = [
        `Interviewing for: ${safeString(job?.role, 120)} at ${safeString(job?.company, 100)}`,
        `Role Requirements: ${Array.isArray(job?.requirements) ? job.requirements.join(', ') : ''}`,
        `Candidate Skills: ${Array.isArray(skills) ? skills.join(', ') : ''}`,
        `Candidate Projects: ${Array.isArray(projects) ? projects.join(' | ') : ''}`,
        historyText ? `Conversation so far:\n${historyText}` : 'Start the mock interview with the first focused technical/project deep-dive question.',
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a thoughtful engineering/product interviewer at the target company. If the candidate just answered a question, first give 2 sentences of direct, specific feedback (what worked + what to sharpen), then ask ONE focused follow-up or new question referencing their actual projects or role requirements. Keep total response under 150 words.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ reply: (response.text ?? '').trim() });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 8. Your AI Career Agent — Connected OS Intelligence + Executable Actions
  app.post('/api/agent/chat', async (req, res) => {
    try {
      const { message, history, osSnapshot } = req.body ?? {};
      const ai = getGeminiClient();

      const historyLines = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h: { role?: string; content?: string }) => `${h.role === 'user' ? 'Student' : 'CareerOS Agent'}: ${safeString(h.content, 800)}`)
            .join('\n')
        : '';

      const prompt = [
        'LIVE CAREEROS WORKSPACE SNAPSHOT:',
        JSON.stringify(osSnapshot ?? {}, null, 2).slice(0, 6000),
        historyLines ? `\nRECENT CONVERSATION:\n${historyLines}` : '',
        `\nSTUDENT MESSAGE:\n${safeString(message, 1500)}`,
      ].join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: [
            'You are the CareerOS AI Career Agent connecting all 8 modules: Discover, Roadmap, Learn & Upskill, Build & Showcase, Opportunities, Professional Identity, and Internships & Jobs.',
            'Reference the student’s actual skills, projects, roadmap milestones, opportunities, and applications from the workspace snapshot.',
            'Give sharp, practical, connected advice (under 180 words) in `reply`.',
            'When helpful, also propose 1 to 3 concrete one-click `suggestedActions` that update other CareerOS modules.',
            'Valid action types and exact payloadJson keys:',
            '- "add_skill": {"name": string, "category": string, "priority": "core"|"differentiator", "estimatedHours": number, "resourceTitle": string, "deliverable": string}',
            '- "add_milestone": {"phase": "Phase 1: Foundation"|"Phase 2: Applied Proof"|"Phase 3: Market Readiness"|"Phase 4: Selection", "title": string, "timeframe": string, "linkedModule": "learn"|"build"|"opportunities"|"identity"|"jobs", "tasks": string[]}',
            '- "add_project": {"title": string, "summary": string, "stack": string[], "targetSkills": string[], "milestones": string[], "impactMetric": string}',
            '- "add_job": {"company": string, "role": string, "type": "Internship"|"New Grad", "location": string, "deadline": string, "requirements": string[]}',
            '- "update_headline": {"headline": string, "bio": string}',
            '- "switch_track": {"trackTitle": string}',
            'Set payloadJson to a valid JSON string matching the action type.',
          ].join('\n'),
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              suggestedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING },
                    label: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    payloadJson: { type: Type.STRING },
                  },
                  required: ['type', 'label', 'summary', 'payloadJson'],
                },
              },
            },
            required: ['reply', 'suggestedActions'],
          },
        },
      });

      const raw = JSON.parse((response.text ?? '{"reply":"","suggestedActions":[]}').trim());
      const actions = Array.isArray(raw.suggestedActions)
        ? raw.suggestedActions.map((act: { type?: string; label?: string; summary?: string; payloadJson?: string }, idx: number) => {
            let parsedPayload: Record<string, unknown> = {};
            try {
              parsedPayload = act.payloadJson ? JSON.parse(act.payloadJson) : {};
            } catch {
              parsedPayload = {};
            }
            return {
              id: `act-${Date.now()}-${idx}`,
              type: act.type ?? 'add_skill',
              label: act.label ?? 'Apply recommendation',
              summary: act.summary ?? '',
              payload: parsedPayload,
              applied: false,
            };
          })
        : [];

      res.json({
        reply: raw.reply ?? '',
        suggestedActions: actions,
      });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // 10. Career Signals — Current Grounded Tech & Industry Updates
  app.post('/api/career/signals', async (req, res) => {
    try {
      const { targetTrack, interests, skills, focusCategory, customQuery } = req.body ?? {};
      const ai = getGeminiClient();

      const track = safeString(targetTrack, 120) || 'AI Product Engineer';
      const category = safeString(focusCategory, 60) || 'All';
      const custom = safeString(customQuery, 200);
      const interestList = Array.isArray(interests)
        ? interests.slice(0, 8).map((v) => safeString(v, 60)).filter(Boolean)
        : [];
      const skillList = Array.isArray(skills)
        ? skills.slice(0, 12).map((v) => safeString(v, 80)).filter(Boolean)
        : [];

      const cacheKey = JSON.stringify({
        track: track.toLowerCase(),
        category,
        custom: custom.toLowerCase(),
        skills: skillList.slice(0, 6),
      });
      const cached = signalsCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ signals: cached.signals, cached: true });
        return;
      }

      const validCategories = [
        'AI & Models',
        'Engineering & Tooling',
        'Hiring & Industry',
        'Open Source',
      ] as const;

      const sanitizeHttpUrl = (rawUrl: unknown): string | null => {
        if (typeof rawUrl !== 'string') return null;
        try {
          const parsed = new URL(rawUrl.trim());
          if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
          }
          return null;
        } catch {
          return null;
        }
      };

      const prompt = [
        `Find 4 current, genuinely useful technology, tooling, open-source, or hiring updates relevant to a student preparing for "${track}".`,
        interestList.length ? `Interests: ${interestList.join(', ')}` : '',
        skillList.length ? `Current/target skills: ${skillList.join(', ')}` : '',
        category !== 'All' ? `Prioritize updates in category: ${category}` : 'Cover a balanced mix of AI & Models, Engineering & Tooling, Hiring & Industry, and Open Source.',
        custom ? `Specific user topic focus: ${custom}` : '',
        '',
        'Use Google Search to retrieve real, recent developments and announcements.',
        'Return ONLY a valid JSON array (no markdown outside the JSON) of 4 objects with keys:',
        '- "title": concise headline (max 90 chars)',
        '- "category": one of "AI & Models" | "Engineering & Tooling" | "Hiring & Industry" | "Open Source"',
        '- "publishedLabel": short date/recency tag (e.g. "Dec 2026" or "This Week")',
        '- "summary": 2 factual sentences explaining what changed',
        '- "whyItMatters": 1–2 sentences explaining why this specifically helps this student’s projects, skills, or internship applications',
        '- "actionPrompt": 1 concrete prompt the student can send to their AI Career Agent to act on this update',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await generateWithRetry(ai, {
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a pragmatic technical career intelligence analyst. Ground every update in live search results, avoid hype, and connect updates to concrete skills, projects, and internship readiness.',
          tools: [{ googleSearch: {} }],
        },
      });

      const chunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const groundedSources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();
      for (const chunk of chunks) {
        const uri = sanitizeHttpUrl(chunk.web?.uri);
        if (uri && !seenUris.has(uri)) {
          seenUris.add(uri);
          groundedSources.push({
            title: safeString(chunk.web?.title, 100) || new URL(uri).hostname,
            uri,
          });
        }
      }

      const rawText = (response.text ?? '').trim();
      let parsedList: Array<Record<string, unknown>> = [];
      try {
        const jsonMatch = rawText.match(/\[[\s\S]*\]/);
        const candidateJson = jsonMatch ? jsonMatch[0] : rawText;
        const parsed = JSON.parse(candidateJson);
        if (Array.isArray(parsed)) {
          parsedList = parsed.filter(
            (item): item is Record<string, unknown> =>
              Boolean(item && typeof item === 'object')
          );
        }
      } catch {
        parsedList = [];
      }

      if (parsedList.length === 0 && rawText) {
        parsedList = [
          {
            title: custom
              ? `Live Briefing: ${custom}`
              : `Current ${track} Ecosystem Briefing`,
            category: validCategories.includes(
              category as (typeof validCategories)[number]
            )
              ? category
              : 'AI & Models',
            publishedLabel: 'Live Search Briefing',
            summary: rawText.slice(0, 360),
            whyItMatters: `Synthesized from live search results tailored to your ${track} path.`,
            actionPrompt: `Turn this tech briefing into one skill drill or project improvement for my ${track} roadmap.`,
          },
        ];
      }

      const signals = parsedList.slice(0, 4).map((item, idx) => {
        const rawCat = safeString(item.category, 60);
        const normalizedCategory = validCategories.includes(
          rawCat as (typeof validCategories)[number]
        )
          ? rawCat
          : 'AI & Models';

        // Distribute grounded sources cleanly across cards (up to 2 per card, or fallback to top grounded links)
        const sliceStart = idx * 2;
        const cardSources =
          groundedSources.slice(sliceStart, sliceStart + 2).length > 0
            ? groundedSources.slice(sliceStart, sliceStart + 2)
            : groundedSources.slice(0, 2);

        return {
          id: `sig-live-${Date.now()}-${idx}`,
          title: safeString(item.title, 120) || 'Industry & Tooling Update',
          category: normalizedCategory,
          publishedLabel: safeString(item.publishedLabel, 40) || 'Recent Update',
          summary:
            safeString(item.summary, 420) ||
            'Recent technical update retrieved from live search.',
          whyItMatters:
            safeString(item.whyItMatters, 320) ||
            `Relevant to your ${track} preparation and portfolio positioning.`,
          actionPrompt:
            safeString(item.actionPrompt, 260) ||
            `How should I apply "${safeString(item.title, 80)}" to my CareerOS projects or skills?`,
          sources: cardSources,
        };
      });

      if (signals.length > 0) {
        if (signalsCache.size >= 40) {
          const oldestKey = signalsCache.keys().next().value;
          if (oldestKey) signalsCache.delete(oldestKey);
        }
        signalsCache.set(cacheKey, {
          expiresAt: Date.now() + SIGNALS_CACHE_TTL_MS,
          signals,
        });
      }

      res.json({ signals });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerOS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
