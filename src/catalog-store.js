import { CATALOG_UPDATED_AT, LEGACY_ID_ALIASES, MODELS_CATALOG } from './catalog.js';

export const KV_LIVE_KEY = 'catalog:live';
export const KV_HISTORY_KEY = 'sync:history';
export const KV_LOCK_KEY = 'sync:lock';

const VALID_CATEGORIES = new Set(['video', 'avatar', 'voice', 'realtime', 'aggregator']);
const VALID_AUDIO_MODES = new Set(['native', 'audio_driven', 'voice_only', 'partial', 'silent']);
const VALID_VOICE_DESIGNS = new Set(['audio_ref', 'external_tts', 'full_voice_design', 'prompt_only', 'none']);
const VALID_BILLING_UNITS = new Set(['second', 'minute', 'session', 'token', 'credit']);

function clipStr(val, max = 320) {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\s+/g, ' ').slice(0, max);
}

function sanitizeUrl(url) {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeStrArray(arr, maxItems = 12, maxLen = 80) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const s = clipStr(String(item ?? ''), maxLen);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeElo(val) {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 500 || num > 2500) return null;
  return Math.round(num);
}

export function sanitizeBenchmarks(raw, fallbackDate) {
  if (!raw || typeof raw !== 'object') return null;
  const t2v = sanitizeElo(raw.aa_video_t2v_elo);
  const i2v = sanitizeElo(raw.aa_video_i2v_elo);
  const rankLabel = clipStr(raw.rank_label || '', 120);
  const speedNote = clipStr(raw.speed_note || '', 140);
  const source = clipStr(raw.source || 'AI Web Research', 90);
  const verifiedAt = clipStr(raw.verified_at || fallbackDate || new Date().toISOString().slice(0, 10), 20);
  if (t2v === null && i2v === null && !rankLabel && !speedNote) return null;
  return {
    aa_video_t2v_elo: t2v,
    aa_video_i2v_elo: i2v,
    rank_label: rankLabel,
    speed_note: speedNote,
    source,
    verified_at: verifiedAt,
  };
}

