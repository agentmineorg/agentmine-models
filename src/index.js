import {
  authenticateAdminRequest,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createSessionToken,
  deleteEncryptedApiKey,
  getMaskedApiKeysStatus,
  loadAdminConfig,
  saveAdminConfig,
  saveEncryptedApiKey,
} from './admin-auth.js';
import { renderAdminHtml } from './admin-ui.js';
import {
  applyChatProposalPatch,
  askCatalogAdvisor,
  chatWithCatalogAi,
  runAiCatalogSync,
} from './ai-updater.js';
import {
  approveAdminModel,
  checkRateLimit,
  deleteAdminModel,
  getBestElo,
  loadLiveCatalog,
  loadSyncHistory,
  resolveModelAlias,
  restoreSeedModel,
  upsertAdminModel,
  verifySecretToken,
} from './catalog-store.js';
import { renderHomeHtml } from './ui.js';

const CRON_SCHEDULE = '0 6 * * *';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Admin-Key',
};

const ADMIN_SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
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

function adminJson(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...ADMIN_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function requireAdminAuthResponse(auth) {
  if (!auth.configured) {
    return adminJson(
      {
        error:
          'ADMIN_SECRET no está configurado en el Worker. Configúralo con `wrangler secret put ADMIN_SECRET` o en Cloudflare Workers → Settings → Variables & Secrets.',
        code: 'admin_not_configured',
      },
      503
    );
  }
  if (!auth.authenticated) {
    return adminJson(
      {
        error: auth.csrf_rejected
          ? 'Origen de solicitud no autorizado.'
          : 'No autorizado. Inicia sesión en /admin o envía una clave admin válida.',
        code: 'unauthorized',
      },
      401
    );
  }
  return null;
}

function buildCompareSummary(catalog, { category = '', audio = '', maxPrice = null, limit = 8 } = {}) {
  const models = Array.isArray(catalog.models) ? catalog.models : [];
  const cap = Math.min(Math.max(1, Number(limit) || 8), 30);

  const toEntry = (m) => {
    const elo = getBestElo(m);
    const price = typeof m.price_per_sec_usd === 'number' && Number.isFinite(m.price_per_sec_usd)
      ? m.price_per_sec_usd
      : null;
    const valueScore = elo !== null && price !== null && price > 0
      ? Math.round((elo / (price * 100)) * 10) / 10
      : null;
    return {
      id: m.id,
      family: m.family || null,
      name: m.name,
      provider: m.provider,
      category: m.category,
      price_per_sec_usd: price,
      price_label: m.price_label,
      cost_10s_usd: price !== null ? Math.round(price * 10 * 10000) / 10000 : null,
      audio_mode: m.audio_mode,
      realtime: Boolean(m.realtime),
      max_duration_sec: m.max_duration_sec || null,
      resolutions: m.resolutions || [],
      elo,
      value_score: valueScore,
      endpoint_ids: m.endpoint_ids || [],
      url: m.url,
      outbound_url: m.affiliate_url || m.url,
      updated_at: m.updated_at || catalog.updated_at,
    };
  };

  const filtered = models.filter((m) => {
    if (category && m.category !== category) return false;
    if (audio && m.audio_mode !== audio) return false;
    if (maxPrice !== null && (typeof m.price_per_sec_usd !== 'number' || m.price_per_sec_usd > maxPrice)) {
      return false;
    }
    return true;
  });

  const priced = (list) =>
    list
      .filter((m) => typeof m.price_per_sec_usd === 'number' && Number.isFinite(m.price_per_sec_usd))
      .sort((a, b) => a.price_per_sec_usd - b.price_per_sec_usd);

  const cheapestVideo = priced(models.filter((m) => m.category === 'video')).slice(0, cap).map(toEntry);
  const cheapestNativeAudio = priced(models.filter((m) => m.category === 'video' && m.audio_mode === 'native'))
    .slice(0, cap)
    .map(toEntry);
  const bestElo = models
    .filter((m) => getBestElo(m) !== null)
    .sort((a, b) => (getBestElo(b) ?? 0) - (getBestElo(a) ?? 0))
    .slice(0, cap)
    .map(toEntry);
  const bestEloPerDollar = models
    .map(toEntry)
    .filter((e) => e.value_score !== null)
    .sort((a, b) => (b.value_score ?? 0) - (a.value_score ?? 0))
    .slice(0, cap);
  const fastestRealtime = priced(models.filter((m) => m.realtime || m.category === 'realtime'))
    .slice(0, cap)
    .map(toEntry);
  const bestAvatar = priced(models.filter((m) => m.category === 'avatar')).slice(0, cap).map(toEntry);
  const bestVoice = priced(models.filter((m) => m.category === 'voice')).slice(0, cap).map(toEntry);

  const routingFeed = priced(filtered).map(toEntry);

  return {
    updated_at: catalog.updated_at,
    last_sync_at: catalog.last_sync_at,
    last_sync_engine: catalog.last_sync_engine,
    total_catalog_models: models.length,
    filters: {
      category: category || null,
      audio: audio || null,
      max_price_per_sec_usd: maxPrice,
    },
    picks: {
      cheapest_video: cheapestVideo[0] || null,
      cheapest_native_audio: cheapestNativeAudio[0] || null,
      top_elo: bestElo[0] || null,
      best_elo_per_dollar: bestEloPerDollar[0] || null,
      cheapest_realtime: fastestRealtime[0] || null,
    },
    leaderboards: {
      cheapest_video: cheapestVideo,
      cheapest_native_audio: cheapestNativeAudio,
      top_elo: bestElo,
      best_elo_per_dollar: bestEloPerDollar,
      realtime: fastestRealtime,
      avatar: bestAvatar,
      voice: bestVoice,
    },
    routing_feed: routingFeed,
  };
}

function buildLlmsTxt(baseUrl, catalog) {
  const lines = [
    '# AgentMine Models — Self-Updating AI Inference Provider Directory (EN / ES)',
    '> Live directory of AI video, voice/TTS, avatar, real-time world model, model variants, $/second pricing, benchmarks, and aggregator inference APIs.',
    '> Automatically refreshed daily via integrated AI (Gemini Search Grounding + Cloudflare Workers AI).',
    '> Part of the AgentMine ecosystem (https://agentmine.org).',
    '',
    `Updated: ${catalog.updated_at}`,
    `Last AI Sync: ${catalog.last_sync_at || 'seed-baseline'}`,
    `Total entries: ${catalog.models.length}`,
    '',
    '## Endpoints',
    `- Interactive directory (ES / EN): ${baseUrl}/ | ${baseUrl}/?lang=en`,
    `- Full JSON catalog: ${baseUrl}/api/models`,
    `- Live $/second & Elo comparison + agent routing feed: ${baseUrl}/api/compare`,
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
    '## AgentMine Ecosystem',
    '- Core PoUW protocol: https://agentmine.org',
    '- Flagship video production studio: https://shorts.agentmine.org',
    '- Authenticated Web-to-MCP Bridge (open-source): https://github.com/agentmineorg/agentmine-browser-bridge',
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

## Live $/Second & Value Comparison (Agent Routing Feed)
\`\`\`bash
curl "${baseUrl}/api/compare?category=video&audio=native&max_price=0.10"
\`\`\`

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
- Authenticated Web-to-MCP Bridge: https://github.com/agentmineorg/agentmine-browser-bridge
`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const baseUrl = `${url.protocol}//${url.host}`;

    if (request.method === 'OPTIONS') {
      if (pathname.startsWith('/api/admin/')) {
        return new Response(null, { status: 204, headers: ADMIN_SECURITY_HEADERS });
      }
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // =========================================================================
    // Public Health & Catalog Read APIs
    // =========================================================================

    if (pathname === '/api/health' && request.method === 'GET') {
      const [catalog, config] = await Promise.all([
        loadLiveCatalog(env),
        loadAdminConfig(env),
      ]);
      const aiEngines = [];
      if (env?.AI) aiEngines.push(`workers-ai:${config.public_chat_model || '@cf/meta/llama-3.3-70b-instruct-fp8-fast'}`);
      if (config.active_provider && config.active_provider !== 'workers-ai') {
        aiEngines.push(`${config.active_provider}:${config.active_model} (admin/cron)`);
      }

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
          public_chat_enabled: Boolean(config.public_chat_enabled),
          public_chat_provider: 'workers-ai',
          admin_sync_enabled: Boolean(env?.ADMIN_SECRET),
          admin_panel: '/admin',
          cron_enabled: Boolean(config.cron_enabled),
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

    if (pathname === '/api/compare' && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      const category = (url.searchParams.get('category') || '').trim().toLowerCase();
      const audio = (url.searchParams.get('audio') || '').trim().toLowerCase();
      const maxPriceRaw = url.searchParams.get('max_price');
      const maxPrice = maxPriceRaw !== null && maxPriceRaw !== '' && Number.isFinite(Number(maxPriceRaw))
        ? Number(maxPriceRaw)
        : null;
      const limit = Number(url.searchParams.get('limit') || 8);
      return json(
        buildCompareSummary(catalog, { category, audio, maxPrice, limit }),
        200,
        120
      );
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

    // =========================================================================
    // Public AI Advisor & Chat (Cloudflare Workers AI + IP Rate Limit)
    // Authenticated Admin sessions may use configured external provider/grounding
    // =========================================================================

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

      const [adminAuth, config] = await Promise.all([
        authenticateAdminRequest(request, env),
        loadAdminConfig(env),
      ]);

      if (!config.public_chat_enabled && !adminAuth.authenticated) {
        return json({ error: 'El Asesor IA público está pausado temporalmente por el administrador.' }, 503, 0);
      }

      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const maxPerHour = config.public_chat_rate_limit_per_hour || 25;
      const rl = adminAuth.authenticated
        ? { allowed: true, remaining: maxPerHour }
        : await checkRateLimit(env, `ask:${ip}`, maxPerHour);
      if (!rl.allowed) {
        return json({ error: 'Límite horario alcanzado para el Asesor IA. Intenta más tarde.' }, 429, 0);
      }

      try {
        const catalog = await loadLiveCatalog(env);
        const answer = await askCatalogAdvisor(env, question, catalog, {
          isAdmin: adminAuth.authenticated,
        });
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

      const [adminAuth, config] = await Promise.all([
        authenticateAdminRequest(request, env),
        loadAdminConfig(env),
      ]);

      if (!config.public_chat_enabled && !adminAuth.authenticated) {
        return json({ error: 'El chat IA público está pausado temporalmente por el administrador.' }, 503, 0);
      }

      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const maxPerHour = config.public_chat_rate_limit_per_hour || 25;
      const rl = adminAuth.authenticated
        ? { allowed: true, remaining: maxPerHour }
        : await checkRateLimit(env, `chat:${ip}`, maxPerHour);
      if (!rl.allowed) {
        return json({ error: 'Límite horario alcanzado para el chat IA. Intenta más tarde.' }, 429, 0);
      }

      try {
        const catalog = await loadLiveCatalog(env);
        const result = await chatWithCatalogAi(env, {
          message,
          history: Array.isArray(body?.history) ? body.history : [],
          catalog,
          isAdmin: adminAuth.authenticated,
        });
        return json({ ok: true, ...result, remaining_hourly: rl.remaining }, 200, 0);
      } catch (err) {
        console.error(JSON.stringify({ event: 'chat_ai_error', error: String(err?.message || err) }));
        return json({ error: `No se pudo procesar tu mensaje con IA: ${String(err?.message || err)}` }, 502, 0);
      }
    }

    // =========================================================================
    // Admin Auth Endpoints (Option A: Signed HttpOnly; Secure; SameSite=Strict Cookie)
    // =========================================================================

    if (pathname === '/api/admin/session' && request.method === 'GET') {
      const auth = await authenticateAdminRequest(request, env);
      return adminJson({
        configured: auth.configured,
        authenticated: auth.authenticated,
        auth_method: auth.method,
        expires_at: auth.expires_at,
        setup_instructions: auth.configured
          ? null
          : 'Ejecuta `wrangler secret put ADMIN_SECRET` o agrégalo en Cloudflare Workers → Settings → Variables and Secrets.',
      });
    }

    if (pathname === '/api/admin/login' && request.method === 'POST') {
      if (!env?.ADMIN_SECRET) {
        return adminJson(
          {
            error: 'ADMIN_SECRET no está configurado en el Worker. Agrégalo con `wrangler secret put ADMIN_SECRET`.',
            code: 'admin_not_configured',
          },
          503
        );
      }

      const ip = request.headers.get('CF-Connecting-IP') || 'anon';
      const rl = await checkRateLimit(env, `admin_login:${ip}`, 12);
      if (!rl.allowed) {
        return adminJson(
          { error: 'Demasiados intentos de inicio de sesión. Intenta nuevamente en una hora.' },
          429
        );
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      const password = String(body?.password || '').trim();
      const valid = await verifySecretToken(password, env.ADMIN_SECRET);
      if (!valid) {
        return adminJson({ error: 'Clave de administrador incorrecta.' }, 401);
      }

      const { token, expiresAt } = await createSessionToken(env.ADMIN_SECRET);
      return adminJson(
        {
          ok: true,
          authenticated: true,
          expires_at: expiresAt,
        },
        200,
        {
          'Set-Cookie': buildSessionCookieHeader(token),
        }
      );
    }

    if (pathname === '/api/admin/logout' && request.method === 'POST') {
      return adminJson(
        { ok: true, authenticated: false },
        200,
        {
          'Set-Cookie': buildClearSessionCookieHeader(),
        }
      );
    }

    // =========================================================================
    // Authenticated Admin Panel APIs
    // =========================================================================

    if (pathname === '/api/admin/overview' && request.method === 'GET') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      const [config, keys, catalog, history] = await Promise.all([
        loadAdminConfig(env),
        getMaskedApiKeysStatus(env),
        loadLiveCatalog(env, { includeUnpublished: true }),
        loadSyncHistory(env),
      ]);

      const verifiedCount = catalog.models.filter((m) => m.review_status !== 'pending').length;
      const pendingCount = catalog.models.filter((m) => m.review_status === 'pending').length;
      const hiddenCount = catalog.models.filter((m) => m.published === false).length;

      return adminJson({
        ok: true,
        config,
        keys,
        catalog_stats: {
          total: catalog.models.length,
          verified: verifiedCount,
          pending: pendingCount,
          hidden: hiddenCount,
          deleted_seed_count: (catalog.deleted_seed_ids || []).length,
          updated_at: catalog.updated_at,
          last_sync_at: catalog.last_sync_at,
          last_sync_engine: catalog.last_sync_engine,
          last_sync_summary: catalog.last_sync_summary,
        },
        models: catalog.models,
        deleted_seed_ids: catalog.deleted_seed_ids || [],
        history,
        runtime: {
          kv_connected: Boolean(env?.CATALOG_KV),
          workers_ai_bound: Boolean(env?.AI),
          cron_schedule: CRON_SCHEDULE,
        },
      });
    }

    if (pathname === '/api/admin/config' && request.method === 'PUT') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      try {
        const config = await saveAdminConfig(env, body);
        return adminJson({ ok: true, config });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 400);
      }
    }

    if (pathname === '/api/admin/keys' && request.method === 'POST') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      try {
        const keyName = String(body?.key_name || '').trim().toUpperCase();
        const value = String(body?.value || '');
        const status = await saveEncryptedApiKey(env, keyName, value);
        return adminJson({ ok: true, key_name: keyName, status });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 400);
      }
    }

    const keyDeleteMatch = pathname.match(/^\/api\/admin\/keys\/([A-Z0-9_]+)$/);
    if (keyDeleteMatch && request.method === 'DELETE') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      try {
        const keyName = decodeURIComponent(keyDeleteMatch[1]);
        const status = await deleteEncryptedApiKey(env, keyName);
        return adminJson({ ok: true, key_name: keyName, status });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 400);
      }
    }

    if (pathname === '/api/admin/logs' && request.method === 'GET') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      const history = await loadSyncHistory(env);
      return adminJson({ ok: true, history });
    }

    if (pathname === '/api/admin/models' && request.method === 'GET') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      const catalog = await loadLiveCatalog(env, { includeUnpublished: true });
      return adminJson({
        ok: true,
        updated_at: catalog.updated_at,
        count: catalog.models.length,
        models: catalog.models,
        deleted_seed_ids: catalog.deleted_seed_ids || [],
      });
    }

    if (pathname === '/api/admin/models' && request.method === 'POST') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      try {
        const res = await upsertAdminModel(env, body, { isNew: true });
        return adminJson({ ok: true, ...res }, 201);
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 400);
      }
    }

    if (pathname === '/api/admin/models/restore-seed' && request.method === 'POST') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      try {
        const res = await restoreSeedModel(env, String(body?.id || '').trim());
        return adminJson({ ok: true, ...res });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 400);
      }
    }

    const approveModelMatch = pathname.match(/^\/api\/admin\/models\/([^/]+)\/approve$/);
    if (approveModelMatch && request.method === 'POST') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      try {
        const modelId = decodeURIComponent(approveModelMatch[1]);
        const res = await approveAdminModel(env, modelId);
        return adminJson({ ok: true, ...res });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 404);
      }
    }

    const adminModelMatch = pathname.match(/^\/api\/admin\/models\/([^/]+)$/);
    if (adminModelMatch && request.method === 'PUT') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      try {
        const modelId = decodeURIComponent(adminModelMatch[1]);
        const res = await upsertAdminModel(env, body, { isNew: false, existingId: modelId });
        return adminJson({ ok: true, ...res });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 400);
      }
    }

    if (adminModelMatch && request.method === 'DELETE') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      try {
        const modelId = decodeURIComponent(adminModelMatch[1]);
        const res = await deleteAdminModel(env, modelId);
        return adminJson({ ok: true, ...res });
      } catch (err) {
        return adminJson({ error: String(err?.message || err) }, 404);
      }
    }

    if (pathname === '/api/admin/apply-patch' && request.method === 'POST') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

      let body;
      try {
        body = await request.json();
      } catch {
        return adminJson({ error: 'JSON inválido' }, 400);
      }

      const patch = body?.patch;
      if (!patch || typeof patch !== 'object') {
        return adminJson({ error: 'Falta el objeto patch a aplicar.' }, 400);
      }

      try {
        const result = await applyChatProposalPatch(env, {
          patch,
          sources: Array.isArray(body?.sources) ? body.sources : [],
          trigger: 'chat_url_apply',
        });
        return adminJson(result, 200);
      } catch (err) {
        console.error(JSON.stringify({ event: 'apply_patch_error', error: String(err?.message || err) }));
        return adminJson({ error: `No se pudo aplicar el cambio: ${String(err?.message || err)}` }, 502);
      }
    }

    if (pathname === '/api/admin/sync' && request.method === 'POST') {
      const auth = await authenticateAdminRequest(request, env);
      const denied = requireAdminAuthResponse(auth);
      if (denied) return denied;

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
          return adminJson({ ok: false, ...result }, 409);
        }
        return adminJson(result, 200);
      } catch (err) {
        console.error(JSON.stringify({ event: 'admin_sync_error', error: String(err?.message || err) }));
        return adminJson({ error: `Falló la sincronización IA: ${String(err?.message || err)}` }, 502);
      }
    }

    // =========================================================================
    // Admin HTML UI (/admin)
    // =========================================================================

    if ((pathname === '/admin' || pathname === '/admin/') && request.method === 'GET') {
      const [auth, catalog] = await Promise.all([
        authenticateAdminRequest(request, env),
        loadLiveCatalog(env),
      ]);

      return new Response(
        renderAdminHtml({
          initialSession: {
            configured: auth.configured,
            authenticated: auth.authenticated,
            expires_at: auth.expires_at,
          },
          runtimeInfo: {
            kv_connected: Boolean(env?.CATALOG_KV),
            workers_ai_bound: Boolean(env?.AI),
            cron_schedule: CRON_SCHEDULE,
            catalog_count: catalog.models.length,
          },
        }),
        {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            ...ADMIN_SECURITY_HEADERS,
          },
        }
      );
    }

    // =========================================================================
    // Public Discovery & Homepage Routes
    // =========================================================================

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

    if (pathname === '/favicon.ico' && request.method === 'GET') {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#25f4ee"/><stop offset="1" stop-color="#fe2c55"/></linearGradient></defs><rect width="32" height="32" rx="8" fill="url(#g)"/><text x="16" y="22" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="18" fill="#070910">M</text></svg>`;
      return new Response(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    if (pathname === '/robots.txt' && request.method === 'GET') {
      const txt = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/admin/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n') + '\n';
      return new Response(txt, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if (pathname === '/sitemap.xml' && request.method === 'GET') {
      const catalog = await loadLiveCatalog(env);
      const lastmod = catalog.updated_at || new Date().toISOString().slice(0, 10);
      const urls = [
        `${baseUrl}/`,
        `${baseUrl}/?lang=en`,
        `${baseUrl}/llms.txt`,
        `${baseUrl}/SKILL.md`,
        `${baseUrl}/api/compare`,
      ];
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${u}</loc><lastmod>${lastmod}</lastmod><changefreq>daily</changefreq></url>`)
        .join('\n')}\n</urlset>\n`;
      return new Response(xml, {
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if ((pathname === '/' || pathname === '/index.html') && request.method === 'GET') {
      const [catalog, history, config] = await Promise.all([
        loadLiveCatalog(env),
        loadSyncHistory(env),
        loadAdminConfig(env),
      ]);
      const aiEngines = [];
      if (env?.AI) aiEngines.push('Cloudflare Workers AI');
      if (config.active_provider === 'gemini') aiEngines.push('Gemini Search Grounding (Admin/Cron)');
      const langParam = (url.searchParams.get('lang') || '').trim().toLowerCase();
      const initialLang = langParam === 'en' ? 'en' : 'es';

      return new Response(
        renderHomeHtml({
          catalog,
          history,
          meta: {
            cronSchedule: CRON_SCHEDULE,
            aiEngines,
            adminSyncEnabled: Boolean(env?.ADMIN_SECRET),
            baseUrl,
            initialLang,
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
      (async () => {
        const config = await loadAdminConfig(env);
        if (!config.cron_enabled) {
          console.log(JSON.stringify({ event: 'cron_skipped_disabled_by_admin' }));
          return;
        }
        await runAiCatalogSync(env, {
          mode: config.cron_mode || 'full',
          trigger: `cron:${controller.cron || CRON_SCHEDULE}`,
        });
      })().catch((err) => {
        console.error(JSON.stringify({ event: 'cron_sync_failed', error: String(err?.message || err) }));
      })
    );
  },
};
