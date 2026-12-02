import { timingSafeBytesEqual, verifySecretToken } from './catalog-store.js';

export const ADMIN_SESSION_COOKIE = 'am_admin_session';
export const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

export const KV_CONFIG_KEY = 'admin:config';
export const KV_SECRETS_KEY = 'admin:secrets';

const SESSION_HKDF_INFO = 'agentmine-models:session-hmac:v1';
const SECRETS_HKDF_INFO = 'agentmine-models:secrets-aes-gcm:v1';

export const SUPPORTED_API_KEYS = [
  {
    name: 'GEMINI_API_KEY',
    label: 'Google Gemini API Key',
    provider: 'gemini',
    description: 'Habilita Gemini + Google Search Grounding para Admin Sync, Chat Admin y Cron diario.',
    placeholder: 'AIzaSy...',
  },
  {
    name: 'OPENAI_API_KEY',
    label: 'OpenAI API Key',
    provider: 'openai',
    description: 'Opcional: usa modelos GPT (ej. gpt-4.1-mini) para curación y actualización del catálogo.',
    placeholder: 'sk-proj-...',
  },
  {
    name: 'ANTHROPIC_API_KEY',
    label: 'Anthropic API Key',
    provider: 'anthropic',
    description: 'Opcional: usa Claude (ej. claude-3-7-sonnet-latest) para análisis y curación Admin.',
    placeholder: 'sk-ant-...',
  },
  {
    name: 'OPENROUTER_API_KEY',
    label: 'OpenRouter API Key',
    provider: 'openrouter',
    description: 'Opcional: gateway unificado para cientos de modelos vía OpenRouter.',
    placeholder: 'sk-or-v1-...',
  },
  {
    name: 'FAL_API_KEY',
    label: 'fal.ai API Key',
    provider: 'fal',
    description: 'Opcional: consultas autenticadas a endpoints/modelos de fal.ai.',
    placeholder: 'key_id:key_secret',
  },
];

export const VALID_KEY_NAMES = new Set(SUPPORTED_API_KEYS.map((k) => k.name));

export const AI_PROVIDER_PRESETS = {
  'workers-ai': {
    label: 'Cloudflare Workers AI (Integrado)',
    requires_key: null,
    default_model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
    models: [
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      '@cf/meta/llama-3.1-70b-instruct',
      '@cf/qwen/qwen2.5-coder-32b-instruct',
      '@cf/meta/llama-3.1-8b-instruct',
    ],
  },
  gemini: {
    label: 'Google Gemini (+ Search Grounding)',
    requires_key: 'GEMINI_API_KEY',
    default_model: 'gemini-3.5-flash',
    models: [
      'gemini-3.5-flash',
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.0-flash',
    ],
  },
  openai: {
    label: 'OpenAI API',
    requires_key: 'OPENAI_API_KEY',
    default_model: 'gpt-4.1-mini',
    models: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini', 'o4-mini'],
  },
  openrouter: {
    label: 'OpenRouter Gateway',
    requires_key: 'OPENROUTER_API_KEY',
    default_model: 'google/gemini-2.5-flash',
    models: [
      'google/gemini-2.5-flash',
      'anthropic/claude-3.7-sonnet',
      'openai/gpt-4.1-mini',
      'deepseek/deepseek-chat-v3-0324',
    ],
  },
  anthropic: {
    label: 'Anthropic Claude',
    requires_key: 'ANTHROPIC_API_KEY',
    default_model: 'claude-3-7-sonnet-latest',
    models: [
      'claude-3-7-sonnet-latest',
      'claude-3-5-haiku-latest',
    ],
  },
};

export const VALID_PROVIDERS = new Set(Object.keys(AI_PROVIDER_PRESETS));

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  let bin = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) {
    bin += String.fromCharCode(arr[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url) {
  const norm = String(b64url || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (norm.length % 4)) % 4;
  return base64ToBytes(norm + '='.repeat(padLen));
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function deriveHmacKey(adminSecret) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(adminSecret),
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode('agentmine-models-session-salt-v1'),
      info: encoder.encode(SESSION_HKDF_INFO),
    },
    baseKey,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign', 'verify']
  );
}