export function sanitizeModelEntry(raw, existing = null, today = new Date().toISOString().slice(0, 10)) {
  if (!raw || typeof raw !== 'object') return null;

  const rawId = clipStr(raw.id || existing?.id || '', 64)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!rawId || rawId.length < 2) return null;

  const name = clipStr(raw.name ?? existing?.name ?? '', 120);
  const provider = clipStr(raw.provider ?? existing?.provider ?? '', 80);
  if (!name || !provider) return null;

  const category = VALID_CATEGORIES.has(raw.category)
    ? raw.category
    : existing?.category || 'video';

  const audioMode = VALID_AUDIO_MODES.has(raw.audio_mode)
    ? raw.audio_mode
    : existing?.audio_mode || 'partial';

  const voiceDesign = VALID_VOICE_DESIGNS.has(raw.voice_design)
    ? raw.voice_design
    : existing?.voice_design || 'none';

  const billingUnit = VALID_BILLING_UNITS.has(raw.billing_unit)
    ? raw.billing_unit
    : existing?.billing_unit || 'second';

  let pricePerSec = existing?.price_per_sec_usd ?? null;
  if (raw.price_per_sec_usd === null) {
    pricePerSec = null;
  } else if (raw.price_per_sec_usd !== undefined && raw.price_per_sec_usd !== '') {
    const p = Number(raw.price_per_sec_usd);
    if (Number.isFinite(p) && p >= 0 && p <= 50) {
      pricePerSec = Math.round(p * 10000) / 10000;
    }
  }

  let maxDur = existing?.max_duration_sec ?? 10;
  if (raw.max_duration_sec !== undefined && raw.max_duration_sec !== null) {
    const d = Number(raw.max_duration_sec);
    if (Number.isFinite(d) && d >= 1 && d <= 3600) {
      maxDur = Math.round(d);
    }
  }

  const url = sanitizeUrl(raw.url) || existing?.url || 'https://models.agentmine.org';

  const incomingBench = sanitizeBenchmarks(raw.benchmarks, today);
  const benchmarks = incomingBench
    ? {
        ...(existing?.benchmarks || {}),
        ...incomingBench,
        aa_video_t2v_elo: incomingBench.aa_video_t2v_elo ?? existing?.benchmarks?.aa_video_t2v_elo ?? null,
        aa_video_i2v_elo: incomingBench.aa_video_i2v_elo ?? existing?.benchmarks?.aa_video_i2v_elo ?? null,
        rank_label: incomingBench.rank_label || existing?.benchmarks?.rank_label || '',
        speed_note: incomingBench.speed_note || existing?.benchmarks?.speed_note || '',
      }
    : existing?.benchmarks || null;

  const sources = sanitizeStrArray(
    Array.isArray(raw.sources)
      ? raw.sources.map((s) => sanitizeUrl(typeof s === 'string' ? s : s?.url || '')).filter(Boolean)
      : existing?.sources || [],
    6,
    240
  );

  return {
    id: rawId,
    family: clipStr(raw.family ?? existing?.family ?? rawId.split('-')[0], 48).toLowerCase(),
    name,
    provider,
    category,
    subcategory: clipStr(raw.subcategory ?? existing?.subcategory ?? 'multimodal_video', 64),
    origin: clipStr(raw.origin ?? existing?.origin ?? 'Global', 48),
    url,
    price_per_sec_usd: pricePerSec,
    price_label: clipStr(raw.price_label ?? existing?.price_label ?? 'Pay-per-use', 120),
    billing_unit: billingUnit,
    max_duration_sec: maxDur,
    resolutions: raw.resolutions !== undefined
      ? sanitizeStrArray(raw.resolutions, 8, 16)
      : existing?.resolutions || [],
    aspect_ratios: raw.aspect_ratios !== undefined
      ? sanitizeStrArray(raw.aspect_ratios, 8, 16)
      : existing?.aspect_ratios || [],
    realtime: typeof raw.realtime === 'boolean' ? raw.realtime : Boolean(existing?.realtime),
    audio_mode: audioMode,
    audio_label: clipStr(raw.audio_label ?? existing?.audio_label ?? 'Audio según variante', 110),
    voice_design: voiceDesign,
    voice_control_label: clipStr(raw.voice_control_label ?? existing?.voice_control_label ?? '', 220),
    emotion_control: typeof raw.emotion_control === 'boolean' ? raw.emotion_control : Boolean(existing?.emotion_control),
    lip_sync: typeof raw.lip_sync === 'boolean' ? raw.lip_sync : Boolean(existing?.lip_sync),
    references_summary: clipStr(raw.references_summary ?? existing?.references_summary ?? '', 240),
    access_channels: raw.access_channels !== undefined
      ? sanitizeStrArray(raw.access_channels, 10, 64)
      : existing?.access_channels || [],
    endpoint_ids: raw.endpoint_ids !== undefined
      ? sanitizeStrArray(raw.endpoint_ids, 8, 96)
      : existing?.endpoint_ids || [],
    highlights: clipStr(raw.highlights ?? existing?.highlights ?? '', 340),
    benchmarks,
    tags: raw.tags !== undefined
      ? sanitizeStrArray(raw.tags, 16, 40)
      : existing?.tags || [],
    sources,
    updated_at: clipStr(raw.updated_at || today, 24),
    managed_by: ['seed', 'admin', 'ai-sync'].includes(raw.managed_by)
      ? raw.managed_by
      : (existing?.managed_by || 'ai-sync'),
    review_status: ['verified', 'pending'].includes(raw.review_status)
      ? raw.review_status
      : (existing?.review_status || (raw.managed_by === 'seed' || raw.managed_by === 'admin' ? 'verified' : 'pending')),
    published: typeof raw.published === 'boolean'
      ? raw.published
      : (existing?.published !== undefined ? Boolean(existing.published) : true),
    approved_at: clipStr(raw.approved_at ?? existing?.approved_at ?? '', 32) || null,
  };
}

