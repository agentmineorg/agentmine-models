import {
  applyChatProposalPatch,
  askCatalogAdvisor,
  chatWithCatalogAi,
  runAiCatalogSync,
} from './ai-updater.js';
import {
  checkRateLimit,
  getBestElo,
  loadLiveCatalog,
  loadSyncHistory,
  resolveModelAlias,
  verifySecretToken,
} from './catalog-store.js';
import { renderHomeHtml } from './ui.js';

const CRON_SCHEDULE = '0 6 * * *';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Admin-Key',
};

function json(data, status = 200, cacheSeconds = 120) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-store',
      ...CORS_HEADERS,
    },
  });
}

function buildLlmsTxt(baseUrl, catalog) {
  const lines = [
    '# AgentMine Models — Self-Updating AI Inference Provider Directory',
    '> Live directory of AI video, voice/TTS, avatar, real-time world model, model variants, benchmarks, and aggregator inference APIs.',
    '> Automatically refreshed daily via integrated AI (Gemini Search Grounding + Cloudflare Workers AI).',
    '> Part of the AgentMine ecosystem (https://agentmine.org).',
    '',
    `Updated: ${catalog.updated_at}`,
    `Last AI Sync: ${catalog.last_sync_at || 'seed-baseline'}`,
    `Total entries: ${catalog.models.length}`,
    '',
    '## Endpoints',
    `- Interactive directory & AI Advisor: ${baseUrl}/`,
    `- Full JSON catalog: ${baseUrl}/api/models`,
    `- Filter by category: ${baseUrl}/api/models?category=video|avatar|voice|realtime|aggregator`,
    `- Filter by model family/variants: ${baseUrl}/api/models?family=minimax-h3`,
    `- Filter by audio support: ${baseUrl}/api/models?audio=native|audio_driven|voice_only|partial|silent`,
    `- Filter by benchmarks / real-time / emotion: ${baseUrl}/api/models?has_benchmark=true&sort=elo_desc`,
    `- Single model lookup (+ related variants): ${baseUrl}/api/models/<id>`,
    `- AI update changelog & verified sources: ${baseUrl}/api/changelog`,
    `- Live AI Advisor (POST JSON { "question": "..." }): ${baseUrl}/api/ask`,
    `- Live AI Chat + URL Reader (POST JSON { "message": "Revisa https://..." }): ${baseUrl}/api/chat`,
    `- Agent skill doc: ${baseUrl}/SKILL.md`,
    '',
    '## Indexed Models, Variants & Benchmarks',
  ];
  for (const m of catalog.models) {
    const eloParts = [];
    if (m.benchmarks?.aa_video_t2v_elo) eloParts.push(`T2V_Elo=${m.benchmarks.aa_video_t2v_elo}`);
    if (m.benchmarks?.aa_video_i2v_elo) eloParts.push(`I2V_Elo=${m.benchmarks.aa_video_i2v_elo}`);
    const benchStr = eloParts.length ? `, benchmarks=[${eloParts.join(' ')}]` : '';
    const epStr = m.endpoint_ids?.length ? `, endpoints=[${m.endpoint_ids.join(', ')}]` : '';
    lines.push(
      `- ${m.id} (${m.name} — ${m.provider}): family=${m.family || 'other'}, category=${m.category}, price=${m.price_label}, audio=${m.audio_mode}, realtime=${m.realtime}${benchStr}${epStr}, url=${m.url}`
    );
  }
  return lines.join('\n') + '\n';
}

