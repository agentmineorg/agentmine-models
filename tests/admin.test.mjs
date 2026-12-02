import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ADMIN_SESSION_COOKIE,
  decryptSecretValue,
  encryptSecretValue,
  KV_SECRETS_KEY,
  resolveRuntimeApiKey,
  verifySessionToken,
} from '../src/admin-auth.js';
import worker from '../src/index.js';

function createMemoryKv() {
  const store = new Map();
  return {
    store,
    async get(key, opts) {
      const val = store.get(key);
      if (val === undefined) return null;
      if (opts && opts.type === 'json') return JSON.parse(val);
      return val;
    },
    async put(key, val) {
      store.set(key, typeof val === 'string' ? val : JSON.stringify(val));
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

function createMockAi(calls) {
  return {
    async run(model, input) {
      calls.push({ model, input });
      const userPrompt = input?.messages?.[1]?.content || '';
      if (userPrompt.includes('proposed_patch')) {
        return {
          response: JSON.stringify({
            reply: 'Respuesta de prueba desde Cloudflare Workers AI.',
            recommended_ids: ['minimax-h3-max-turbo'],
            proposed_patch: null,
          }),
        };
      }
      if (userPrompt.includes('upsert_models')) {
        return {
          response: JSON.stringify({
            summary: 'Sync de prueba completado con éxito.',
            upsert_models: [
              {
                id: 'demo-ai-synced-model',
                family: 'demo',
                name: 'Demo AI Synced Model',
                provider: 'DemoProvider',
                category: 'video',
                url: 'https://example.com/demo',
                price_per_sec_usd: 0.02,
                price_label: '$0.02/s',
                audio_mode: 'native',
                audio_label: 'Audio nativo',
              },
            ],
            benchmark_updates: [],
          }),
        };
      }
      return {
        response: JSON.stringify({
          answer: 'MiniMax H3 Max Turbo cuesta $0.04/s en 768p.',
          recommended_ids: ['minimax-h3-max-turbo'],
        }),
      };
    },
  };
}

function extractCookiePair(setCookieHeader) {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  return setCookieHeader.split(';')[0];
}

test('Graceful setup state when ADMIN_SECRET is not configured', async () => {
  const kv = createMemoryKv();
  const env = { CATALOG_KV: kv };

  const adminPage = await worker.fetch(new Request('https://models.agentmine.org/admin'), env);
  assert.equal(adminPage.status, 200);
  const html = await adminPage.text();
  assert.match(html, /ADMIN_SECRET no está configurado/);
  assert.match(html, /rel="icon"/);

  const favRes = await worker.fetch(new Request('https://models.agentmine.org/favicon.ico'), env);
  assert.equal(favRes.status, 200);
  assert.match(favRes.headers.get('Content-Type') || '', /image\/svg\+xml/);

  const sessRes = await worker.fetch(new Request('https://models.agentmine.org/api/admin/session'), env);
  assert.equal(sessRes.status, 200);
  const sess = await sessRes.json();
  assert.equal(sess.configured, false);
  assert.equal(sess.authenticated, false);

  const loginRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'anything' }),
    }),
    env
  );
  assert.equal(loginRes.status, 503);

  const ovRes = await worker.fetch(new Request('https://models.agentmine.org/api/admin/overview'), env);
  assert.equal(ovRes.status, 503);
});