export function resolveModelAlias(id) {
  const key = String(id || '').trim().toLowerCase();
  return LEGACY_ID_ALIASES[key] || key;
}

export function getBestElo(model) {
  const b = model?.benchmarks;
  if (!b) return null;
  const vals = [b.aa_video_t2v_elo, b.aa_video_i2v_elo].filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (!vals.length) return null;
  return Math.max(...vals);
}

/**
 * Loads the live catalog from KV merged safely with MODELS_CATALOG seed.
 */
export async function loadLiveCatalog(env, { includeUnpublished = false } = {}) {
  const seedMap = new Map(
    MODELS_CATALOG.map((m) => [
      m.id,
      {
        review_status: 'verified',
        published: true,
        approved_at: null,
        ...m,
      },
    ])
  );
  let stored = null;

  if (env?.CATALOG_KV) {
    try {
      stored = await env.CATALOG_KV.get(KV_LIVE_KEY, { type: 'json' });
    } catch (err) {
      console.error(JSON.stringify({ event: 'kv_read_error', key: KV_LIVE_KEY, error: String(err) }));
    }
  }

  const deletedIds = new Set(Array.isArray(stored?.deleted_ids) ? stored.deleted_ids : []);

  if (!stored || !Array.isArray(stored.models) || (!stored.models.length && !deletedIds.size)) {
    const models = Array.from(seedMap.values());
    return {
      updated_at: CATALOG_UPDATED_AT,
      last_sync_at: stored?.last_sync_at || null,
      last_sync_engine: stored?.last_sync_engine || null,
      last_sync_summary: stored?.last_sync_summary || null,
      source: 'seed',
      deleted_seed_ids: [],
      models,
    };
  }

  // Merge: keep non-deleted seed entries (upgraded if KV has newer ai-sync/admin data) + all KV entries
  const mergedMap = new Map();
  for (const [seedId, seedModel] of seedMap.entries()) {
    if (!deletedIds.has(seedId)) {
      mergedMap.set(seedId, seedModel);
    }
  }
  for (const kvModel of stored.models) {
    if (!kvModel?.id || deletedIds.has(kvModel.id)) continue;
    const seedBase = seedMap.get(kvModel.id) || null;
    if (
      seedBase &&
      kvModel.managed_by === 'seed' &&
      kvModel.published !== false &&
      kvModel.review_status !== 'pending' &&
      (seedBase.updated_at || '') >= (kvModel.updated_at || '')
    ) {
      mergedMap.set(kvModel.id, seedBase);
    } else {
      const clean = sanitizeModelEntry(kvModel, seedBase, kvModel.updated_at || CATALOG_UPDATED_AT);
      if (clean) mergedMap.set(clean.id, clean);
    }
  }

  const allModels = Array.from(mergedMap.values());
  const models = includeUnpublished ? allModels : allModels.filter((m) => m.published !== false);

  return {
    updated_at: stored.updated_at || CATALOG_UPDATED_AT,
    last_sync_at: stored.last_sync_at || null,
    last_sync_engine: stored.last_sync_engine || null,
    last_sync_summary: stored.last_sync_summary || null,
    source: 'kv+seed',
    deleted_seed_ids: Array.from(deletedIds).filter((id) => seedMap.has(id)),
    models,
  };
}

export async function loadSyncHistory(env) {
  if (!env?.CATALOG_KV) return [];
  try {
    const history = await env.CATALOG_KV.get(KV_HISTORY_KEY, { type: 'json' });
    return Array.isArray(history) ? history : [];
  } catch (err) {
    console.error(JSON.stringify({ event: 'kv_history_read_error', error: String(err) }));
    return [];
  }
}

