import {
  AI_PROVIDER_PRESETS,
  loadAdminConfig,
  resolveRuntimeApiKey,
} from './admin-auth.js';
import {
  applyAiCatalogPatch,
  KV_LOCK_KEY,
  loadLiveCatalog,
  resolveModelAlias,
  sanitizeBenchmarks,
  sanitizeModelEntry,
} from './catalog-store.js';

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';
const DEFAULT_CF_AI_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const LIVE_FEED_URLS = [
  {
    name: 'HuggingFace Trending Text-to-Video',
    url: 'https://huggingface.co/api/models?pipeline_tag=text-to-video&sort=trending&limit=10',
    kind: 'hf-json',
  },
  {
    name: 'HuggingFace Trending Image-to-Video',
    url: 'https://huggingface.co/api/models?pipeline_tag=image-to-video&sort=trending&limit=10',
    kind: 'hf-json',
  },
  {
    name: 'fal.ai Models Catalog',
    url: 'https://fal.ai/models',
    kind: 'html',
  },
  {
    name: 'Artificial Analysis Video Arena',
    url: 'https://artificialanalysis.ai/text-to-video/arena',
    kind: 'html',
  },
  {
    name: 'Reactor Platform',
    url: 'https://www.reactor.inc/',
    kind: 'html',
  },
  {
    name: 'MiniMax Platform',
    url: 'https://www.minimax.io/',
    kind: 'html',
  },
];

export function parseJsonLoose(input) {
  if (input && typeof input === 'object') {
    return input;
  }
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Empty AI response');

  const stripped = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf('{');
    const end = stripped.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(stripped.slice(start, end + 1));
    }
    throw new Error('Could not parse JSON from AI response');
  }
}

function extractWorkersAiPayload(resp) {
  if (!resp) return '';
  if (typeof resp === 'string') return resp;
  if (resp.response !== undefined && resp.response !== null) return resp.response;
  return resp?.choices?.[0]?.message?.content || '';
}

/**
 * Bounded stream reader so we never buffer huge web pages into Worker memory.
 */
async function readBoundedText(response, maxBytes = 48_000) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let out = '';
  try {
    while (bytes < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      out += decoder.decode(value, { stream: true });
    }
    out += decoder.decode();
  } finally {
    try {
      await reader.cancel();
    } catch {
      // ignore cancel errors
    }
  }
  return out;
}

function htmlToCompactText(html, maxChars = 2400) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

export function extractUrlsFromText(text, maxUrls = 2) {
  const matches = String(text || '').match(/https?:\/\/[^\s<>"'`]+/gi) || [];
  const out = [];
  const seen = new Set();
  for (const raw of matches) {
    const cleaned = raw.replace(/[),.;:!?\]}]+$/g, '');
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= maxUrls) break;
  }
  return out;
}

export function validatePublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, reason: 'URL inválida' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Solo se permiten URLs http/https' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'URL con credenciales no permitida' };
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    host.startsWith('[') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^0\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return { ok: false, reason: 'Host privado o local bloqueado por seguridad' };
  }
  return { ok: true, url: parsed.toString() };
}