function buildSkillMd(baseUrl, catalog) {
  return `---
name: agentmine-models
description: Query a self-updating live directory of AI video, audio/voice, avatar, real-time world models, provider variants (e.g. MiniMax H3 Max Turbo on fal.ai, FastH3 on Reactor), pricing per second, and Artificial Analysis Elo benchmarks.
---

# AgentMine Models API

Base URL: \`${baseUrl}\`
Catalog updated: \`${catalog.updated_at}\` (${catalog.models.length} models & variants)

## Query Catalog
\`\`\`bash
curl "${baseUrl}/api/models?family=minimax-h3"
curl "${baseUrl}/api/models?category=video&audio=native&sort=elo_desc"
\`\`\`

### Query Parameters
- \`category\`: \`video\` | \`avatar\` | \`voice\` | \`realtime\` | \`aggregator\`
- \`family\`: e.g. \`minimax-h3\`, \`alibaba-wan\`, \`magi\`, \`kling\`, \`seedance\`
- \`audio\`: \`native\` | \`audio_driven\` | \`voice_only\` | \`partial\` | \`silent\`
- \`emotion\`: \`true\`
- \`realtime\`: \`true\`
- \`has_benchmark\`: \`true\`
- \`sort\`: \`price_asc\` | \`elo_desc\` | \`dur_desc\` | \`name_asc\`
- \`q\`: free-text keyword search

## Ask Integrated AI Advisor
\`\`\`bash
curl -X POST "${baseUrl}/api/ask" \\
  -H "Content-Type: application/json" \\
  -d '{"question": "Compara MiniMax H3 Max Turbo vs H3 Max vs Reactor FastH3"}'
\`\`\`

## AI Auto-Update History
\`\`\`bash
curl "${baseUrl}/api/changelog"
\`\`\`

## Ecosystem
- Core platform: https://agentmine.org
- Flagship video app: https://shorts.agentmine.org
`;
}