async function persistLiveRecord(env, liveRecord, historyEntry = null) {
  if (!env?.CATALOG_KV) return;
  const ops = [env.CATALOG_KV.put(KV_LIVE_KEY, JSON.stringify(liveRecord))];
  if (historyEntry) {
    const prevHistory = await loadSyncHistory(env);
    const nextHistory = [historyEntry, ...prevHistory].slice(0, 30);
    ops.push(env.CATALOG_KV.put(KV_HISTORY_KEY, JSON.stringify(nextHistory)));
  }
  await Promise.all(ops);
}

export async function applyAiCatalogPatch(env, patch, meta) {
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const current = await loadLiveCatalog(env, { includeUnpublished: true });
  const map = new Map(current.models.map((m) => [m.id, { ...m }]));
  const deletedSet = new Set(current.deleted_seed_ids || []);

  const added = [];
  const updated = [];

  if (Array.isArray(patch?.upsert_models)) {
    for (const candidate of patch.upsert_models.slice(0, 15)) {
      if (!candidate || typeof candidate !== 'object') continue;
      const targetId = resolveModelAlias(candidate.id);
      const existing = map.get(targetId) || null;
      const clean = sanitizeModelEntry(
        {
          ...candidate,
          id: targetId || candidate.id,
          managed_by: 'ai-sync',
          review_status: existing?.review_status === 'verified' && meta.trigger === 'chat_url_apply' ? 'verified' : 'pending',
          published: existing?.published !== undefined ? existing.published : true,
          updated_at: today,
        },
        existing,
        today
      );
      if (!clean) continue;
      deletedSet.delete(clean.id);
      if (existing) {
        updated.push(clean.id);
      } else {
        added.push(clean.id);
      }
      map.set(clean.id, clean);
    }
  }

  if (Array.isArray(patch?.benchmark_updates)) {
    for (const bu of patch.benchmark_updates.slice(0, 25)) {
      if (!bu || !bu.id) continue;
      const targetId = resolveModelAlias(bu.id);
      const existing = map.get(targetId);
      if (!existing) continue;
      const cleanBench = sanitizeBenchmarks(bu.benchmarks || bu, today);
      if (!cleanBench) continue;
      existing.benchmarks = {
        ...(existing.benchmarks || {}),
        ...cleanBench,
        aa_video_t2v_elo: cleanBench.aa_video_t2v_elo ?? existing.benchmarks?.aa_video_t2v_elo ?? null,
        aa_video_i2v_elo: cleanBench.aa_video_i2v_elo ?? existing.benchmarks?.aa_video_i2v_elo ?? null,
        rank_label: cleanBench.rank_label || existing.benchmarks?.rank_label || '',
        speed_note: cleanBench.speed_note || existing.benchmarks?.speed_note || '',
      };
      existing.updated_at = today;
      existing.managed_by = 'ai-sync';
      if (!updated.includes(existing.id) && !added.includes(existing.id)) {
        updated.push(existing.id);
      }
      map.set(existing.id, existing);
    }
  }

  const nextModels = Array.from(map.values());
  const summary = clipStr(
    patch?.summary || `Sincronización completada (${added.length} nuevos, ${updated.length} actualizados).`,
    400
  );

  const liveRecord = {
    updated_at: today,
    last_sync_at: nowIso,
    last_sync_engine: meta.engine,
    last_sync_summary: summary,
    deleted_ids: Array.from(deletedSet),
    models: nextModels,
  };

  const historyEntry = {
    id: crypto.randomUUID(),
    at: nowIso,
    trigger: meta.trigger || 'manual',
    mode: meta.mode || 'full',
    focus: clipStr(meta.focus || '', 160) || null,
    engine: meta.engine,
    added,
    updated,
    total_models: nextModels.length,
    summary,
    sources: (meta.sources || []).slice(0, 10),
  };

  await persistLiveRecord(env, liveRecord, historyEntry);

  return {
    liveRecord,
    historyEntry,
  };
}