async function deriveAesKey(adminSecret, saltBytes) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(adminSecret),
    { name: 'HKDF' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: saltBytes,
      info: encoder.encode(SECRETS_HKDF_INFO),
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createSessionToken(adminSecret, ttlSec = SESSION_TTL_SEC) {
  const nowSec = Math.floor(Date.now() / 1000);
  const jtiBytes = new Uint8Array(12);
  crypto.getRandomValues(jtiBytes);

  const payload = {
    sub: 'admin',
    v: 1,
    iat: nowSec,
    exp: nowSec + ttlSec,
    jti: bytesToHex(jtiBytes),
  };

  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const hmacKey = await deriveHmacKey(adminSecret);
  const sigBuf = await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(payloadB64));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));

  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

export async function verifySessionToken(token, adminSecret) {
  if (!token || !adminSecret || typeof token !== 'string' || typeof adminSecret !== 'string') {
    return { valid: false };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return { valid: false };

  try {
    const hmacKey = await deriveHmacKey(adminSecret);
    const expectedSigBuf = await crypto.subtle.sign('HMAC', hmacKey, encoder.encode(payloadB64));
    const expectedSig = new Uint8Array(expectedSigBuf);
    const providedSig = base64UrlToBytes(sigB64);

    if (providedSig.byteLength !== expectedSig.byteLength) {
      return { valid: false };
    }
    if (!timingSafeBytesEqual(providedSig, expectedSig)) {
      return { valid: false };
    }

    const payloadJson = decoder.decode(base64UrlToBytes(payloadB64));
    const payload = JSON.parse(payloadJson);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload || payload.sub !== 'admin' || typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return { valid: false };
    }

    return {
      valid: true,
      payload,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
    };
  } catch {
    return { valid: false };
  }
}

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

export function buildSessionCookieHeader(token, ttlSec = SESSION_TTL_SEC) {
  return `${ADMIN_SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${ttlSec}`;
}