function extractAdminToken(request) {
  const auth = request.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return (request.headers.get('X-Admin-Key') || '').trim();
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const { pathname } = url;
    const baseUrl = `${url.protocol}//${url.host}`;

    if (pathname === '/api/health' && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      const aiEngines = [];
      if (env?.GEMINI_API_KEY) aiEngines.push(`gemini:${env.GEMINI_MODEL || 'gemini-3.5-flash'}+google_search`);
      if (env?.AI) aiEngines.push(`workers-ai:${env.CF_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast'}`);

      return json(
        {
          ok: true,
          service: 'AgentMine Models Directory',
          updated_at: catalog.updated_at,
          last_sync_at: catalog.last_sync_at,
          last_sync_engine: catalog.last_sync_engine,
          catalog_source: catalog.source,
          count: catalog.models.length,
          kv_connected: Boolean(env?.CATALOG_KV),
          ai_engines: aiEngines,
          admin_sync_enabled: Boolean(env?.ADMIN_SECRET),
          cron_schedule: CRON_SCHEDULE,
        },
        200,
        30
      );
    }

    if (pathname === '/api/models' && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      const category = (url.searchParams.get('category') || '').trim().toLowerCase();
      const family = (url.searchParams.get('family') || '').trim().toLowerCase();
      const audio = (url.searchParams.get('audio') || '').trim().toLowerCase();
      const realtime = url.searchParams.get('realtime');
      const emotion = url.searchParams.get('emotion');
      const hasBenchmark = url.searchParams.get('has_benchmark');
      const sort = (url.searchParams.get('sort') || 'price_asc').trim().toLowerCase();
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();

      const results = catalog.models.filter((m) => {
        if (category && m.category !== category) return false;
        if (family && (m.family || '').toLowerCase() !== family) return false;
        if (audio && m.audio_mode !== audio) return false;
        if (realtime === 'true' && !m.realtime) return false;
        if (emotion === 'true' && !m.emotion_control) return false;
        if (hasBenchmark === 'true' && getBestElo(m) === null) return false;
        if (q) {
          const haystack = [
            m.id,
            m.family,
            m.name,
            m.provider,
            m.origin,
            m.audio_label,
            m.voice_control_label,
            m.highlights,
            m.references_summary,
            m.benchmarks?.rank_label,
            m.benchmarks?.speed_note,
            ...(m.endpoint_ids || []),
            ...(m.tags || []),
            ...(m.access_channels || []),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });

      results.sort((a, b) => {
        if (sort === 'elo_desc') {
          const ea = getBestElo(a) ?? -1;
          const eb = getBestElo(b) ?? -1;
          if (eb !== ea) return eb - ea;
          return (a.price_per_sec_usd ?? 999) - (b.price_per_sec_usd ?? 999);
        }
        if (sort === 'dur_desc') return (b.max_duration_sec || 0) - (a.max_duration_sec || 0);
        if (sort === 'name_asc') return a.name.localeCompare(b.name);
        return (a.price_per_sec_usd ?? 999) - (b.price_per_sec_usd ?? 999);
      });

      return json({
        updated_at: catalog.updated_at,
        last_sync_at: catalog.last_sync_at,
        last_sync_engine: catalog.last_sync_engine,
        count: results.length,
        models: results,
      });
    }

    const singleMatch = pathname.match(/^\/api\/models\/([^/]+)$/);
    if (singleMatch && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      const rawId = decodeURIComponent(singleMatch[1]);
      const resolvedId = resolveModelAlias(rawId);
      const found = catalog.models.find((m) => m.id === resolvedId || m.id === rawId);
      if (!found) return json({ error: 'Model not found', id: rawId }, 404, 30);

      const relatedVariants = found.family
        ? catalog.models.filter((m) => m.family === found.family && m.id !== found.id)
        : [];

      return json({
        updated_at: catalog.updated_at,
        model: found,
        related_variants: relatedVariants,
      });
    }

    if (pathname === '/api/changelog' && request.method === 'GET') {
      const [catalog, history] = await Promise.all([
        loadLiveCatalog(env),
        loadSyncHistory(env),
      ]);
      return json(
        {
          updated_at: catalog.updated_at,
          last_sync_at: catalog.last_sync_at,
          last_sync_engine: catalog.last_sync_engine,
          last_sync_summary: catalog.last_sync_summary,
          cron_schedule: CRON_SCHEDULE,
          history,
        },
        200,
        60
      );
    }

    if (pathname === '/api/ask' && request.method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'JSON inválido' }, 400, 0);
      }

      const question = String(body?.question || '').trim();
      if (!question || question.length < 3) {
        return json({ error: 'Escribe una pregunta más específica.' }, 400, 0);
      }
      if (question.length > 400) {
        return json({ error: 'La pregunta no puede superar 400 caracteres.' }, 400, 0);
      }

      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const rl = await checkRateLimit(env, `ask:${ip}`, 25);
      if (!rl.allowed) {
        return json({ error: 'Límite horario alcanzado para el Asesor IA. Intenta más tarde.' }, 429, 0);
      }

      try {
        const catalog = await loadLiveCatalog(env);
        const answer = await askCatalogAdvisor(env, question, catalog);
        return json({ ok: true, ...answer, remaining_hourly: rl.remaining }, 200, 0);
      } catch (err) {
        console.error(JSON.stringify({ event: 'ask_advisor_error', error: String(err?.message || err) }));
        return json({ error: 'No se pudo consultar el Asesor IA en este momento.' }, 502, 0);
      }
    }

    if (pathname === '/api/chat' && request.method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'JSON inválido' }, 400, 0);
      }

      const message = String(body?.message || '').trim();
      if (!message || message.length < 2) {
        return json({ error: 'Escribe un mensaje o pega una URL para analizar.' }, 400, 0);
      }
      if (message.length > 900) {
        return json({ error: 'El mensaje no puede superar 900 caracteres.' }, 400, 0);
      }

      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const rl = await checkRateLimit(env, `chat:${ip}`, 25);
      if (!rl.allowed) {
        return json({ error: 'Límite horario alcanzado para el chat IA. Intenta más tarde.' }, 429, 0);
      }

      try {
        const catalog = await loadLiveCatalog(env);
        const result = await chatWithCatalogAi(env, {
          message,
          history: Array.isArray(body?.history) ? body.history : [],
          catalog,
        });
        return json({ ok: true, ...result, remaining_hourly: rl.remaining }, 200, 0);
      } catch (err) {
        console.error(JSON.stringify({ event: 'chat_ai_error', error: String(err?.message || err) }));
        return json({ error: `No se pudo procesar tu mensaje con IA: ${String(err?.message || err)}` }, 502, 0);
      }
    }

    if (pathname === '/api/admin/apply-patch' && request.method === 'POST') {
      if (!env?.ADMIN_SECRET) {
        return json(
          {
            error:
              'ADMIN_SECRET no está configurado en el Worker. Agrégalo en Cloudflare Workers → Settings → Variables & Secrets para aplicar cambios desde el chat (también puedes copiar el JSON propuesto).',
          },
          503,
          0
        );
      }

      const provided = extractAdminToken(request);
      const valid = await verifySecretToken(provided, env.ADMIN_SECRET);
      if (!valid) {
        return json({ error: 'No autorizado. Clave de administrador inválida.' }, 401, 0);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'JSON inválido' }, 400, 0);
      }

      const patch = body?.patch;
      if (!patch || typeof patch !== 'object') {
        return json({ error: 'Falta el objeto patch a aplicar.' }, 400, 0);
      }

      try {
        const result = await applyChatProposalPatch(env, {
          patch,
          sources: Array.isArray(body?.sources) ? body.sources : [],
          trigger: 'chat_url_apply',
        });
        return json(result, 200, 0);
      } catch (err) {
        console.error(JSON.stringify({ event: 'apply_patch_error', error: String(err?.message || err) }));
        return json({ error: `No se pudo aplicar el cambio: ${String(err?.message || err)}` }, 502, 0);
      }
    }

    if (pathname === '/api/admin/sync' && request.method === 'POST') {
      if (!env?.ADMIN_SECRET) {
        return json(
          {
            error:
              'ADMIN_SECRET no está configurado en el Worker. Configúralo con wrangler secret put ADMIN_SECRET (el Cron diario automático ya está activo).',
          },
          503,
          0
        );
      }

      const provided = extractAdminToken(request);
      const valid = await verifySecretToken(provided, env.ADMIN_SECRET);
      if (!valid) {
        return json({ error: 'No autorizado. Clave de administrador inválida.' }, 401, 0);
      }

      let body = {};
      try {
        body = await request.json();
      } catch {
        body = {};
      }

      const mode = String(body?.mode || 'full').trim().toLowerCase();
      const focus = String(body?.focus || '').trim().slice(0, 180);

      try {
        const result = await runAiCatalogSync(env, { mode, focus, trigger: 'admin_api' });
        if (result.skipped) {
          return json({ ok: false, ...result }, 409, 0);
        }
        return json(result, 200, 0);
      } catch (err) {
        console.error(JSON.stringify({ event: 'admin_sync_error', error: String(err?.message || err) }));
        return json({ error: `Falló la sincronización IA: ${String(err?.message || err)}` }, 502, 0);
      }
    }

    if (pathname === '/llms.txt' && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      return new Response(buildLlmsTxt(baseUrl, catalog), {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          ...CORS_HEADERS,
        },
      });
    }

    if (pathname === '/SKILL.md' && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      return new Response(buildSkillMd(baseUrl, catalog), {
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
          ...CORS_HEADERS,
        },
      });
    }

    if ((pathname === '/' || pathname === '/index.html') && request.method === 'GET') {
      const [catalog, history] = await Promise.all([
        loadLiveCatalog(env),
        loadSyncHistory(env),
      ]);
      const aiEngines = [];
      if (env?.GEMINI_API_KEY) aiEngines.push('Gemini Search Grounding');
      if (env?.AI) aiEngines.push('Cloudflare Workers AI');

      return new Response(
        renderHomeHtml({
          catalog,
          history,
          meta: {
            cronSchedule: CRON_SCHEDULE,
            aiEngines,
            adminSyncEnabled: Boolean(env?.ADMIN_SECRET),
          },
        }),
        {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=60',
          },
        }
      );
    }

    return new Response('Not Found', { status: 404 });
  },

  async scheduled(controller, env, ctx) {
    console.log(JSON.stringify({ event: 'cron_triggered', cron: controller.cron, scheduledTime: controller.scheduledTime }));
    ctx.waitUntil(
      runAiCatalogSync(env, {
        mode: 'full',
        trigger: `cron:${controller.cron || CRON_SCHEDULE}`,
      }).catch((err) => {
        console.error(JSON.stringify({ event: 'cron_sync_failed', error: String(err?.message || err) }));
      })
    );
  },
};