export async function upsertAdminModel(env, rawModel, { isNew = false, existingId = null } = {}) {
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const current = await loadLiveCatalog(env, { includeUnpublished: true });
  const map = new Map(current.models.map((m) => [m.id, { ...m }]));
  const deletedSet = new Set(current.deleted_seed_ids || []);

  const lookupId = existingId ? resolveModelAlias(existingId) : resolveModelAlias(rawModel?.id);
  const existing = map.get(lookupId) || null;
  if (isNew && existing) {
    throw new Error(`Ya existe un modelo con el ID "${existing.id}".`);
  }
  if (!isNew && existingId && !existing) {
    throw new Error(`Modelo no encontrado: "${existingId}".`);
  }

  const clean = sanitizeModelEntry(
    {
      ...rawModel,
      id: existingId || rawModel?.id,
      managed_by: 'admin',
      review_status: rawModel?.review_status === 'pending' ? 'pending' : 'verified',
      published: rawModel?.published !== undefined ? Boolean(rawModel.published) : (existing?.published ?? true),
      approved_at: rawModel?.review_status === 'pending' ? null : nowIso,
      updated_at: today,
    },
    existing,
    today
  );

  if (!clean) {
    throw new Error('Datos de modelo inválidos. Verifica ID, nombre y proveedor.');
  }

  deletedSet.delete(clean.id);
  map.set(clean.id, clean);
  const nextModels = Array.from(map.values());

  const liveRecord = {
    updated_at: today,
    last_sync_at: current.last_sync_at,
    last_sync_engine: current.last_sync_engine,
    last_sync_summary: current.last_sync_summary,
    deleted_ids: Array.from(deletedSet),
    models: nextModels,
  };

  const historyEntry = {
    id: crypto.randomUUID(),
    at: nowIso,
    trigger: 'admin_panel',
    mode: existing ? 'edit_model' : 'create_model',
    focus: clean.id,
    engine: 'admin-manual',
    added: existing ? [] : [clean.id],
    updated: existing ? [clean.id] : [],
    total_models: nextModels.length,
    summary: existing ? `Admin editó "${clean.name}" (${clean.id}).` : `Admin creó "${clean.name}" (${clean.id}).`,
    sources: [],
  };

  await persistLiveRecord(env, liveRecord, historyEntry);
  return { model: clean, total: nextModels.length };
}

export async function approveAdminModel(env, modelId) {
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const current = await loadLiveCatalog(env, { includeUnpublished: true });
  const map = new Map(current.models.map((m) => [m.id, { ...m }]));
  const targetId = resolveModelAlias(modelId);
  const existing = map.get(targetId) || map.get(modelId);
  if (!existing) {
    throw new Error(`Modelo no encontrado: "${modelId}".`);
  }

  const approved = {
    ...existing,
    review_status: 'verified',
    published: true,
    approved_at: nowIso,
    updated_at: today,
  };
  map.set(approved.id, approved);
  const nextModels = Array.from(map.values());

  const liveRecord = {
    updated_at: today,
    last_sync_at: current.last_sync_at,
    last_sync_engine: current.last_sync_engine,
    last_sync_summary: current.last_sync_summary,
    deleted_ids: current.deleted_seed_ids || [],
    models: nextModels,
  };

  const historyEntry = {
    id: crypto.randomUUID(),
    at: nowIso,
    trigger: 'admin_panel',
    mode: 'approve_model',
    focus: approved.id,
    engine: 'admin-manual',
    added: [],
    updated: [approved.id],
    total_models: nextModels.length,
    summary: `Admin aprobó y publicó "${approved.name}" (${approved.id}).`,
    sources: [],
  };

  await persistLiveRecord(env, liveRecord, historyEntry);
  return { model: approved, total: nextModels.length };
}