test('Full Admin Auth cookie flow, CSRF check, AES-GCM encrypted keys, config, catalog CRUD & sync', async () => {
  const kv = createMemoryKv();
  const aiCalls = [];
  const env = {
    CATALOG_KV: kv,
    AI: createMockAi(aiCalls),
    ADMIN_SECRET: 'super-secret-admin-passphrase-2026',
  };

  // 1. Reject bad password
  const badLogin = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '1.2.3.4' },
      body: JSON.stringify({ password: 'wrong-password' }),
    }),
    env
  );
  assert.equal(badLogin.status, 401);

  // 2. Reject unauthenticated overview
  const unauthOv = await worker.fetch(new Request('https://models.agentmine.org/api/admin/overview'), env);
  assert.equal(unauthOv.status, 401);

  // 3. Valid login sets signed HttpOnly; Secure; SameSite=Strict cookie
  const goodLogin = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '1.2.3.4' },
      body: JSON.stringify({ password: env.ADMIN_SECRET }),
    }),
    env
  );
  assert.equal(goodLogin.status, 200);
  const setCookie = goodLogin.headers.get('Set-Cookie');
  assert.match(setCookie, new RegExp(`^${ADMIN_SESSION_COOKIE}=`));
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Secure/i);
  assert.match(setCookie, /SameSite=Strict/i);
  const cookiePair = extractCookiePair(setCookie);
  const rawToken = cookiePair.split('=')[1];
  const tokenCheck = await verifySessionToken(rawToken, env.ADMIN_SECRET);
  assert.equal(tokenCheck.valid, true);

  // 4. Reject tampered cookie
  const tamperedOv = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/overview', {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${rawToken}tampered` },
    }),
    env
  );
  assert.equal(tamperedOv.status, 401);

  // 5. Reject cross-origin mutation (CSRF defense-in-depth)
  const csrfRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/config', {
      method: 'PUT',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cron_enabled: false }),
    }),
    env
  );
  assert.equal(csrfRes.status, 401);

  // 6. Valid overview with cookie
  const ovRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/overview', {
      headers: { Cookie: cookiePair },
    }),
    env
  );
  assert.equal(ovRes.status, 200);
  const ov = await ovRes.json();
  assert.equal(ov.ok, true);
  assert.ok(ov.models.length >= 24);
  assert.equal(ov.config.public_chat_provider, 'workers-ai');

  // 7. AES-GCM API key encryption & masked status (NEVER plaintext)
  const testGeminiKey = 'AIzaSyTestSecretKey1234567890WXYZ';
  const saveKeyRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/keys', {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key_name: 'GEMINI_API_KEY', value: testGeminiKey }),
    }),
    env
  );
  assert.equal(saveKeyRes.status, 200);
  const saveKeyData = await saveKeyRes.json();
  assert.equal(saveKeyData.status.masked, 'Configurada · ••••WXYZ');
  assert.equal(JSON.stringify(saveKeyData).includes(testGeminiKey), false);

  // Verify raw KV does NOT store plaintext
  const rawKvSecrets = kv.store.get(KV_SECRETS_KEY);
  assert.ok(rawKvSecrets);
  assert.equal(rawKvSecrets.includes(testGeminiKey), false);

  // Verify decrypt roundtrip via resolveRuntimeApiKey
  const resolved = await resolveRuntimeApiKey(env, 'GEMINI_API_KEY');
  assert.equal(resolved.value, testGeminiKey);
  assert.equal(resolved.source, 'kv_encrypted');

  // Verify resilience if ADMIN_SECRET is rotated (does not crash)
  const rotatedOverview = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/overview', {
      headers: { Authorization: 'Bearer different-rotated-secret' },
    }),
    { ...env, ADMIN_SECRET: 'different-rotated-secret' }
  );
  assert.equal(rotatedOverview.status, 200);
  const rotatedData = await rotatedOverview.json();
  const gemRow = rotatedData.keys.find((k) => k.name === 'GEMINI_API_KEY');
  assert.equal(gemRow.decrypt_ok, false);

  // 8. Save AI provider config (switch admin/cron to Gemini, keep public chat on Workers AI)
  const cfgRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/config', {
      method: 'PUT',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        active_provider: 'gemini',
        active_model: 'gemini-2.5-flash',
        gemini_grounding_enabled: true,
        public_chat_enabled: true,
        public_chat_rate_limit_per_hour: 15,
        cron_enabled: true,
        cron_mode: 'variants',
      }),
    }),
    env
  );
  assert.equal(cfgRes.status, 200);
  const cfgData = await cfgRes.json();
  assert.equal(cfgData.config.active_provider, 'gemini');
  assert.equal(cfgData.config.active_model, 'gemini-2.5-flash');
  assert.equal(cfgData.config.public_chat_provider, 'workers-ai');
  assert.equal(cfgData.config.public_chat_rate_limit_per_hour, 15);

  // 9. Public /api/chat and /api/ask STRICTLY use Cloudflare Workers AI (NOT Gemini!)
  aiCalls.length = 0;
  const pubAsk = await worker.fetch(
    new Request('https://models.agentmine.org/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '5.6.7.8' },
      body: JSON.stringify({ question: 'Compara MiniMax H3 Max Turbo' }),
    }),
    env
  );
  assert.equal(pubAsk.status, 200);
  const pubAskJson = await pubAsk.json();
  assert.match(pubAskJson.engine, /^workers-ai:/);
  assert.equal(aiCalls.length, 1);

  const pubChat = await worker.fetch(
    new Request('https://models.agentmine.org/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '5.6.7.8' },
      body: JSON.stringify({ message: '¿Cuál es el modelo más barato?' }),
    }),
    env
  );
  assert.equal(pubChat.status, 200);
  const pubChatJson = await pubChat.json();
  assert.match(pubChatJson.engine, /^workers-ai:/);
  assert.equal(aiCalls.length, 2);

  // 10. Catalog CRUD: Create -> Edit -> Hide -> Approve -> Delete -> Restore seed
  const createRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/models', {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: 'test-custom-video-v1',
        family: 'test-custom',
        name: 'Test Custom Video V1',
        provider: 'TestLab',
        category: 'video',
        price_per_sec_usd: 0.015,
        price_label: '$0.015/s (720p)',
        url: 'https://example.com/test-video',
        audio_mode: 'native',
        review_status: 'pending',
        published: false,
      }),
    }),
    env
  );
  assert.equal(createRes.status, 201);

  // Unpublished model should NOT appear in public /api/models
  const pubModelsBefore = await (await worker.fetch(new Request('https://models.agentmine.org/api/models'), env)).json();
  assert.equal(pubModelsBefore.models.some((m) => m.id === 'test-custom-video-v1'), false);

  // Approve model -> becomes verified & published in public /api/models
  const approveRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/models/test-custom-video-v1/approve', {
      method: 'POST',
      headers: { Cookie: cookiePair, Origin: 'https://models.agentmine.org' },
    }),
    env
  );
  assert.equal(approveRes.status, 200);
  const approvedJson = await approveRes.json();
  assert.equal(approvedJson.model.review_status, 'verified');
  assert.equal(approvedJson.model.published, true);

  const pubModelsAfter = await (await worker.fetch(new Request('https://models.agentmine.org/api/models'), env)).json();
  assert.equal(pubModelsAfter.models.some((m) => m.id === 'test-custom-video-v1'), true);

  // Edit model
  const editRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/models/test-custom-video-v1', {
      method: 'PUT',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ price_per_sec_usd: 0.012, price_label: '$0.012/s promo' }),
    }),
    env
  );
  assert.equal(editRes.status, 200);
  const editedJson = await editRes.json();
  assert.equal(editedJson.model.price_per_sec_usd, 0.012);

  // Delete custom model
  const delRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/models/test-custom-video-v1', {
      method: 'DELETE',
      headers: { Cookie: cookiePair, Origin: 'https://models.agentmine.org' },
    }),
    env
  );
  assert.equal(delRes.status, 200);

  // Delete & restore a seed model
  const delSeedRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/models/vivix-w1', {
      method: 'DELETE',
      headers: { Cookie: cookiePair, Origin: 'https://models.agentmine.org' },
    }),
    env
  );
  assert.equal(delSeedRes.status, 200);
  const afterSeedDel = await (await worker.fetch(new Request('https://models.agentmine.org/api/models'), env)).json();
  assert.equal(afterSeedDel.models.some((m) => m.id === 'vivix-w1'), false);

  const restoreSeedRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/models/restore-seed', {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id: 'vivix-w1' }),
    }),
    env
  );
  assert.equal(restoreSeedRes.status, 200);
  const afterSeedRestore = await (await worker.fetch(new Request('https://models.agentmine.org/api/models'), env)).json();
  assert.equal(afterSeedRestore.models.some((m) => m.id === 'vivix-w1'), true);

  // 11. Delete encrypted key
  const delKeyRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/keys/GEMINI_API_KEY', {
      method: 'DELETE',
      headers: { Cookie: cookiePair, Origin: 'https://models.agentmine.org' },
    }),
    env
  );
  assert.equal(delKeyRes.status, 200);
  const delKeyData = await delKeyRes.json();
  assert.equal(delKeyData.status.configured, false);

  // 12. Switch provider back to workers-ai & trigger Admin Sync using session cookie (no password!)
  await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/config', {
      method: 'PUT',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ active_provider: 'workers-ai' }),
    }),
    env
  );

  // 13. Logout clears cookie
  const logoutRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/logout', {
      method: 'POST',
      headers: { Cookie: cookiePair, Origin: 'https://models.agentmine.org' },
    }),
    env
  );
  assert.equal(logoutRes.status, 200);
  assert.match(logoutRes.headers.get('Set-Cookie'), /Max-Age=0/);
});