export async function fetchUrlForAi(rawUrl) {
  const check = validatePublicUrl(rawUrl);
  if (!check.ok) {
    return { url: rawUrl, ok: false, error: check.reason, text: '', title: '', method: 'blocked' };
  }
  const targetUrl = check.url;

  try {
    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json,text/plain;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
    });

    if (res.ok) {
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawBody = await readBoundedText(res, contentType.includes('json') ? 120_000 : 700_000);
      const titleMatch = rawBody.match(/<title[^>]*>([^<]{1,180})<\/title>/i);
      const title = titleMatch ? htmlToCompactText(titleMatch[1], 140) : new URL(targetUrl).hostname;
      const text = contentType.includes('json') || contentType.includes('text/plain')
        ? rawBody.replace(/\s+/g, ' ').trim().slice(0, 9500)
        : htmlToCompactText(rawBody, 9500);

      if (text.length >= 300) {
        return {
          url: targetUrl,
          ok: true,
          status: res.status,
          title,
          chars_extracted: text.length,
          method: 'direct',
          text,
        };
      }
    }
  } catch {
    // Try reader fallback below
  }

  // Fallback for JS-only SPAs or strict bot headers
  try {
    const readerUrl = `https://r.jina.ai/${targetUrl}`;
    const res2 = await fetch(readerUrl, {
      headers: {
        'User-Agent': 'AgentMineModelsBot/1.0 (+https://models.agentmine.org)',
        Accept: 'text/plain',
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (res2.ok) {
      const mdText = (await readBoundedText(res2, 48_000)).trim().slice(0, 9500);
      if (mdText.length >= 120) {
        return {
          url: targetUrl,
          ok: true,
          status: res2.status,
          title: new URL(targetUrl).hostname,
          chars_extracted: mdText.length,
          method: 'reader_fallback',
          text: mdText,
        };
      }
    }
  } catch {
    // ignore fallback error
  }

  return {
    url: targetUrl,
    ok: false,
    error: 'No se pudo leer el contenido público de la URL (bloqueo anti-bot o timeout).',
    text: '',
    title: new URL(targetUrl).hostname,
    method: 'failed',
  };
}

async function fetchLiveWebDigests() {
  const digests = [];
  const sources = [];

  await Promise.all(
    LIVE_FEED_URLS.map(async (feed) => {
      try {
        const res = await fetch(feed.url, {
          headers: {
            'User-Agent': 'AgentMineModelsBot/1.0 (+https://models.agentmine.org)',
            Accept: feed.kind === 'hf-json' ? 'application/json' : 'text/html,application/xhtml+xml',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) return;
        const bodyText = await readBoundedText(res, feed.kind === 'hf-json' ? 36_000 : 48_000);

        if (feed.kind === 'hf-json') {
          const arr = JSON.parse(bodyText);
          if (Array.isArray(arr)) {
            const items = arr.slice(0, 10).map((m) => `${m.id} (likes=${m.likes ?? 0}, dl=${m.downloads ?? 0})`);
            digests.push(`[${feed.name} | ${feed.url}]\n${items.join('; ')}`);
            sources.push({ title: feed.name, url: feed.url });
          }
        } else {
          const compact = htmlToCompactText(bodyText, 2000);
          if (compact.length > 100) {
            digests.push(`[${feed.name} | ${feed.url}]\n${compact}`);
            sources.push({ title: feed.name, url: feed.url });
          }
        }
      } catch {
        // Ignore single source timeout/block; continue with other feeds
      }
    })
  );

  return { digests, sources };
}

function buildCompactCatalogSummary(models) {
  return models.map((m) => ({
    id: m.id,
    family: m.family,
    name: m.name,
    provider: m.provider,
    category: m.category,
    price_per_sec_usd: m.price_per_sec_usd,
    price_label: m.price_label,
    audio_mode: m.audio_mode,
    realtime: m.realtime,
    endpoint_ids: m.endpoint_ids || [],
    benchmarks: m.benchmarks
      ? {
          t2v: m.benchmarks.aa_video_t2v_elo,
          i2v: m.benchmarks.aa_video_i2v_elo,
          rank: m.benchmarks.rank_label,
        }
      : null,
  }));
}

function buildSyncPrompt({ models, mode, focus, today, webDigestsText }) {
  const modeGuidance =
    mode === 'benchmarks'
      ? 'Focus primarily on updating Artificial Analysis Video Arena T2V/I2V Elo scores, leaderboard ranks, and inference latency notes for existing and top video/audio models.'
      : mode === 'variants'
        ? 'Focus primarily on discovering missing model variants, distilled turbo/fast/max tiers, and new hosting providers (e.g. fal.ai, Reactor, WaveSpeed AI, Kie.ai, Replicate, MiniMax, Alibaba Wan, Kling, ByteDance Seedance, Google Veo, Runway, Luma).'
        : 'Perform a balanced update: discover important new video/voice/avatar/realtime models or variants (especially fast/turbo/max tiers across fal.ai, Reactor, WaveSpeed, MiniMax, Wan, Kling, Seedance, Veo, Runway, ElevenLabs), verify per-second USD pricing, and update Artificial Analysis Video Arena Elo benchmarks.';

  const focusBlock = focus ? `\nUser-requested research focus: "${focus}"\n` : '';
  const digestsBlock = webDigestsText
    ? `\nLIVE WEB SNAPSHOTS FETCHED RIGHT NOW:\n${webDigestsText}\n`
    : '';

  return `You are the autonomous catalog curator for AgentMine Models (https://models.agentmine.org), a Spanish-language live directory of AI Video, Voice/TTS, Avatar, Real-Time World Model, and Aggregator inference providers.

Today's date: ${today}.
Task mode: ${mode}.
${modeGuidance}
${focusBlock}
CURRENT CATALOG SUMMARY (JSON):
${JSON.stringify(buildCompactCatalogSummary(models))}
${digestsBlock}
STRICT RULES:
1. Only include REAL, verified providers, model variants, pricing, API endpoints, and benchmark numbers you are confident about from live web search / snapshots. Never invent fake models or fake Elo numbers; use null if an Elo score is unknown.
2. Distinguish distinct variants as separate entries when they have meaningfully different pricing, latency, or hosting providers (for example: minimax-h3-max, minimax-h3-max-turbo on fal.ai, reactor-fast-h3 on Reactor, etc.).
3. Do NOT duplicate an existing model ID with a slightly different slug — reuse existing IDs to update them, and create clean kebab-case IDs only for genuinely missing models/variants.
4. Write human-facing descriptions (price_label, audio_label, voice_control_label, references_summary, highlights, summary) in clear, concise Spanish.
5. Return ONLY a valid JSON object (no markdown fences, no prose before or after) matching this exact schema:
{
  "summary": "Resumen breve en español de los cambios verificados hoy",
  "upsert_models": [
    {
      "id": "kebab-case-id",
      "family": "family-slug",
      "name": "Nombre del modelo / variante",
      "provider": "Proveedor",
      "category": "video | avatar | voice | realtime | aggregator",
      "subcategory": "expressive_video | cinematic_video | streaming_video | multimodal_video | audio_driven_avatar | tts_voice_design | world_model | multi_model_gateway",
      "origin": "EE. UU. | China | Europa | Global",
      "url": "https://...",
      "price_per_sec_usd": 0.04,
      "price_label": "$0.025/s (480p) · $0.04/s (768p)",
      "billing_unit": "second | minute | session",
      "max_duration_sec": 15,
      "resolutions": ["480p", "768p", "1080p"],
      "aspect_ratios": ["9:16", "16:9", "1:1"],
      "realtime": false,
      "audio_mode": "native | audio_driven | voice_only | partial | silent",
      "audio_label": "Audio estéreo nativo",
      "voice_design": "audio_ref | external_tts | full_voice_design | prompt_only | none",
      "voice_control_label": "Descripción corta del control de voz/audio",
      "emotion_control": true,
      "lip_sync": true,
      "references_summary": "Resumen de entradas/referencias soportadas",
      "access_channels": ["fal.ai API"],
      "endpoint_ids": ["provider/model-slug"],
      "highlights": "Por qué destaca esta variante o proveedor",
      "benchmarks": {
        "aa_video_t2v_elo": 1200,
        "aa_video_i2v_elo": null,
        "rank_label": "Top Tier (AA Video Arena)",
        "speed_note": "Latencia o velocidad verificada",
        "source": "Artificial Analysis Video Arena",
        "verified_at": "${today}"
      },
      "tags": ["tag1", "tag2"],
      "sources": ["https://..."]
    }
  ],
  "benchmark_updates": [
    {
      "id": "existing-model-id",
      "benchmarks": {
        "aa_video_t2v_elo": 1175,
        "aa_video_i2v_elo": null,
        "rank_label": "#1 T2V (AA Video Arena)",
        "speed_note": "Nota de velocidad",
        "source": "Artificial Analysis Video Arena",
        "verified_at": "${today}"
      }
    }
  ]
}
Limit upsert_models to at most 6 high-impact additions or updates per run so responses stay fast and high-precision.`;
}

async function callGeminiProvider({ apiKey, model, prompt, useGoogleSearch = false, temperature = 0.15, timeoutMs = 45_000 }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { temperature },
  };
  if (useGoogleSearch) {
    body.tools = [{ google_search: {} }];
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'x-goog-api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Gemini HTTP ${resp.status}`);
  }

  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('\n')
    .trim();

  const groundingChunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = [];
  const seen = new Set();
  for (const chunk of groundingChunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title || uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title, url: uri });
    }
  }

  return {
    text,
    engine: `gemini:${model}${useGoogleSearch ? '+google_search' : ''}`,
    sources,
  };
}