export async function deleteAdminModel(env, modelId) {
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();
  const current = await loadLiveCatalog(env, { includeUnpublished: true });
  const map = new Map(current.models.map((m) => [m.id, { ...m }]));
  const targetId = resolveModelAlias(modelId);
  const existing = map.get(targetId) || map.get(modelId);
  if (!existing) {
    throw new Error(`Modelo no encontrado: "${modelId}".`);
  }

  map.delete(existing.id);
  const seedIds = new Set(MODELS_CATALOG.map((m) => m.id));
  const deletedSet = new Set(current.deleted_seed_ids || []);
  if (seedIds.has(existing.id)) {
    deletedSet.add(existing.id);
  }

  const nextModels = Array.from(map.values());
  const liveRecord = {
    updated_at: today,
    last_sync_at: current.last_sync_at,
    last_sync_engine: current.last_sync_engine,
    last_sync_summary: current.last_sync_summary,
    deleted_ids: Array.from(deletedSet),
    models: nextModels,
  };

  const historyEntry = {
    id: crypto.randomUUID(),
    at: nowIso,
    trigger: 'admin_panel',
    mode: 'delete_model',
    focus: existing.id,
    engine: 'admin-manual',
    added: [],
    updated: [],
    total_models: nextModels.length,
    summary: `Admin eliminó "${existing.name}" (${existing.id}) del catálogo.`,
    sources: [],
  };

  await persistLiveRecord(env, liveRecord, historyEntry);
  return { deleted_id: existing.id, total: nextModels.length };
}

export async function restoreSeedModel(env, modelId) {
  if (!env?.CATALOG_KV) {
    throw new Error('CATALOG_KV no está conectado.');
  }
  const seedModel = MODELS_CATALOG.find((m) => m.id === modelId);
  if (!seedModel) {
    throw new Error(`No existe un modelo base con ID "${modelId}".`);
  }
  const today = new Date().toISOString().slice(0, 10);
  const current = await loadLiveCatalog(env, { includeUnpublished: true });
  const deletedSet = new Set(current.deleted_seed_ids || []);
  deletedSet.delete(seedModel.id);

  const map = new Map(current.models.map((m) => [m.id, { ...m }]));
  const restored = {
    review_status: 'verified',
    published: true,
    approved_at: null,
    ...seedModel,
  };
  map.set(restored.id, restored);
  const nextModels = Array.from(map.values());

  const liveRecord = {
    updated_at: today,
    last_sync_at: current.last_sync_at,
    last_sync_engine: current.last_sync_engine,
    last_sync_summary: current.last_sync_summary,
    deleted_ids: Array.from(deletedSet),
    models: nextModels,
  };

  await persistLiveRecord(env, liveRecord, null);
  return { model: restored, total: nextModels.length };
}

export function timingSafeBytesEqual(a, b) {
  if (!a || !b || a.byteLength !== b.byteLength) return false;
  if (typeof crypto?.subtle?.timingSafeEqual === 'function') {
    return crypto.subtle.timingSafeEqual(a, b);
  }
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Constant-time string verification via SHA-256 digest + timingSafeBytesEqual
 */
export async function verifySecretToken(provided, expected) {
  if (!provided || !expected || typeof provided !== 'string' || typeof expected !== 'string') {
    return false;
  }
  const encoder = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  return timingSafeBytesEqual(new Uint8Array(hashA), new Uint8Array(hashB));
}

/**
 * Simple KV-backed hourly rate limit for public AI advisor requests.
 */
export async function checkRateLimit(env, bucketKey, maxPerHour = 25) {
  if (!env?.CATALOG_KV) return { allowed: true, remaining: maxPerHour };
  const hourBucket = new Date().toISOString().slice(0, 13); // YYYY-MM-DDTHH
  const kvKey = `rl:${bucketKey}:${hourBucket}`;
  try {
    const raw = await env.CATALOG_KV.get(kvKey);
    const count = raw ? Number(raw) || 0 : 0;
    if (count >= maxPerHour) {
      return { allowed: false, remaining: 0 };
    }
    await env.CATALOG_KV.put(kvKey, String(count + 1), { expirationTtl: 3700 });
    return { allowed: true, remaining: Math.max(0, maxPerHour - count - 1) };
  } catch {
    return { allowed: true, remaining: maxPerHour };
  }
}