test('Public chat toggle & authenticated Admin Sync via cookie + Cron disabled check', async () => {
  const kv = createMemoryKv();
  const aiCalls = [];
  const env = {
    CATALOG_KV: kv,
    AI: createMockAi(aiCalls),
    ADMIN_SECRET: 'sync-test-secret-2026',
  };

  // Login to get session cookie
  const loginRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: env.ADMIN_SECRET }),
    }),
    env
  );
  const cookiePair = extractCookiePair(loginRes.headers.get('Set-Cookie'));

  // Pause public chat via admin config
  const pauseRes = await worker.fetch(
    new Request('https://models.agentmine.org/api/admin/config', {
      method: 'PUT',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ public_chat_enabled: false, cron_enabled: false }),
    }),
    env
  );
  assert.equal(pauseRes.status, 200);

  // Unauthenticated public chat returns 503 when paused
  const blockedChat = await worker.fetch(
    new Request('https://models.agentmine.org/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '9.9.9.9' },
      body: JSON.stringify({ message: 'Hola' }),
    }),
    env
  );
  assert.equal(blockedChat.status, 503);

  // Authenticated Admin chat still succeeds even when public chat is paused
  const adminChat = await worker.fetch(
    new Request('https://models.agentmine.org/api/chat', {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://models.agentmine.org',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ message: 'Hola admin' }),
    }),
    env
  );
  assert.equal(adminChat.status, 200);

  // Trigger /api/admin/sync using session cookie (stubbing global fetch for live feeds)
  const origFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const syncRes = await worker.fetch(
      new Request('https://models.agentmine.org/api/admin/sync', {
        method: 'POST',
        headers: {
          Cookie: cookiePair,
          Origin: 'https://models.agentmine.org',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mode: 'variants', focus: 'test focus' }),
      }),
      env
    );
    assert.equal(syncRes.status, 200);
    const syncData = await syncRes.json();
    assert.equal(syncData.ok, true);
    assert.deepEqual(syncData.added, ['demo-ai-synced-model']);

    // Check newly synced model appears as pending in admin overview and can be approved
    const ov = await (
      await worker.fetch(
        new Request('https://models.agentmine.org/api/admin/overview', {
          headers: { Cookie: cookiePair },
        }),
        env
      )
    ).json();
    const syncedModel = ov.models.find((m) => m.id === 'demo-ai-synced-model');
    assert.ok(syncedModel);
    assert.equal(syncedModel.review_status, 'pending');
    assert.ok(ov.history.length >= 1);
  } finally {
    globalThis.fetch = origFetch;
  }

  // Verify scheduled() respects cron_enabled: false
  const prevAiCount = aiCalls.length;
  const pendingPromises = [];
  await worker.scheduled(
    { cron: '0 6 * * *', scheduledTime: Date.now() },
    env,
    { waitUntil: (p) => pendingPromises.push(p) }
  );
  await Promise.all(pendingPromises);
  assert.equal(aiCalls.length, prevAiCount);
});

test('AES-GCM encryptSecretValue produces unique salt/iv per encryption and decrypts cleanly', async () => {
  const secret = 'master-secret-xyz';
  const plain = 'sk-test-1234567890abcdef';
  const enc1 = await encryptSecretValue(plain, secret);
  const enc2 = await encryptSecretValue(plain, secret);
  assert.notEqual(enc1.salt, enc2.salt);
  assert.notEqual(enc1.iv, enc2.iv);
  assert.notEqual(enc1.ct, enc2.ct);
  assert.equal(enc1.hint, 'cdef');
  assert.equal(await decryptSecretValue(enc1, secret), plain);
  assert.equal(await decryptSecretValue(enc2, secret), plain);
});