async function callOpenAiCompatibleProvider({ endpoint, apiKey, model, systemPrompt, prompt, temperature = 0.15, maxTokens = 2600, timeoutMs = 40_000, providerLabel = 'openai', extraHeaders = {} }) {
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || `${providerLabel} HTTP ${resp.status}`);
  }
  const text = String(data?.choices?.[0]?.message?.content || '').trim();
  return {
    text,
    engine: `${providerLabel}:${model}`,
    sources: [],
  };
}

async function callAnthropicProvider({ apiKey, model, systemPrompt, prompt, temperature = 0.15, maxTokens = 2600, timeoutMs = 40_000 }) {
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      system: systemPrompt,
      messages: [{ role: 'user', content: prompt }],
      temperature,
      max_tokens: maxTokens,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Anthropic HTTP ${resp.status}`);
  }
  const text = (data?.content || [])
    .filter((b) => b?.type === 'text')
    .map((b) => b.text || '')
    .join('\n')
    .trim();
  return {
    text,
    engine: `anthropic:${model}`,
    sources: [],
  };
}

async function callWorkersAiProvider(env, { model, systemPrompt, prompt, maxTokens = 2600, temperature = 0.15 }) {
  if (!env?.AI) {
    throw new Error('Cloudflare Workers AI binding (env.AI) no está configurado');
  }
  const resolvedModel = model || env.CF_AI_MODEL || DEFAULT_CF_AI_MODEL;
  const resp = await env.AI.run(resolvedModel, {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
    ],
    max_tokens: maxTokens,
    temperature,
  });
  const text = String(extractWorkersAiPayload(resp) || '').trim();
  return {
    text,
    engine: `workers-ai:${resolvedModel}`,
    sources: [],
  };
}

async function invokePrivilegedProvider(env, config, { systemPrompt, prompt, useGoogleSearch = false, maxTokens = 2600, temperature = 0.15, timeoutMs = 40_000 }) {
  const provider = config.active_provider || 'workers-ai';
  const preset = AI_PROVIDER_PRESETS[provider] || AI_PROVIDER_PRESETS['workers-ai'];
  const model = config.active_model || preset.default_model;

  if (provider === 'gemini') {
    const keyInfo = await resolveRuntimeApiKey(env, 'GEMINI_API_KEY');
    if (!keyInfo.value) throw new Error('GEMINI_API_KEY no configurada');
    return callGeminiProvider({
      apiKey: keyInfo.value,
      model,
      prompt,
      useGoogleSearch: Boolean(useGoogleSearch && config.gemini_grounding_enabled),
      temperature,
      timeoutMs,
    });
  }

  if (provider === 'openai') {
    const keyInfo = await resolveRuntimeApiKey(env, 'OPENAI_API_KEY');
    if (!keyInfo.value) throw new Error('OPENAI_API_KEY no configurada');
    return callOpenAiCompatibleProvider({
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: keyInfo.value,
      model,
      systemPrompt,
      prompt,
      temperature,
      maxTokens,
      timeoutMs,
      providerLabel: 'openai',
    });
  }

  if (provider === 'openrouter') {
    const keyInfo = await resolveRuntimeApiKey(env, 'OPENROUTER_API_KEY');
    if (!keyInfo.value) throw new Error('OPENROUTER_API_KEY no configurada');
    return callOpenAiCompatibleProvider({
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: keyInfo.value,
      model,
      systemPrompt,
      prompt,
      temperature,
      maxTokens,
      timeoutMs,
      providerLabel: 'openrouter',
      extraHeaders: {
        'HTTP-Referer': 'https://models.agentmine.org',
        'X-Title': 'AgentMine Models',
      },
    });
  }

  if (provider === 'anthropic') {
    const keyInfo = await resolveRuntimeApiKey(env, 'ANTHROPIC_API_KEY');
    if (!keyInfo.value) throw new Error('ANTHROPIC_API_KEY no configurada');
    return callAnthropicProvider({
      apiKey: keyInfo.value,
      model,
      systemPrompt,
      prompt,
      temperature,
      maxTokens,
      timeoutMs,
    });
  }

  return callWorkersAiProvider(env, {
    model: config.cf_ai_model || model,
    systemPrompt,
    prompt,
    maxTokens,
    temperature,
  });
}

export async function runAiCatalogSync(env, { mode = 'full', focus = '', trigger = 'manual' } = {}) {
  const safeMode = ['full', 'benchmarks', 'variants'].includes(mode) ? mode : 'full';
  const today = new Date().toISOString().slice(0, 10);

  // Simple lock to avoid concurrent overlapping updates
  if (env?.CATALOG_KV) {
    const existingLock = await env.CATALOG_KV.get(KV_LOCK_KEY);
    if (existingLock) {
      return {
        skipped: true,
        reason: 'Ya hay una sincronización IA en curso. Intenta en unos segundos.',
      };
    }
    await env.CATALOG_KV.put(KV_LOCK_KEY, new Date().toISOString(), { expirationTtl: 120 });
  }

  try {
    const [live, config] = await Promise.all([
      loadLiveCatalog(env),
      loadAdminConfig(env),
    ]);
    const systemPrompt = 'You are a strict JSON API curator for an AI video/voice model directory. Output ONLY valid raw JSON with no markdown fences.';

    let result = null;
    let fallbackNote = null;

    if (config.active_provider === 'gemini') {
      const keyInfo = await resolveRuntimeApiKey(env, 'GEMINI_API_KEY');
      if (keyInfo.value) {
        try {
          const useSearch = Boolean(config.gemini_grounding_enabled);
          let webDigestsText = '';
          let feedSources = [];
          if (!useSearch) {
            const feeds = await fetchLiveWebDigests();
            webDigestsText = feeds.digests.join('\n\n');
            feedSources = feeds.sources;
          }
          const prompt = buildSyncPrompt({
            models: live.models,
            mode: safeMode,
            focus,
            today,
            webDigestsText,
          });
          const out = await callGeminiProvider({
            apiKey: keyInfo.value,
            model: config.active_model || config.gemini_model || DEFAULT_GEMINI_MODEL,
            prompt,
            useGoogleSearch: useSearch,
            temperature: 0.15,
            timeoutMs: 45_000,
          });
          result = {
            patch: parseJsonLoose(out.text),
            engine: out.engine,
            sources: out.sources.length ? out.sources : feedSources,
          };
        } catch (err) {
          fallbackNote = `Gemini fallback: ${String(err?.message || err)}`;
          console.error(JSON.stringify({ event: 'gemini_sync_failed', error: fallbackNote }));
        }
      } else {
        fallbackNote = 'GEMINI_API_KEY no configurada';
      }
    } else if (config.active_provider !== 'workers-ai') {
      try {
        const { digests, sources } = await fetchLiveWebDigests();
        const prompt = buildSyncPrompt({
          models: live.models,
          mode: safeMode,
          focus,
          today,
          webDigestsText: digests.join('\n\n'),
        });
        const out = await invokePrivilegedProvider(env, config, {
          systemPrompt,
          prompt,
          useGoogleSearch: false,
          maxTokens: 2800,
          temperature: 0.15,
          timeoutMs: 45_000,
        });
        result = {
          patch: parseJsonLoose(out.text),
          engine: `${out.engine}+live_feeds`,
          sources,
        };
      } catch (err) {
        fallbackNote = `${config.active_provider} fallback: ${String(err?.message || err)}`;
        console.error(JSON.stringify({ event: 'external_sync_failed', provider: config.active_provider, error: fallbackNote }));
      }
    }

    if (!result) {
      const { digests, sources } = await fetchLiveWebDigests();
      const prompt = buildSyncPrompt({
        models: live.models,
        mode: safeMode,
        focus,
        today,
        webDigestsText: digests.join('\n\n'),
      });
      const out = await callWorkersAiProvider(env, {
        model: config.cf_ai_model || DEFAULT_CF_AI_MODEL,
        systemPrompt,
        prompt,
        maxTokens: 2800,
        temperature: 0.15,
      });
      result = {
        patch: parseJsonLoose(out.text),
        engine: `${out.engine}+live_feeds${fallbackNote ? ' (fallback)' : ''}`,
        sources,
      };
    }

    const applied = await applyAiCatalogPatch(env, result.patch, {
      engine: result.engine,
      trigger,
      mode: safeMode,
      focus,
      sources: result.sources,
    });

    console.log(
      JSON.stringify({
        event: 'ai_catalog_sync_completed',
        engine: result.engine,
        trigger,
        mode: safeMode,
        added: applied.historyEntry.added.length,
        updated: applied.historyEntry.updated.length,
        total: applied.historyEntry.total_models,
      })
    );

    return {
      ok: true,
      ...applied.historyEntry,
    };
  } finally {
    if (env?.CATALOG_KV) {
      await env.CATALOG_KV.delete(KV_LOCK_KEY).catch(() => {});
    }
  }
}

/**
 * Interactive AI Catalog Advisor grounded on the live catalog (models, variants, prices, benchmarks).
 * Public requests strictly use Cloudflare Workers AI; authenticated Admin sessions may use configured external provider.
 */
export async function askCatalogAdvisor(env, question, catalog, { isAdmin = false } = {}) {
  const config = await loadAdminConfig(env);
  const compact = buildCompactCatalogSummary(catalog.models);
  const prompt = `Eres el Asesor IA integrado de AgentMine Models (https://models.agentmine.org).
Responde en español claro, directo y práctico basándote ÚNICAMENTE en este catálogo en vivo (actualizado ${catalog.updated_at}):
${JSON.stringify(compact)}

Pregunta del usuario: "${question}"

Devuelve SOLO un objeto JSON válido (sin bloques markdown) con:
{
  "answer": "Respuesta concisa (máximo 120 palabras) comparando variantes exactas, precios por segundo, costos estimados y benchmarks si aplican.",
  "recommended_ids": ["id-1", "id-2"]
}`;

  const systemPrompt = 'Responde SOLO con JSON válido sin markdown.';
  let rawText = '';
  let engine = '';

  if (isAdmin && config.active_provider !== 'workers-ai') {
    try {
      const out = await invokePrivilegedProvider(env, config, {
        systemPrompt,
        prompt,
        useGoogleSearch: false,
        maxTokens: 600,
        temperature: 0.2,
        timeoutMs: 20_000,
      });
      rawText = out.text;
      engine = out.engine;
    } catch {
      // fall through to Workers AI
    }
  }

  if (!rawText && env?.AI) {
    const out = await callWorkersAiProvider(env, {
      model: isAdmin ? config.cf_ai_model : config.public_chat_model,
      systemPrompt,
      prompt,
      maxTokens: 600,
      temperature: 0.2,
    });
    rawText = out.text;
    engine = out.engine;
  }

  if (!rawText) {
    throw new Error('No hay motor IA disponible en este entorno.');
  }

  const parsed = parseJsonLoose(rawText);
  const validIds = new Set(catalog.models.map((m) => m.id));
  const recommendedIds = Array.isArray(parsed.recommended_ids)
    ? parsed.recommended_ids.filter((id) => validIds.has(id)).slice(0, 4)
    : [];

  return {
    answer: String(parsed.answer || '').trim().slice(0, 1200),
    recommended_ids: recommendedIds,
    engine,
    catalog_updated_at: catalog.updated_at,
  };
}

/**
 * Full conversational AI curator: answers questions, reads any pasted URLs live,
 * and proposes structured catalog updates ready for 1-click apply.
 * Public requests strictly use Cloudflare Workers AI; Gemini + Search Grounding is reserved for Admin sessions.
 */
export async function chatWithCatalogAi(env, { message, history = [], catalog, isAdmin = false }) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = extractUrlsFromText(message, 2);
  const fetchedPages = urls.length ? await Promise.all(urls.map((u) => fetchUrlForAi(u))) : [];
  const successfulPages = fetchedPages.filter((p) => p.ok && p.text);

  const compactCatalog = buildCompactCatalogSummary(catalog.models);
  const safeHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((h) => ({
          role: h?.role === 'assistant' ? 'assistant' : 'user',
          text: String(h?.text || '').trim().slice(0, 500),
        }))
        .filter((h) => h.text)
    : [];

  const pagesBlock = successfulPages.length
    ? `\nCONTENIDO EXTRAÍDO EN VIVO DE LAS URLs ENVIADAS POR EL USUARIO:\n` +
      successfulPages
        .map((p) => `=== URL: ${p.url} (${p.title} | ${p.chars_extracted} chars) ===\n${p.text}`)
        .join('\n\n')
    : urls.length
      ? `\nNOTA: El usuario envió URL(s) (${urls.join(', ')}) pero no se pudieron descargar directamente.`
      : '';

  const historyBlock = safeHistory.length
    ? `\nHISTORIAL RECIENTE DE LA CONVERSACIÓN:\n${safeHistory.map((h) => `${h.role === 'assistant' ? 'IA' : 'Usuario'}: ${h.text}`).join('\n')}\n`
    : '';

  const prompt = `Eres la IA curadora integrada de AgentMine Models (https://models.agentmine.org), un directorio vivo de proveedores de inferencia IA (video generativo, avatares, voz/TTS, tiempo real/world models y agregadores).
Hoy es ${today}.

CATÁLOGO ACTUAL EN VIVO:
${JSON.stringify(compactCatalog)}
${historyBlock}${pagesBlock}
MENSAJE ACTUAL DEL USUARIO:
"${message}"

INSTRUCCIONES:
1. Responde siempre en español natural, directo y útil.
2. Si el usuario envió una URL y tienes su contenido extraído arriba:
   - Analiza con precisión si contiene modelos, variantes (ej. V1/V2/HD/Fast/Max/Turbo), precios reales (por segundo, por minuto o por crédito — calcula el equivalente aproximado en USD/segundo en price_per_sec_usd cuando sea posible), capacidades de audio/voz/emociones/lip-sync, integraciones API o benchmarks relevantes para AgentMine Models.
   - Compara contra el CATÁLOGO ACTUAL EN VIVO: indica claramente qué es nuevo, qué precio/dato cambió o si ya está actualizado.
   - Si encuentras datos relevantes nuevos o cambios que valga la pena guardar, rellena "proposed_patch" con entradas limpias y completas (máximo 5 entradas en upsert_models). Si NO hay nada nuevo ni relevante que cambiar, pon "proposed_patch": null.
3. Si el usuario NO envió URL y solo pregunta o compara modelos, responde usando el catálogo actual, incluye "recommended_ids" relevantes y pon "proposed_patch": null.
4. Nunca inventes precios ni Elo falsos; usa null si no aparecen en el contenido.

Devuelve ÚNICAMENTE un objeto JSON válido (sin markdown ni texto fuera del JSON):
{
  "reply": "Tu respuesta clara en español explicando hallazgos, precios, diferencias o recomendaciones.",
  "recommended_ids": ["id-existente-si-aplica"],
  "proposed_patch": null | {
    "summary": "Resumen breve del cambio propuesto (ej. Añadir Atmee V2 y V1 desde atmee.ai/pricing)",
    "upsert_models": [
      {
        "id": "kebab-case-id",
        "family": "family-slug",
        "name": "Nombre claro del modelo o variante",
        "provider": "Proveedor",
        "category": "video | avatar | voice | realtime | aggregator",
        "subcategory": "conversational_avatar | audio_driven_avatar | expressive_video | cinematic_video | streaming_video | multimodal_video | tts_voice_design | world_model | multi_model_gateway",
        "origin": "EE. UU. | China | Europa | Global",
        "url": "https://...",
        "price_per_sec_usd": 0.004,
        "price_label": "Etiqueta clara de precio en español",
        "billing_unit": "second | minute | session | credit",
        "max_duration_sec": 60,
        "resolutions": ["512x512", "720p"],
        "aspect_ratios": ["9:16", "16:9", "1:1"],
        "realtime": true,
        "audio_mode": "native | audio_driven | voice_only | partial | silent",
        "audio_label": "Resumen de audio",
        "voice_design": "full_voice_design | audio_ref | external_tts | prompt_only | none",
        "voice_control_label": "Control de voz y emociones",
        "emotion_control": true,
        "lip_sync": true,
        "references_summary": "Entradas y referencias soportadas",
        "access_channels": ["API", "SDK"],
        "endpoint_ids": ["provider/model-id"],
        "highlights": "Resumen de fortalezas y precios clave",
        "benchmarks": null,
        "tags": ["tag1", "tag2"],
        "sources": ["https://..."]
      }
    ],
    "benchmark_updates": []
  }
}`;

  const config = await loadAdminConfig(env);
  const systemPrompt = 'Eres un curador IA estricto de modelos de inferencia. Devuelve SOLO JSON válido sin bloques markdown.';
  let rawPayload = '';
  let engine = '';

  // Reserve Gemini + Search Grounding and external paid API providers strictly for authenticated Admin sessions
  if (isAdmin && config.active_provider !== 'workers-ai') {
    try {
      const wantSearch = Boolean(
        config.active_provider === 'gemini' &&
        config.gemini_grounding_enabled &&
        urls.length &&
        !successfulPages.length
      );
      const out = await invokePrivilegedProvider(env, config, {
        systemPrompt,
        prompt,
        useGoogleSearch: wantSearch,
        maxTokens: 2600,
        temperature: 0.15,
        timeoutMs: 35_000,
      });
      rawPayload = out.text;
      engine = out.engine;
    } catch {
      // fall through to Workers AI
    }
  }

  if (!rawPayload && env?.AI) {
    const out = await callWorkersAiProvider(env, {
      model: isAdmin ? config.cf_ai_model : config.public_chat_model,
      systemPrompt,
      prompt,
      maxTokens: 2600,
      temperature: 0.15,
    });
    rawPayload = out.text;
    engine = out.engine;
  }

  if (!rawPayload) {
    throw new Error('No hay motor IA disponible en este entorno.');
  }

  const parsed = parseJsonLoose(rawPayload);
  const existingMap = new Map(catalog.models.map((m) => [m.id, m]));
  const recommendedIds = Array.isArray(parsed.recommended_ids)
    ? parsed.recommended_ids.filter((id) => existingMap.has(id)).slice(0, 5)
    : [];

  // Sanitize proposed_patch so the UI preview and apply endpoint only see clean, valid entries
  let proposedPatch = null;
  if (parsed.proposed_patch && typeof parsed.proposed_patch === 'object') {
    const rawUpserts = Array.isArray(parsed.proposed_patch.upsert_models)
      ? parsed.proposed_patch.upsert_models.slice(0, 6)
      : [];
    const cleanUpserts = [];
    for (const item of rawUpserts) {
      const targetId = resolveModelAlias(item?.id);
      const existing = existingMap.get(targetId) || null;
      const mergedSources = [
        ...(Array.isArray(item?.sources) ? item.sources : []),
        ...successfulPages.map((p) => p.url),
      ];
      const clean = sanitizeModelEntry(
        {
          ...item,
          id: targetId || item?.id,
          url: item?.url || successfulPages[0]?.url || existing?.url,
          sources: mergedSources,
          managed_by: 'ai-sync',
          updated_at: today,
        },
        existing,
        today
      );
      if (clean) {
        cleanUpserts.push({
          ...clean,
          _action: existing ? 'update' : 'new',
        });
      }
    }

    const rawBenches = Array.isArray(parsed.proposed_patch.benchmark_updates)
      ? parsed.proposed_patch.benchmark_updates.slice(0, 10)
      : [];
    const cleanBenches = [];
    for (const bu of rawBenches) {
      const targetId = resolveModelAlias(bu?.id);
      if (!existingMap.has(targetId)) continue;
      const bench = sanitizeBenchmarks(bu?.benchmarks || bu, today);
      if (bench) cleanBenches.push({ id: targetId, benchmarks: bench });
    }

    if (cleanUpserts.length || cleanBenches.length) {
      proposedPatch = {
        summary: String(parsed.proposed_patch.summary || 'Actualización detectada desde URL').trim().slice(0, 320),
        upsert_models: cleanUpserts,
        benchmark_updates: cleanBenches,
      };
    }
  }

  return {
    reply: String(parsed.reply || '').trim().slice(0, 2400),
    recommended_ids: recommendedIds,
    proposed_patch: proposedPatch,
    fetched_urls: fetchedPages.map((p) => ({
      url: p.url,
      ok: p.ok,
      title: p.title,
      chars_extracted: p.chars_extracted || 0,
      method: p.method,
      error: p.error || null,
    })),
    engine,
    catalog_updated_at: catalog.updated_at,
  };
}

export async function applyChatProposalPatch(env, { patch, sources = [], trigger = 'chat_url_apply' }) {
  const cleanSources = Array.isArray(sources)
    ? sources.slice(0, 8).map((s) => (typeof s === 'string' ? { title: s, url: s } : s))
    : [];
  const applied = await applyAiCatalogPatch(env, patch, {
    engine: 'ai-chat-url-curator',
    trigger,
    mode: 'url_chat',
    focus: cleanSources.map((s) => s.url).join(', ').slice(0, 160),
    sources: cleanSources,
  });
  return {
    ok: true,
    ...applied.historyEntry,
  };
}