export function buildClearSessionCookieHeader() {
  return `${ADMIN_SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

export function extractBearerOrHeaderToken(request) {
  const auth = request.headers.get('Authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return (request.headers.get('X-Admin-Key') || '').trim();
}

function isSameOriginMutationAllowed(request) {
  const method = (request.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  try {
    const reqOrigin = new URL(request.url).origin;
    return origin === reqOrigin;
  } catch {
    return false;
  }
}

export async function authenticateAdminRequest(request, env) {
  if (!env?.ADMIN_SECRET) {
    return {
      configured: false,
      authenticated: false,
      method: null,
      expires_at: null,
    };
  }

  // 1. Check signed HttpOnly session cookie
  const cookies = parseCookies(request.headers.get('Cookie') || '');
  const sessionToken = cookies[ADMIN_SESSION_COOKIE];
  if (sessionToken) {
    const verified = await verifySessionToken(sessionToken, env.ADMIN_SECRET);
    if (verified.valid) {
      if (!isSameOriginMutationAllowed(request)) {
        return {
          configured: true,
          authenticated: false,
          method: null,
          expires_at: null,
          csrf_rejected: true,
        };
      }
      return {
        configured: true,
        authenticated: true,
        method: 'cookie',
        expires_at: verified.expiresAt,
      };
    }
  }

  // 2. Fallback: Authorization: Bearer <ADMIN_SECRET> or X-Admin-Key (CLI / scripts compatibility)
  const headerToken = extractBearerOrHeaderToken(request);
  if (headerToken) {
    const valid = await verifySecretToken(headerToken, env.ADMIN_SECRET);
    if (valid) {
      return {
        configured: true,
        authenticated: true,
        method: 'bearer',
        expires_at: null,
      };
    }
  }

  return {
    configured: true,
    authenticated: false,
    method: null,
    expires_at: null,
  };
}

// =============================================================================
// AES-256-GCM Encrypted API Key Storage in CATALOG_KV
// =============================================================================

export async function encryptSecretValue(plaintext, adminSecret) {
  const clean = String(plaintext || '').trim();
  if (!clean) throw new Error('API key vacía');
  if (!adminSecret) throw new Error('ADMIN_SECRET requerido para cifrar claves');

  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const aesKey = await deriveAesKey(adminSecret, salt);
  const ctBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoder.encode(clean)
  );

  const hint = clean.length >= 8 ? clean.slice(-4) : '••••';
  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(ctBuf)),
    hint,
    updated_at: new Date().toISOString(),
  };
}

export async function decryptSecretValue(record, adminSecret) {
  if (!record || !record.salt || !record.iv || !record.ct || !adminSecret) {
    return null;
  }
  const salt = base64ToBytes(record.salt);
  const iv = base64ToBytes(record.iv);
  const ct = base64ToBytes(record.ct);
  const aesKey = await deriveAesKey(adminSecret, salt);
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, ct);
  return decoder.decode(plainBuf);
}

async function readSecretsDoc(env) {
  if (!env?.CATALOG_KV) return { version: 1, keys: {} };
  try {
    const doc = await env.CATALOG_KV.get(KV_SECRETS_KEY, { type: 'json' });
    if (doc && typeof doc === 'object' && doc.keys && typeof doc.keys === 'object') {
      return doc;
    }
  } catch (err) {
    console.error(JSON.stringify({ event: 'kv_secrets_read_error', error: String(err) }));
  }
  return { version: 1, keys: {} };
}

export async function saveEncryptedApiKey(env, keyName, plaintext) {
  if (!VALID_KEY_NAMES.has(keyName)) {
    throw new Error(`Clave no soportada: ${keyName}`);
  }
  if (!env?.ADMIN_SECRET) {
    throw new Error('ADMIN_SECRET no está configurado en el Worker.');
  }
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }

  const trimmed = String(plaintext || '').trim();
  if (trimmed.length < 8 || trimmed.length > 512) {
    throw new Error('La API key debe tener entre 8 y 512 caracteres.');
  }

  const encrypted = await encryptSecretValue(trimmed, env.ADMIN_SECRET);
  const doc = await readSecretsDoc(env);
  doc.version = 1;
  doc.keys[keyName] = encrypted;
  await env.CATALOG_KV.put(KV_SECRETS_KEY, JSON.stringify(doc));

  return {
    name: keyName,
    configured: true,
    source: 'kv_encrypted',
    masked: `Configurada · ••••${encrypted.hint}`,
    hint: encrypted.hint,
    updated_at: encrypted.updated_at,
    decrypt_ok: true,
  };
}

export async function deleteEncryptedApiKey(env, keyName) {
  if (!VALID_KEY_NAMES.has(keyName)) {
    throw new Error(`Clave no soportada: ${keyName}`);
  }
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }

  const doc = await readSecretsDoc(env);
  delete doc.keys[keyName];
  await env.CATALOG_KV.put(KV_SECRETS_KEY, JSON.stringify(doc));

  const envFallback = Boolean(env?.[keyName]);
  return {
    name: keyName,
    configured: envFallback,
    source: envFallback ? 'env_secret' : null,
    masked: envFallback ? 'Configurada (Worker Secret)' : 'No configurada',
    hint: null,
    updated_at: null,
    decrypt_ok: true,
  };
}

export async function resolveRuntimeApiKey(env, keyName) {
  if (!VALID_KEY_NAMES.has(keyName)) return { value: null, source: null };

  // 1. Prefer AES-GCM encrypted key stored in CATALOG_KV
  if (env?.CATALOG_KV && env?.ADMIN_SECRET) {
    const doc = await readSecretsDoc(env);
    const rec = doc.keys?.[keyName];
    if (rec) {
      try {
        const plain = await decryptSecretValue(rec, env.ADMIN_SECRET);
        if (plain) return { value: plain, source: 'kv_encrypted' };
      } catch (err) {
        console.error(JSON.stringify({ event: 'kv_secret_decrypt_error', key: keyName, error: String(err) }));
      }
    }
  }

  // 2. Fallback to Cloudflare Worker env secret
  if (env?.[keyName] && typeof env[keyName] === 'string' && env[keyName].trim()) {
    return { value: env[keyName].trim(), source: 'env_secret' };
  }

  return { value: null, source: null };
}

export async function getMaskedApiKeysStatus(env) {
  const doc = await readSecretsDoc(env);
  const results = [];

  for (const meta of SUPPORTED_API_KEYS) {
    const rec = doc.keys?.[meta.name];
    if (rec && rec.ct) {
      let decryptOk = false;
      if (env?.ADMIN_SECRET) {
        try {
          const val = await decryptSecretValue(rec, env.ADMIN_SECRET);
          decryptOk = Boolean(val);
        } catch {
          decryptOk = false;
        }
      }
      const hint = rec.hint || '••••';
      results.push({
        ...meta,
        configured: decryptOk || Boolean(env?.[meta.name]),
        source: decryptOk ? 'kv_encrypted' : (env?.[meta.name] ? 'env_secret' : 'kv_decrypt_failed'),
        masked: decryptOk
          ? `Configurada · ••••${hint}`
          : 'Error al descifrar (ADMIN_SECRET rotado — vuelve a guardarla)',
        hint,
        updated_at: rec.updated_at || null,
        decrypt_ok: decryptOk,
        has_env_fallback: Boolean(env?.[meta.name]),
      });
    } else if (env?.[meta.name]) {
      const envVal = String(env[meta.name]);
      const hint = envVal.length >= 8 ? envVal.slice(-4) : '••••';
      results.push({
        ...meta,
        configured: true,
        source: 'env_secret',
        masked: `Configurada (Worker Secret · ••••${hint})`,
        hint,
        updated_at: null,
        decrypt_ok: true,
        has_env_fallback: true,
      });
    } else {
      results.push({
        ...meta,
        configured: false,
        source: null,
        masked: 'No configurada',
        hint: null,
        updated_at: null,
        decrypt_ok: true,
        has_env_fallback: false,
      });
    }
  }

  return results;
}

// =============================================================================
// Admin AI Provider & System Config in CATALOG_KV
// =============================================================================

export function getDefaultAdminConfig(env) {
  const hasEnvGemini = Boolean(env?.GEMINI_API_KEY);
  const defaultCfModel = env?.CF_AI_MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  const defaultGeminiModel = env?.GEMINI_MODEL || 'gemini-3.5-flash';
  const activeProvider = hasEnvGemini ? 'gemini' : 'workers-ai';

  return {
    active_provider: activeProvider,
    active_model: activeProvider === 'gemini' ? defaultGeminiModel : defaultCfModel,
    cf_ai_model: defaultCfModel,
    gemini_model: defaultGeminiModel,
    gemini_grounding_enabled: true,
    public_chat_enabled: true,
    public_chat_provider: 'workers-ai',
    public_chat_model: defaultCfModel,
    public_chat_rate_limit_per_hour: 25,
    cron_enabled: true,
    cron_schedule: '0 6 * * *',
    cron_mode: 'full',
    updated_at: null,
  };
}

function cleanModelId(raw, fallback) {
  const s = String(raw ?? '').trim().slice(0, 120);
  if (!s || /[\s<>"'`]/.test(s)) return fallback;
  return s;
}

export async function loadAdminConfig(env) {
  const defaults = getDefaultAdminConfig(env);
  if (!env?.CATALOG_KV) return defaults;

  try {
    const stored = await env.CATALOG_KV.get(KV_CONFIG_KEY, { type: 'json' });
    if (!stored || typeof stored !== 'object') return defaults;

    const provider = VALID_PROVIDERS.has(stored.active_provider)
      ? stored.active_provider
      : defaults.active_provider;

    const presetDefault = AI_PROVIDER_PRESETS[provider]?.default_model || defaults.active_model;
    const activeModel = cleanModelId(stored.active_model, presetDefault);
    const publicChatModel = cleanModelId(stored.public_chat_model || stored.cf_ai_model, defaults.public_chat_model);
    const rateLimitRaw = Number(stored.public_chat_rate_limit_per_hour);
    const rateLimit = Number.isFinite(rateLimitRaw)
      ? Math.max(1, Math.min(200, Math.round(rateLimitRaw)))
      : defaults.public_chat_rate_limit_per_hour;
    const cronMode = ['full', 'variants', 'benchmarks'].includes(stored.cron_mode)
      ? stored.cron_mode
      : defaults.cron_mode;

    return {
      ...defaults,
      active_provider: provider,
      active_model: activeModel,
      cf_ai_model: cleanModelId(stored.cf_ai_model, defaults.cf_ai_model),
      gemini_model: cleanModelId(stored.gemini_model, defaults.gemini_model),
      gemini_grounding_enabled: typeof stored.gemini_grounding_enabled === 'boolean'
        ? stored.gemini_grounding_enabled
        : true,
      public_chat_enabled: typeof stored.public_chat_enabled === 'boolean'
        ? stored.public_chat_enabled
        : true,
      // Public chat is strictly Cloudflare Workers AI; Gemini Search Grounding is reserved for Admin + Cron
      public_chat_provider: 'workers-ai',
      public_chat_model: publicChatModel,
      public_chat_rate_limit_per_hour: rateLimit,
      cron_enabled: typeof stored.cron_enabled === 'boolean' ? stored.cron_enabled : true,
      cron_schedule: defaults.cron_schedule,
      cron_mode: cronMode,
      updated_at: stored.updated_at || null,
    };
  } catch (err) {
    console.error(JSON.stringify({ event: 'kv_config_read_error', error: String(err) }));
    return defaults;
  }
}

export async function saveAdminConfig(env, patch) {
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }
  const current = await loadAdminConfig(env);
  const nextProvider = VALID_PROVIDERS.has(patch?.active_provider)
    ? patch.active_provider
    : current.active_provider;

  const presetDefault = AI_PROVIDER_PRESETS[nextProvider]?.default_model || current.active_model;
  const nextActiveModel = patch?.active_model !== undefined
    ? cleanModelId(patch.active_model, presetDefault)
    : (nextProvider !== current.active_provider ? presetDefault : current.active_model);

  const nextPublicModel = patch?.public_chat_model !== undefined
    ? cleanModelId(patch.public_chat_model, current.public_chat_model)
    : current.public_chat_model;

  const rlInput = patch?.public_chat_rate_limit_per_hour !== undefined
    ? Number(patch.public_chat_rate_limit_per_hour)
    : current.public_chat_rate_limit_per_hour;
  const nextRateLimit = Number.isFinite(rlInput)
    ? Math.max(1, Math.min(200, Math.round(rlInput)))
    : current.public_chat_rate_limit_per_hour;

  const nextCronMode = ['full', 'variants', 'benchmarks'].includes(patch?.cron_mode)
    ? patch.cron_mode
    : current.cron_mode;

  const updated = {
    ...current,
    active_provider: nextProvider,
    active_model: nextActiveModel,
    cf_ai_model: nextProvider === 'workers-ai' ? nextActiveModel : (patch?.cf_ai_model ? cleanModelId(patch.cf_ai_model, current.cf_ai_model) : current.cf_ai_model),
    gemini_model: nextProvider === 'gemini' ? nextActiveModel : (patch?.gemini_model ? cleanModelId(patch.gemini_model, current.gemini_model) : current.gemini_model),
    gemini_grounding_enabled: typeof patch?.gemini_grounding_enabled === 'boolean'
      ? patch.gemini_grounding_enabled
      : current.gemini_grounding_enabled,
    public_chat_enabled: typeof patch?.public_chat_enabled === 'boolean'
      ? patch.public_chat_enabled
      : current.public_chat_enabled,
    public_chat_provider: 'workers-ai',
    public_chat_model: nextPublicModel,
    public_chat_rate_limit_per_hour: nextRateLimit,
    cron_enabled: typeof patch?.cron_enabled === 'boolean'
      ? patch.cron_enabled
      : current.cron_enabled,
    cron_mode: nextCronMode,
    updated_at: new Date().toISOString(),
  };

  await env.CATALOG_KV.put(KV_CONFIG_KEY, JSON.stringify(updated));
  return updated;
}
