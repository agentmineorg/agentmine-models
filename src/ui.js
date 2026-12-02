export function renderHomeHtml({ catalog, history = [], meta = {} }) {
  const safeJson = (val) => JSON.stringify(val).replace(/</g, '\\u003c');
  const initialModelsJson = safeJson(catalog.models || []);
  const initialHistoryJson = safeJson(history || []);
  const initialMetaJson = safeJson({
    updated_at: catalog.updated_at,
    last_sync_at: catalog.last_sync_at,
    last_sync_engine: catalog.last_sync_engine,
    last_sync_summary: catalog.last_sync_summary,
    cron_schedule: meta.cronSchedule || '0 6 * * *',
    ai_engines: meta.aiEngines || [],
    admin_sync_enabled: Boolean(meta.adminSyncEnabled),
  });

  const enginesText = (meta.aiEngines && meta.aiEngines.length)
    ? meta.aiEngines.join(' + ')
    : 'Cloudflare Workers AI';
  const initialLang = meta.initialLang === 'en' ? 'en' : 'es';
  const baseUrl = (meta.baseUrl || 'https://models.agentmine.org').replace(/\/$/, '');
  const titleText = initialLang === 'en'
    ? 'AgentMine Models — Self-Updating AI Video, Voice & Avatar Pricing ($/s) & Benchmarks Directory'
    : 'AgentMine Models — Directorio IA Auto-Actualizable de Proveedores, Precios ($/s) y Benchmarks';
  const descText = initialLang === 'en'
    ? 'Compare AI video, voice, avatar, and real-time world model providers by $/second, native audio support, and Artificial Analysis Elo benchmarks. Machine-readable JSON API & /llms.txt for AI agents.'
    : 'Compara variantes de modelos de video IA (MiniMax H3 Max Turbo, H3 Max, Reactor FastH3, Wan 3.0, MAGI-2, Kling, Seedance), audio nativo, precios por segundo ($/s) y benchmarks Elo. Auto-actualizado con IA.';
  const jsonLd = safeJson({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'AgentMine Models — Live AI Inference Pricing & Benchmarks Directory',
    description: descText,
    url: `${baseUrl}/`,
    inLanguage: ['es', 'en'],
    dateModified: catalog.updated_at,
    creator: { '@type': 'Organization', name: 'AgentMine', url: 'https://agentmine.org' },
    distribution: [
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${baseUrl}/api/models` },
      { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: `${baseUrl}/api/compare` },
      { '@type': 'DataDownload', encodingFormat: 'text/plain', contentUrl: `${baseUrl}/llms.txt` },
    ],
  });

  return `<!doctype html>
<html lang="${initialLang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${titleText}</title>
  <link rel="canonical" href="${baseUrl}/" />
  <link rel="alternate" hreflang="es" href="${baseUrl}/" />
  <link rel="alternate" hreflang="en" href="${baseUrl}/?lang=en" />
  <link rel="alternate" hreflang="x-default" href="${baseUrl}/" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%2325f4ee'/%3E%3Cstop offset='1' stop-color='%23fe2c55'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='32' height='32' rx='8' fill='url(%23g)'/%3E%3Ctext x='16' y='22' text-anchor='middle' font-family='sans-serif' font-weight='900' font-size='18' fill='%23070910'%3EM%3C/text%3E%3C/svg%3E" />
  <meta name="description" content="${descText}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${titleText}" />
  <meta property="og:description" content="${descText}" />
  <meta property="og:url" content="${baseUrl}/" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${titleText}" />
  <meta name="twitter:description" content="${descText}" />
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    :root {
      --bg: #070910;
      --surface: #0f1320;
      --surface-2: #161c2e;
      --border: rgba(255, 255, 255, 0.09);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #fe2c55;
      --cyan: #25f4ee;
      --green: #10b981;
      --amber: #f59e0b;
      --purple: #a78bfa;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(circle at 12% 0%, rgba(37, 244, 238, 0.09), transparent 36%),
        radial-gradient(circle at 88% 8%, rgba(254, 44, 85, 0.1), transparent 34%),
        var(--bg);
      color: var(--text);
      min-height: 100vh;
    }
    a { color: inherit; text-decoration: none; }
    button { font-family: inherit; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(7, 9, 16, 0.88);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      max-width: 1200px;
      margin: 0 auto;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: -0.02em;
    }
    .brand-icon {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--cyan), var(--accent));
      display: grid;
      place-items: center;
      color: #070910;
      font-weight: 900;
      font-size: 15px;
    }
    .eco-nav {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .eco-link {
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      padding: 6px 10px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface);
      transition: all 0.15s;
      cursor: pointer;
    }
    .eco-link:hover { color: var(--text); border-color: rgba(255,255,255,0.22); }
    .eco-link.active {
      color: #070910;
      background: var(--cyan);
      border-color: var(--cyan);
    }
    .eco-link.ai-cta {
      color: #ddd6fe;
      background: rgba(167, 139, 250, 0.14);
      border-color: rgba(167, 139, 250, 0.45);
    }
    .eco-link.ai-cta:hover {
      background: rgba(167, 139, 250, 0.25);
      color: #fff;
    }
    .wrap {
      max-width: 1200px;
      margin: 0 auto;
      padding: 24px 16px 64px;
    }
    .hero { margin-bottom: 18px; }
    .hero h1 {
      margin: 0 0 8px;
      font-size: clamp(24px, 4vw, 36px);
      line-height: 1.15;
      letter-spacing: -0.03em;
    }
    .hero p {
      margin: 0;
      color: var(--muted);
      font-size: 14.5px;
      max-width: 840px;
      line-height: 1.5;
    }
    .ai-status-bar {
      margin-top: 14px;
      padding: 11px 14px;
      border-radius: 14px;
      background: rgba(167, 139, 250, 0.08);
      border: 1px solid rgba(167, 139, 250, 0.28);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 12.5px;
    }
    .ai-status-left {
      display: flex;
      align-items: center;
      gap: 9px;
      flex-wrap: wrap;
    }
    .pulse-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--green);
      box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.22);
      flex-shrink: 0;
    }
    .ai-status-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .btn {
      padding: 7px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn:hover { border-color: var(--cyan); color: var(--cyan); }
    .btn.primary {
      background: linear-gradient(135deg, var(--cyan), #38bdf8);
      color: #070910;
      border-color: transparent;
    }
    .btn.primary:hover { filter: brightness(1.08); color: #070910; }
    .btn.purple {
      background: rgba(167, 139, 250, 0.18);
      border-color: rgba(167, 139, 250, 0.45);
      color: #e9d5ff;
    }
    .btn.purple:hover { background: rgba(167, 139, 250, 0.3); color: #fff; }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .top-panels {
      margin-top: 14px;
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 14px;
    }
    .calc-panel, .advisor-panel {
      padding: 15px 16px;
      border-radius: 16px;
      border: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .calc-panel {
      background: linear-gradient(135deg, rgba(37, 244, 238, 0.08), rgba(254, 44, 85, 0.06));
      border-color: rgba(37, 244, 238, 0.24);
    }
    .advisor-panel {
      background: linear-gradient(135deg, rgba(167, 139, 250, 0.09), rgba(37, 244, 238, 0.05));
      border-color: rgba(167, 139, 250, 0.28);
    }
    .calc-controls {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .calc-field {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      color: var(--text);
      font-weight: 600;
    }
    .input, .select, .textarea {
      background: var(--surface);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 8px 11px;
      font-size: 13px;
      outline: none;
      font-family: inherit;
    }
    .input:focus, .select:focus, .textarea:focus { border-color: var(--cyan); }
    .calc-num { width: 74px; text-align: center; font-weight: 700; }
    .advisor-form {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .advisor-input { flex: 1; min-width: 180px; }
    .quick-prompts {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .qchip {
      font-size: 11px;
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid rgba(167, 139, 250, 0.3);
      background: rgba(167, 139, 250, 0.08);
      color: #ddd6fe;
      cursor: pointer;
    }
    .qchip:hover { background: rgba(167, 139, 250, 0.22); }
    .advisor-reply {
      display: none;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(7, 9, 16, 0.65);
      border: 1px solid rgba(167, 139, 250, 0.3);
      font-size: 12.5px;
      line-height: 1.5;
    }
    .advisor-reply.show { display: block; }
    .advisor-recs {
      margin-top: 8px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .controls {
      display: flex;
      flex-direction: column;
      gap: 11px;
      margin: 18px 0 16px;
    }
    .search-row {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    .search-input { flex: 1; min-width: 240px; }
    .pills-row {
      display: flex;
      gap: 7px;
      flex-wrap: wrap;
      align-items: center;
    }
    .pill {
      background: var(--surface);
      color: var(--muted);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .pill:hover { color: var(--text); border-color: rgba(255,255,255,0.24); }
    .pill.active {
      background: rgba(37, 244, 238, 0.16);
      color: var(--cyan);
      border-color: rgba(37, 244, 238, 0.5);
    }
    .pill.toggle-on {
      background: rgba(254, 44, 85, 0.18);
      color: #fda4af;
      border-color: rgba(254, 44, 85, 0.5);
    }
    .pill.h3-pill.toggle-on {
      background: rgba(167, 139, 250, 0.22);
      color: #e9d5ff;
      border-color: rgba(167, 139, 250, 0.6);
    }
    .stats-line {
      font-size: 12.5px;
      color: var(--muted);
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
      gap: 14px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 11px;
      transition: border-color 0.15s, transform 0.15s;
    }
    .card:hover { border-color: rgba(255,255,255,0.22); }
    .card.highlight {
      border-color: rgba(167, 139, 250, 0.75);
      box-shadow: 0 0 0 1px rgba(167, 139, 250, 0.35);
    }
    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .card-title {
      font-size: 16px;
      font-weight: 800;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .card-provider {
      font-size: 12px;
      color: var(--muted);
      margin-top: 3px;
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .family-chip {
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(37, 244, 238, 0.1);
      border: 1px solid rgba(37, 244, 238, 0.32);
      color: var(--cyan);
      cursor: pointer;
    }
    .family-chip:hover { background: rgba(37, 244, 238, 0.22); }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 10.5px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      white-space: nowrap;
    }
    .badge.green { background: rgba(16,185,129,0.16); border-color: rgba(16,185,129,0.4); color: #6ee7b7; }
    .badge.cyan { background: rgba(37,244,238,0.14); border-color: rgba(37,244,238,0.38); color: var(--cyan); }
    .badge.amber { background: rgba(245,158,11,0.16); border-color: rgba(245,158,11,0.4); color: #fcd34d; }
    .badge.red { background: rgba(239,68,68,0.16); border-color: rgba(239,68,68,0.38); color: #fca5a5; }
    .badge.purple { background: rgba(167,139,250,0.16); border-color: rgba(167,139,250,0.4); color: #ddd6fe; }
    .price-box {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: var(--surface-2);
      border: 1px solid var(--border);
    }
    .price-main { font-size: 13px; font-weight: 700; color: var(--text); }
    .price-sub { font-size: 11px; color: var(--muted); margin-top: 2px; }
    .batch-est { text-align: right; flex-shrink: 0; }
    .batch-usd {
      font-size: 15px;
      font-weight: 800;
      color: var(--cyan);
      font-variant-numeric: tabular-nums;
    }
    .batch-lbl { font-size: 10.5px; color: var(--muted); }
    .bench-box {
      padding: 9px 11px;
      border-radius: 12px;
      background: rgba(245, 158, 11, 0.08);
      border: 1px solid rgba(245, 158, 11, 0.28);
      font-size: 11.5px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .bench-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      flex-wrap: wrap;
    }
    .bench-elos {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .audio-box {
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(255,255,255,0.025);
      border: 1px solid var(--border);
      font-size: 12px;
      line-height: 1.45;
    }
    .audio-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
      flex-wrap: wrap;
    }
    .meta-list {
      font-size: 12px;
      color: var(--muted);
      line-height: 1.5;
    }
    .meta-list strong { color: var(--text); }
    .endpoints-row {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .ep-chip {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      background: rgba(37, 244, 238, 0.07);
      border: 1px solid rgba(37, 244, 238, 0.22);
      color: #a5f3fc;
      padding: 2px 7px;
      border-radius: 6px;
      cursor: pointer;
    }
    .ep-chip:hover { background: rgba(37, 244, 238, 0.18); }
    .card-foot {
      margin-top: auto;
      padding-top: 8px;
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 11.5px;
      color: var(--muted);
    }
    .visit-btn {
      padding: 5px 10px;
      border-radius: 8px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--text);
      font-weight: 700;
      font-size: 11.5px;
    }
    .visit-btn:hover { border-color: var(--cyan); color: var(--cyan); }
    .api-footer {
      margin-top: 36px;
      padding: 18px;
      border-radius: 16px;
      background: var(--surface);
      border: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      font-size: 12.5px;
      color: var(--muted);
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      background: var(--surface-2);
      padding: 2px 6px;
      border-radius: 6px;
      color: var(--cyan);
      font-size: 11.5px;
    }
    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(3, 5, 12, 0.78);
      backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 680px;
      max-height: 88vh;
      overflow-y: auto;
      background: var(--surface);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 18px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .modal-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    .modal-tabs {
      display: flex;
      gap: 8px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 10px;
    }
    .history-item {
      padding: 12px;
      border-radius: 12px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      font-size: 12.5px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .form-grid {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .form-label {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
    }
    .sync-out {
      padding: 11px 12px;
      border-radius: 10px;
      background: rgba(7, 9, 16, 0.7);
      border: 1px solid var(--border);
      font-size: 12px;
      display: none;
      line-height: 1.5;
    }
    .sync-out.show { display: block; }
    /* Floating AI Chat Button & Slide-over Drawer */
    .chat-fab {
      position: fixed;
      right: 22px;
      bottom: 22px;
      z-index: 50;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 13px 18px;
      border-radius: 999px;
      border: 1px solid rgba(37, 244, 238, 0.55);
      background: linear-gradient(135deg, #131c33, #24163b);
      color: #fff;
      font-weight: 800;
      font-size: 13.5px;
      cursor: pointer;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 24px rgba(37, 244, 238, 0.22);
      transition: transform 0.16s, box-shadow 0.16s;
    }
    .chat-fab:hover {
      transform: translateY(-2px);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65), 0 0 32px rgba(167, 139, 250, 0.35);
    }
    .chat-fab-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--cyan);
      box-shadow: 0 0 0 4px rgba(37, 244, 238, 0.22);
    }
    .chat-drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 70;
      background: rgba(3, 5, 12, 0.65);
      backdrop-filter: blur(5px);
      display: none;
      justify-content: flex-end;
    }
    .chat-drawer-backdrop.open { display: flex; }
    .chat-drawer {
      width: 100%;
      max-width: 470px;
      height: 100%;
      background: #0b0f1c;
      border-left: 1px solid rgba(255, 255, 255, 0.14);
      display: flex;
      flex-direction: column;
      box-shadow: -12px 0 40px rgba(0, 0, 0, 0.6);
    }
    .chat-head {
      padding: 15px 16px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      background: linear-gradient(135deg, rgba(37, 244, 238, 0.08), rgba(167, 139, 250, 0.09));
    }
    .chat-admin-bar {
      padding: 8px 14px;
      border-bottom: 1px solid var(--border);
      background: rgba(255, 255, 255, 0.02);
      font-size: 11.5px;
      color: var(--muted);
    }
    .chat-admin-bar summary {
      cursor: pointer;
      font-weight: 600;
      user-select: none;
    }
    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .chat-msg {
      max-width: 94%;
      padding: 11px 13px;
      border-radius: 14px;
      font-size: 13px;
      line-height: 1.5;
      word-break: break-word;
    }
    .chat-msg.user {
      align-self: flex-end;
      background: linear-gradient(135deg, rgba(37, 244, 238, 0.2), rgba(56, 189, 248, 0.16));
      border: 1px solid rgba(37, 244, 238, 0.35);
      color: #f8fafc;
    }
    .chat-msg.assistant {
      align-self: flex-start;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .url-status-list {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-bottom: 8px;
    }
    .url-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
      padding: 5px 8px;
      border-radius: 8px;
      background: rgba(16, 185, 129, 0.12);
      border: 1px solid rgba(16, 185, 129, 0.35);
      color: #a7f3d0;
    }
    .url-pill.err {
      background: rgba(239, 68, 68, 0.12);
      border-color: rgba(239, 68, 68, 0.35);
      color: #fca5a5;
    }
    .proposal-card {
      margin-top: 10px;
      padding: 10px 11px;
      border-radius: 12px;
      background: rgba(7, 9, 16, 0.72);
      border: 1px solid rgba(167, 139, 250, 0.42);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .proposal-item {
      padding: 7px 9px;
      border-radius: 9px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border);
      font-size: 11.5px;
    }
    .proposal-actions {
      display: flex;
      gap: 7px;
      flex-wrap: wrap;
      align-items: center;
    }
    .chat-starters {
      padding: 0 14px 10px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .chat-composer {
      padding: 12px 14px;
      border-top: 1px solid var(--border);
      background: var(--surface);
      display: flex;
      gap: 8px;
      align-items: flex-end;
    }
    .chat-composer textarea {
      flex: 1;
      resize: none;
      min-height: 42px;
      max-height: 110px;
      line-height: 1.4;
    }
    @media (max-width: 860px) {
      .top-panels { grid-template-columns: 1fr; }
    }
    .compare-strip {
      margin: 14px 0 18px;
      padding: 14px;
      border-radius: 16px;
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.08), rgba(37, 244, 238, 0.06));
      border: 1px solid rgba(37, 244, 238, 0.22);
    }
    .compare-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 10px;
    }
    .compare-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .compare-card {
      background: rgba(15, 19, 32, 0.86);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 10px 12px;
      cursor: pointer;
      transition: border-color 0.15s, transform 0.15s;
      text-align: left;
      color: var(--text);
    }
    .compare-card:hover {
      border-color: var(--cyan);
      transform: translateY(-1px);
    }
    .compare-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--cyan);
    }
    .compare-model {
      font-size: 13.5px;
      font-weight: 800;
      margin: 4px 0 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .compare-meta {
      font-size: 11.5px;
      color: var(--muted);
    }
    @media (max-width: 900px) {
      .compare-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 600px) {
      .grid { grid-template-columns: 1fr; }
      .compare-grid { grid-template-columns: 1fr; }
      .price-box { flex-direction: column; align-items: flex-start; }
      .batch-est { text-align: left; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="/">
        <span class="brand-icon">M</span>
        <span>AgentMine Models</span>
      </a>
      <nav class="eco-nav">
        <a class="eco-link" href="https://agentmine.org">⛏️ AgentMine</a>
        <a class="eco-link" href="https://shorts.agentmine.org">🎬 Shorts</a>
        <a class="eco-link active" href="/">📡 Models</a>
        <a class="eco-link" href="https://github.com/agentmineorg/agentmine-browser-bridge" target="_blank" rel="noopener">🔌 Bridge</a>
        <a class="eco-link" href="/api/compare" target="_blank" rel="noopener">$/s API</a>
        <a class="eco-link" href="/llms.txt" target="_blank" rel="noopener">llms.txt</a>
        <button type="button" class="eco-link" id="lang-toggle-btn" title="Switch ES / EN">🌐 ${initialLang.toUpperCase()}</button>
        <button type="button" class="eco-link ai-cta" id="open-chat-nav">💬 Hablar con la IA</button>
        <button type="button" class="eco-link" id="open-ai-modal-nav">⚙️ Auto-Sync</button>
        <a class="eco-link" href="/admin">🔐 Admin</a>
      </nav>
    </div>
  </header>

  <main class="wrap">
    <section class="hero">
      <h1 id="hero-title">Directorio Auto-Actualizable de Inferencia IA</h1>
      <p id="hero-subtitle">
        Compara proveedores, <strong>variantes específicas (MiniMax H3 Max Turbo, H3 Max en fal.ai, FastH3 en Reactor, Atmee V2/V1, Wan 3.0, MAGI-2, Seedance, Kling)</strong>,
        audio nativo, precios por segundo y <strong>benchmarks Artificial Analysis Video Arena</strong>.
      </p>

      <div class="ai-status-bar">
        <div class="ai-status-left">
          <span class="pulse-dot" title="Cron diario activo"></span>
          <span><strong>IA Auto-Actualizable activa</strong> · Cron diario (<code>06:00 UTC</code>)</span>
          <span class="badge purple">🧠 ${enginesText}</span>
          <span id="last-sync-badge" class="badge cyan">Catálogo ${catalog.updated_at}</span>
        </div>
        <div class="ai-status-actions">
          <button type="button" class="btn primary" id="open-chat-bar">💬 Hablar con la IA / Leer URL</button>
          <button type="button" class="btn" id="open-history-btn">📜 Historial IA</button>
          <button type="button" class="btn purple" id="open-sync-btn">✨ Sync Completo</button>
        </div>
      </div>

      <div class="top-panels">
        <div class="calc-panel">
          <div>
            <div style="font-weight:800;font-size:14px;">🧮 Calculadora de lote en vivo</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">Ajusta clips y duración para comparar el costo real entre variantes (ej. H3 Max vs H3 Max Turbo).</div>
          </div>
          <div class="calc-controls">
            <label class="calc-field">
              Videos:
              <input id="calc-count" class="input calc-num" type="number" min="1" max="1000" value="30" />
            </label>
            <label class="calc-field">
              Segundos c/u:
              <input id="calc-sec" class="input calc-num" type="number" min="1" max="180" value="10" />
            </label>
            <span id="calc-total-sec" class="badge cyan">300 s totales</span>
          </div>
        </div>

        <div class="advisor-panel">
          <div>
            <div style="font-weight:800;font-size:14px;">💬 Habla con la IA o pega una URL</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">Pregunta sobre modelos o pega un enlace (ej. <code>atmee.ai/pricing</code>) para leerlo en vivo y proponer cambios.</div>
          </div>
          <form class="advisor-form" id="advisor-form">
            <input id="advisor-q" class="input advisor-input" type="text" maxlength="900" placeholder="Pregunta algo o pega https://... para analizarla…" />
            <button type="submit" class="btn primary" id="advisor-btn">Enviar</button>
          </form>
          <div class="quick-prompts">
            <button type="button" class="qchip" data-open-chat="Analiza https://www.atmee.ai/pricing y dime qué modelos y precios tiene">🔗 Leer atmee.ai/pricing</button>
            <button type="button" class="qchip" data-ask="Compara MiniMax H3 Max Turbo en fal vs H3 Max vs FastH3 en Reactor">Variantes H3</button>
            <button type="button" class="qchip" data-ask="¿Qué modelos lideran en Artificial Analysis Video Arena Elo?">Top Benchmarks</button>
          </div>
          <div class="advisor-reply" id="advisor-reply"></div>
        </div>
      </div>
    </section>

    <section class="compare-strip" aria-label="Best value comparison">
      <div class="compare-head">
        <div>
          <strong id="compare-title" style="font-size:14px;">🏆 Comparativa en vivo: Mejor $/segundo y Calidad</strong>
          <span id="compare-sub" style="font-size:12px;color:var(--muted);margin-left:8px;">Datos listos para humanos y routers autónomos</span>
        </div>
        <a class="eco-link" href="/api/compare" target="_blank" rel="noopener">GET /api/compare ↗</a>
      </div>
      <div class="compare-grid" id="compare-grid"></div>
    </section>

    <section class="controls">
      <div class="search-row">
        <input id="q" class="input search-input" type="search" placeholder="Buscar variante, proveedor, endpoint o benchmark (ej.: H3 Max Turbo, Reactor, FastH3, fal, MAGI-2, Wan 3.0)…" />
        <select id="sort" class="select">
          <option value="price_asc">Ordenar: Más barato ($/s)</option>
          <option value="elo_desc">Ordenar: Mejor Benchmark (Elo)</option>
          <option value="dur_desc">Ordenar: Mayor duración</option>
          <option value="name_asc">Ordenar: Nombre A–Z</option>
        </select>
      </div>

      <div class="pills-row" id="cat-pills">
        <button type="button" class="pill active" data-cat="all">Todos</button>
        <button type="button" class="pill" data-cat="video">🎬 Video</button>
        <button type="button" class="pill" data-cat="avatar">👤 Avatares</button>
        <button type="button" class="pill" data-cat="voice">🗣️ Voz & Emociones</button>
        <button type="button" class="pill" data-cat="realtime">⚡ Tiempo real / Infinito</button>
        <button type="button" class="pill" data-cat="aggregator">🔌 Agregadores</button>
      </div>

      <div class="pills-row" id="audio-pills">
        <button type="button" class="pill h3-pill" id="h3-family-pill">🧬 Solo Variantes MiniMax H3</button>
        <button type="button" class="pill" data-flag="has_benchmark">🏆 Con Benchmark Elo</button>
        <button type="button" class="pill" data-flag="native_audio">🔊 Solo audio nativo</button>
        <button type="button" class="pill" data-flag="audio_driven">🎙️ Audio externo / Lip-Sync</button>
        <button type="button" class="pill" data-flag="emotion">🎭 Control de emociones</button>
        <button type="button" class="pill" data-flag="realtime">⚡ Tiempo real</button>
        <span id="active-family-pill" style="display:none;"></span>
      </div>
    </section>

    <div class="stats-line">
      <span id="result-count">Cargando catálogo…</span>
      <span id="updated-line">Última actualización: <strong>${catalog.updated_at}</strong></span>
    </div>

    <section id="grid" class="grid"></section>

    <footer class="api-footer">
      <div id="footer-api-text">
        <strong>Para agentes y apps:</strong>
        consulta <code>GET /api/models?family=minimax-h3</code>, <code>GET /api/compare</code>, <code>GET /api/changelog</code>, <code>POST /api/ask</code>, <code>/llms.txt</code> o <code>/SKILL.md</code>.
      </div>
      <div>Parte del ecosistema <a href="https://agentmine.org" style="color:var(--cyan);font-weight:700;">AgentMine.org</a></div>
    </footer>
  </main>

  <!-- AI Sync & Changelog Modal -->
  <div class="modal-backdrop" id="ai-modal" role="dialog" aria-modal="true" aria-labelledby="ai-modal-title">
    <div class="modal">
      <div class="modal-head">
        <div>
          <h2 id="ai-modal-title" style="margin:0;font-size:18px;">🤖 Motor de Auto-Actualización IA</h2>
          <div style="font-size:12px;color:var(--muted);margin-top:2px;">
            Busca nuevos proveedores, variantes (fal, Reactor, WaveSpeed…), precios y benchmarks Elo automáticamente.
          </div>
        </div>
        <button type="button" class="btn" id="close-ai-modal">Cerrar ✕</button>
      </div>

      <div class="modal-tabs">
        <button type="button" class="pill active" data-tab="history">📜 Historial de Actualizaciones</button>
        <button type="button" class="pill" data-tab="sync">✨ Ejecutar Sync IA Ahora</button>
      </div>

      <div id="tab-history"></div>

      <div id="tab-sync" style="display:none;">
        <form class="form-grid" id="sync-form">
          <label class="form-label">
            Modo de actualización
            <select id="sync-mode" class="select">
              <option value="full">Completo (nuevos modelos, variantes, precios y benchmarks)</option>
              <option value="variants">Solo Variantes y Proveedores (fal.ai, Reactor, WaveSpeed, MiniMax…)</option>
              <option value="benchmarks">Solo Benchmarks (Artificial Analysis Video Arena Elo y latencia)</option>
            </select>
          </label>
          <label class="form-label">
            Enfoque opcional de investigación (prompt libre)
            <input id="sync-focus" class="input" type="text" maxlength="180" placeholder="Ej.: Busca nuevas variantes de MiniMax H3, Kling 4 y Seedance en fal.ai y Reactor" />
          </label>
          <label class="form-label">
            Clave de Administrador (opcional si ya iniciaste sesión en <a href="/admin" style="color:var(--cyan);text-decoration:underline;">/admin</a>)
            <input id="sync-key" class="input" type="password" autocomplete="off" placeholder="Opcional con sesión /admin activa — o ingresa ADMIN_SECRET" />
          </label>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <span style="font-size:11.5px;color:var(--muted);">El Cron automático diario corre a las 06:00 UTC sin intervención manual.</span>
            <button type="submit" class="btn primary" id="sync-submit-btn">🚀 Sincronizar catálogo con IA</button>
          </div>
          <div class="sync-out" id="sync-out"></div>
        </form>
      </div>
    </div>
  </div>

  <!-- Floating AI Chat Button -->
  <button type="button" class="chat-fab" id="chat-fab" aria-label="Hablar con la IA">
    <span class="chat-fab-dot"></span>
    <span>🤖 Hablar con la IA</span>
  </button>

  <!-- Slide-over AI Chat & URL Reader Drawer -->
  <div class="chat-drawer-backdrop" id="chat-drawer-backdrop" role="dialog" aria-modal="true" aria-labelledby="chat-drawer-title">
    <aside class="chat-drawer">
      <div class="chat-head">
        <div>
          <h2 id="chat-drawer-title" style="margin:0;font-size:16px;">🤖 Hablar con la IA · Lector de URLs</h2>
          <div style="font-size:11.5px;color:var(--muted);margin-top:3px;">
            Pega cualquier URL de precios, docs o benchmarks y analizaré en vivo qué datos actualizar en el directorio.
          </div>
        </div>
        <button type="button" class="btn" id="close-chat-drawer">✕</button>
      </div>

      <details class="chat-admin-bar" id="chat-admin-details">
        <summary>🔑 Sesión Admin (opcional — inicia sesión en <a href="/admin" style="color:var(--cyan);text-decoration:underline;">/admin</a> o pega clave)</summary>
        <div style="margin-top:8px;display:flex;gap:6px;">
          <input id="chat-admin-key" class="input" type="password" autocomplete="off" placeholder="ADMIN_SECRET (o inicia sesión en /admin)" style="flex:1;padding:6px 9px;font-size:12px;" />
          <button type="button" class="btn" id="save-chat-key-btn" style="padding:6px 10px;">Guardar</button>
        </div>
        <div id="chat-key-status" style="margin-top:4px;font-size:11px;color:var(--muted);">
          Si ya iniciaste sesión en <a href="/admin" style="color:var(--cyan);text-decoration:underline;">/admin</a>, tu cookie firmada autoriza los cambios automáticamente.
        </div>
      </details>

      <div class="chat-messages" id="chat-messages">
        <div class="chat-msg assistant">
          <strong>¡Hola! Soy la IA de AgentMine Models.</strong><br/>
          Puedes preguntarme por variantes, costos por lote o benchmarks — o <strong>pegarme una URL</strong> (ej. <code>https://www.atmee.ai/pricing</code> o una página de <code>fal.ai</code> / <code>reactor.inc</code>) y la leeré en vivo para detectar nuevos modelos o cambios de precio.
        </div>
      </div>

      <div class="chat-starters">
        <button type="button" class="qchip" data-chat-send="Revisa https://www.atmee.ai/pricing y dime si hay algo nuevo para actualizar">🔗 Leer atmee.ai/pricing</button>
        <button type="button" class="qchip" data-chat-send="Compara las 4 variantes de MiniMax H3 (Base, H3 Max, H3 Max Turbo y Reactor FastH3)">🧬 Comparar H3</button>
        <button type="button" class="qchip" data-chat-send="¿Cuál es la mejor opción en tiempo real con avatares y emociones?">⚡ Avatares en vivo</button>
      </div>

      <form class="chat-composer" id="chat-form">
        <textarea id="chat-input" class="textarea" rows="2" maxlength="900" placeholder="Escribe un mensaje o pega una URL (https://...)"></textarea>
        <button type="submit" class="btn primary" id="chat-send-btn">Enviar</button>
      </form>
    </aside>
  </div>

  <script>
    let MODELS = ${initialModelsJson};
    let HISTORY = ${initialHistoryJson};
    let META = ${initialMetaJson};

    const state = {
      q: '',
      cat: 'all',
      family: '',
      sort: 'price_asc',
      flags: new Set(),
      highlightedIds: new Set(),
      count: 30,
      sec: 10,
    };

    const CAT_LABELS = {
      video: '🎬 Video',
      avatar: '👤 Avatar',
      voice: '🗣️ Voz / TTS',
      realtime: '⚡ Tiempo real',
      aggregator: '🔌 Agregador',
    };

    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    function bestElo(m) {
      const b = m.benchmarks;
      if (!b) return null;
      const vals = [b.aa_video_t2v_elo, b.aa_video_i2v_elo].filter((v) => typeof v === 'number');
      return vals.length ? Math.max(...vals) : null;
    }

    function audioBadge(m) {
      if (m.audio_mode === 'native') return '<span class="badge green">🔊 Audio nativo</span>';
      if (m.audio_mode === 'audio_driven') return '<span class="badge cyan">🎙️ Audio externo + Lip-Sync</span>';
      if (m.audio_mode === 'voice_only') return '<span class="badge purple">🗣️ Diseño de voz / TTS</span>';
      if (m.audio_mode === 'partial') return '<span class="badge amber">🔉 Audio parcial</span>';
      return '<span class="badge red">🔇 Solo video (mudo)</span>';
    }

    function renderMetaBadges() {
      const badge = document.getElementById('last-sync-badge');
      const updatedLine = document.getElementById('updated-line');
      if (META.last_sync_at) {
        const dt = META.last_sync_at.slice(0, 16).replace('T', ' ') + ' UTC';
        badge.textContent = 'Último Sync IA: ' + dt;
      } else {
        badge.textContent = 'Catálogo verificado: ' + META.updated_at;
      }
      updatedLine.innerHTML = 'Última actualización: <strong>' + esc(META.updated_at) + '</strong>'
        + (META.last_sync_engine ? ' · Motor: <code>' + esc(META.last_sync_engine) + '</code>' : '');
    }

    function updateFamilyPills() {
      const h3Btn = document.getElementById('h3-family-pill');
      h3Btn.classList.toggle('toggle-on', state.family === 'minimax-h3');

      const activeHolder = document.getElementById('active-family-pill');
      if (state.family && state.family !== 'minimax-h3') {
        activeHolder.style.display = 'inline-flex';
        activeHolder.innerHTML = '<button type="button" class="pill toggle-on" id="clear-family-btn">Familia: ' + esc(state.family) + ' ✕</button>';
        document.getElementById('clear-family-btn').addEventListener('click', () => {
          state.family = '';
          updateFamilyPills();
          render();
        });
      } else {
        activeHolder.style.display = 'none';
        activeHolder.innerHTML = '';
      }
    }

    function render() {
      const totalSec = Math.max(1, state.count * state.sec);
      document.getElementById('calc-total-sec').textContent = totalSec + ' s totales';

      const q = state.q.trim().toLowerCase();
      let list = MODELS.filter((m) => {
        if (state.cat !== 'all' && m.category !== state.cat) return false;
        if (state.family && (m.family || '').toLowerCase() !== state.family) return false;
        if (state.flags.has('has_benchmark') && bestElo(m) === null) return false;
        if (state.flags.has('native_audio') && m.audio_mode !== 'native') return false;
        if (state.flags.has('audio_driven') && m.audio_mode !== 'audio_driven') return false;
        if (state.flags.has('emotion') && !m.emotion_control) return false;
        if (state.flags.has('realtime') && !m.realtime) return false;
        if (q) {
          const blob = [
            m.id, m.family, m.name, m.provider, m.origin, m.audio_label,
            m.voice_control_label, m.highlights, m.references_summary,
            m.benchmarks?.rank_label, m.benchmarks?.speed_note,
            ...(m.endpoint_ids || []), ...(m.access_channels || []), ...(m.tags || []),
          ].filter(Boolean).join(' ').toLowerCase();
          if (!blob.includes(q)) return false;
        }
        return true;
      });

      list.sort((a, b) => {
        if (state.sort === 'elo_desc') {
          const ea = bestElo(a) ?? -1;
          const eb = bestElo(b) ?? -1;
          if (eb !== ea) return eb - ea;
          return (a.price_per_sec_usd ?? 999) - (b.price_per_sec_usd ?? 999);
        }
        if (state.sort === 'price_asc') {
          const pa = a.price_per_sec_usd ?? 999;
          const pb = b.price_per_sec_usd ?? 999;
          return pa - pb;
        }
        if (state.sort === 'dur_desc') return (b.max_duration_sec || 0) - (a.max_duration_sec || 0);
        return a.name.localeCompare(b.name);
      });

      document.getElementById('result-count').innerHTML =
        'Mostrando <strong>' + list.length + '</strong> de ' + MODELS.length + ' modelos y variantes';

      const grid = document.getElementById('grid');
      if (!list.length) {
        grid.innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;color:var(--muted);padding:34px;">No hay modelos que coincidan con esos filtros. Prueba quitar algún filtro.</div>';
        return;
      }

      grid.innerHTML = list.map((m) => {
        const batchCost = m.price_per_sec_usd != null
          ? '$' + (m.price_per_sec_usd * totalSec).toFixed(2)
          : 'Por sesión';
        const durLabel = m.max_duration_sec >= 999 ? '∞ Continuo' : ('Hasta ' + m.max_duration_sec + 's');
        const b = m.benchmarks;
        const hasBenchBox = b && (b.aa_video_t2v_elo || b.aa_video_i2v_elo || b.rank_label || b.speed_note);
        const isHi = state.highlightedIds.has(m.id);

        const benchHtml = hasBenchBox ? \`
          <div class="bench-box">
            <div class="bench-top">
              <strong style="color:#fcd34d;">🏆 \${esc(b.rank_label || 'Benchmark verificado')}</strong>
              <div class="bench-elos">
                \${b.aa_video_t2v_elo ? '<span class="badge amber">T2V Elo ' + b.aa_video_t2v_elo + '</span>' : ''}
                \${b.aa_video_i2v_elo ? '<span class="badge amber">I2V Elo ' + b.aa_video_i2v_elo + '</span>' : ''}
              </div>
            </div>
            \${b.speed_note ? '<div style="color:var(--muted);">⚡ ' + esc(b.speed_note) + (b.source ? ' · <em>' + esc(b.source) + '</em>' : '') + '</div>' : ''}
          </div>
        \` : '';

        const endpointsHtml = (m.endpoint_ids && m.endpoint_ids.length) ? \`
          <div class="endpoints-row">
            \${m.endpoint_ids.map((ep) => '<button type="button" class="ep-chip" data-copy="' + esc(ep) + '" title="Copiar endpoint API">' + esc(ep) + '</button>').join('')}
          </div>
        \` : '';

        return \`
          <article class="card \${isHi ? 'highlight' : ''}" data-model-id="\${esc(m.id)}">
            <div class="card-top">
              <div>
                <h2 class="card-title">
                  \${esc(m.name)}
                  \${m.managed_by === 'ai-sync' ? '<span class="badge purple">🤖 IA Sync</span>' : ''}
                </h2>
                <div class="card-provider">
                  <span>\${esc(m.provider)} · \${esc(m.origin)}</span>
                  \${m.family ? '<button type="button" class="family-chip" data-family-click="' + esc(m.family) + '">familia: ' + esc(m.family) + '</button>' : ''}
                </div>
              </div>
              <span class="badge">\${CAT_LABELS[m.category] || esc(m.category)}</span>
            </div>

            <div class="price-box">
              <div>
                <div class="price-main">\${esc(m.price_label)}</div>
                <div class="price-sub">\${durLabel}\${m.resolutions?.length ? ' · ' + esc(m.resolutions.join(', ')) : ''}</div>
              </div>
              <div class="batch-est">
                <div class="batch-usd">\${batchCost}</div>
                <div class="batch-lbl">\${state.count} × \${state.sec}s</div>
              </div>
            </div>

            \${benchHtml}

            <div class="audio-box">
              <div class="audio-head">
                \${audioBadge(m)}
                <div style="display:flex;gap:4px;flex-wrap:wrap;">
                  \${m.emotion_control ? '<span class="badge purple">🎭 Emociones</span>' : ''}
                  \${m.lip_sync ? '<span class="badge cyan">👄 Lip-Sync</span>' : ''}
                  \${m.realtime ? '<span class="badge amber">⚡ Tiempo real</span>' : ''}
                </div>
              </div>
              <div style="color:var(--muted);">\${esc(m.voice_control_label)}</div>
            </div>

            <div class="meta-list">
              <div>\${esc(m.highlights)}</div>
              <div style="margin-top:6px;"><strong>Referencias:</strong> \${esc(m.references_summary)}</div>
              <div><strong>Acceso API:</strong> \${esc((m.access_channels || []).join(' · '))}</div>
              \${endpointsHtml}
            </div>

            <div class="card-foot">
              <span>\${m.aspect_ratios?.length ? 'Formatos: ' + esc(m.aspect_ratios.join(', ')) : 'Audio / TTS'}</span>
              <a class="visit-btn" href="\${esc(m.url)}" target="_blank" rel="noopener">Sitio oficial ↗</a>
            </div>
          </article>
        \`;
      }).join('');

      grid.querySelectorAll('[data-family-click]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const fam = btn.dataset.familyClick.toLowerCase();
          state.family = state.family === fam ? '' : fam;
          updateFamilyPills();
          render();
        });
      });

      grid.querySelectorAll('[data-copy]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const val = btn.dataset.copy;
          try {
            await navigator.clipboard.writeText(val);
            const prev = btn.textContent;
            btn.textContent = '✓ Copiado';
            setTimeout(() => { btn.textContent = prev; }, 1100);
          } catch {}
        });
      });
    }

    function renderHistory() {
      const box = document.getElementById('tab-history');
      if (!HISTORY.length) {
        box.innerHTML = '<div class="history-item"><strong>Sin sincronizaciones automáticas aún</strong><div style="color:var(--muted);">El catálogo actual proviene de la base verificada del ' + esc(META.updated_at) + '. El Cron diario (06:00 UTC) registrará aquí cada actualización con sus fuentes web.</div></div>';
        return;
      }
      box.innerHTML = '<div style="display:flex;flex-direction:column;gap:10px;">' + HISTORY.map((h) => {
        const srcs = (h.sources || []).slice(0, 5).map((s) => {
          const url = typeof s === 'string' ? s : s.url;
          const title = typeof s === 'string' ? s : (s.title || s.url);
          return '<a href="' + esc(url) + '" target="_blank" rel="noopener" style="color:var(--cyan);text-decoration:underline;">' + esc(title) + '</a>';
        }).join(' · ');
        return \`
          <div class="history-item">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong>\${esc(h.at?.slice(0, 16).replace('T', ' ') + ' UTC')}</strong>
              <span class="badge purple">\${esc(h.engine)}</span>
            </div>
            <div>\${esc(h.summary)}</div>
            <div style="color:var(--muted);font-size:11.5px;">
              Trigger: <code>\${esc(h.trigger)}</code> · Nuevos: <strong>\${(h.added || []).length}</strong> · Actualizados: <strong>\${(h.updated || []).length}</strong> · Total: <strong>\${h.total_models}</strong>
            </div>
            \${srcs ? '<div style="font-size:11.5px;color:var(--muted);">Fuentes: ' + srcs + '</div>' : ''}
          </div>
        \`;
      }).join('') + '</div>';
    }

    // Modal controls
    const modal = document.getElementById('ai-modal');
    function openModal(tab = 'history') {
      modal.classList.add('open');
      switchTab(tab);
      renderHistory();
    }
    function closeModal() { modal.classList.remove('open'); }
    function switchTab(tab) {
      document.querySelectorAll('.modal-tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      document.getElementById('tab-history').style.display = tab === 'history' ? 'block' : 'none';
      document.getElementById('tab-sync').style.display = tab === 'sync' ? 'block' : 'none';
    }

    document.getElementById('open-ai-modal-nav').addEventListener('click', () => openModal('sync'));
    document.getElementById('open-sync-btn').addEventListener('click', () => openModal('sync'));
    document.getElementById('open-history-btn').addEventListener('click', () => openModal('history'));
    document.getElementById('close-ai-modal').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.querySelectorAll('.modal-tabs [data-tab]').forEach((b) => {
      b.addEventListener('click', () => switchTab(b.dataset.tab));
    });

    // Live AI Advisor
    async function runAdvisor(question) {
      const replyBox = document.getElementById('advisor-reply');
      const btn = document.getElementById('advisor-btn');
      const qInput = document.getElementById('advisor-q');
      qInput.value = question;
      btn.disabled = true;
      replyBox.classList.add('show');
      replyBox.innerHTML = '<span style="color:var(--muted);">🧠 Consultando catálogo y benchmarks en vivo…</span>';

      try {
        const res = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al consultar IA');

        state.highlightedIds = new Set(data.recommended_ids || []);
        const recChips = (data.recommended_ids || []).map((id) => {
          const found = MODELS.find((m) => m.id === id);
          return '<button type="button" class="qchip" data-jump="' + esc(id) + '">↳ ' + esc(found?.name || id) + '</button>';
        }).join('');

        replyBox.innerHTML =
          '<div>' + esc(data.answer) + '</div>' +
          (recChips ? '<div class="advisor-recs"><span style="font-size:11px;color:var(--muted);">Recomendados:</span>' + recChips + '</div>' : '') +
          '<div style="font-size:10.5px;color:var(--muted);margin-top:6px;">Motor: <code>' + esc(data.engine) + '</code></div>';

        replyBox.querySelectorAll('[data-jump]').forEach((chip) => {
          chip.addEventListener('click', () => {
            state.q = chip.dataset.jump;
            document.getElementById('q').value = chip.dataset.jump;
            state.cat = 'all';
            state.family = '';
            updateFamilyPills();
            render();
          });
        });
        render();
      } catch (err) {
        replyBox.innerHTML = '<span style="color:#fca5a5;">⚠️ ' + esc(err.message) + '</span>';
      } finally {
        btn.disabled = false;
      }
    }

    document.getElementById('advisor-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('advisor-q').value.trim();
      if (!q) return;
      if (/https?:\\/\\//i.test(q)) {
        openChatDrawer();
        sendChatMessage(q);
        document.getElementById('advisor-q').value = '';
        return;
      }
      runAdvisor(q);
    });
    document.querySelectorAll('.quick-prompts [data-ask]').forEach((chip) => {
      chip.addEventListener('click', () => runAdvisor(chip.dataset.ask));
    });
    document.querySelectorAll('.quick-prompts [data-open-chat]').forEach((chip) => {
      chip.addEventListener('click', () => {
        openChatDrawer();
        sendChatMessage(chip.dataset.openChat);
      });
    });

    // Slide-over AI Chat & URL Reader Drawer
    const chatBackdrop = document.getElementById('chat-drawer-backdrop');
    const chatMessagesEl = document.getElementById('chat-messages');
    const chatInputEl = document.getElementById('chat-input');
    const chatSendBtn = document.getElementById('chat-send-btn');
    const chatAdminKeyEl = document.getElementById('chat-admin-key');
    const chatKeyStatusEl = document.getElementById('chat-key-status');
    const chatHistory = [];
    const proposalStore = new Map();

    try {
      const savedKey = sessionStorage.getItem('agentmine_models_admin_key');
      if (savedKey) {
        chatAdminKeyEl.value = savedKey;
        chatKeyStatusEl.textContent = '✓ Clave cargada para esta sesión.';
      }
    } catch {}

    function openChatDrawer() {
      chatBackdrop.classList.add('open');
      setTimeout(() => chatInputEl.focus(), 60);
    }
    function closeChatDrawer() {
      chatBackdrop.classList.remove('open');
    }

    document.getElementById('chat-fab').addEventListener('click', openChatDrawer);
    document.getElementById('open-chat-nav').addEventListener('click', openChatDrawer);
    document.getElementById('open-chat-bar').addEventListener('click', openChatDrawer);
    document.getElementById('close-chat-drawer').addEventListener('click', closeChatDrawer);
    chatBackdrop.addEventListener('click', (e) => { if (e.target === chatBackdrop) closeChatDrawer(); });

    document.getElementById('save-chat-key-btn').addEventListener('click', () => {
      const k = chatAdminKeyEl.value.trim();
      try {
        if (k) {
          sessionStorage.setItem('agentmine_models_admin_key', k);
          chatKeyStatusEl.textContent = '✓ Clave guardada para esta pestaña.';
        } else {
          sessionStorage.removeItem('agentmine_models_admin_key');
          chatKeyStatusEl.textContent = 'Clave limpiada.';
        }
      } catch {}
    });

    function appendChatBubble(role, html) {
      const div = document.createElement('div');
      div.className = 'chat-msg ' + role;
      div.innerHTML = html;
      chatMessagesEl.appendChild(div);
      chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
      return div;
    }

    async function refreshCatalogFromServer() {
      const [modelsResp, histResp] = await Promise.all([
        fetch('/api/models?t=' + Date.now()).then((r) => r.json()),
        fetch('/api/changelog?t=' + Date.now()).then((r) => r.json()),
      ]);
      if (Array.isArray(modelsResp.models)) MODELS = modelsResp.models;
      if (Array.isArray(histResp.history)) HISTORY = histResp.history;
      META.updated_at = modelsResp.updated_at || META.updated_at;
      META.last_sync_at = modelsResp.last_sync_at || META.last_sync_at;
      META.last_sync_engine = modelsResp.last_sync_engine || META.last_sync_engine;
      renderMetaBadges();
      renderHistory();
      render();
    }

    async function applyProposal(propId, btnEl, statusEl) {
      const entry = proposalStore.get(propId);
      if (!entry) return;
      const key = chatAdminKeyEl.value.trim() || document.getElementById('sync-key').value.trim();

      btnEl.disabled = true;
      statusEl.innerHTML = '<span style="color:var(--cyan);">⏳ Guardando cambios en el catálogo en vivo…</span>';
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (key) headers.Authorization = 'Bearer ' + key;
        const res = await fetch('/api/admin/apply-patch', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ patch: entry.patch, sources: entry.sources }),
        });
        const data = await res.json();
        if (res.status === 401) {
          document.getElementById('chat-admin-details').open = true;
          throw new Error('Inicia sesión en /admin o ingresa la clave admin arriba.');
        }
        if (!res.ok) throw new Error(data.error || 'Error aplicando cambios');
        btnEl.textContent = '✅ Aplicado al catálogo';
        statusEl.innerHTML = '<span style="color:#6ee7b7;">✅ ¡Catálogo actualizado! Nuevos: ' + (data.added || []).length + ' · Actualizados: ' + (data.updated || []).length + '</span>';
        await refreshCatalogFromServer();
      } catch (err) {
        btnEl.disabled = false;
        statusEl.innerHTML = '<span style="color:#fca5a5;">⚠️ ' + esc(err.message) + '</span>';
      }
    }

    async function sendChatMessage(rawText) {
      const message = String(rawText || '').trim();
      if (!message) return;
      chatInputEl.value = '';
      chatSendBtn.disabled = true;

      appendChatBubble('user', esc(message).replace(/(https?:\\/\\/[^\\s]+)/g, '<code style="word-break:break-all;">$1</code>'));
      const hasUrl = /https?:\\/\\//i.test(message);
      const pendingBubble = appendChatBubble(
        'assistant',
        '<span style="color:var(--muted);">' + (hasUrl ? '🔎 Leyendo URL en vivo y analizando precios/modelos contra el catálogo…' : '🧠 Pensando con el catálogo en vivo…') + '</span>'
      );

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, history: chatHistory.slice(-6) }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Error al hablar con la IA');

        chatHistory.push({ role: 'user', text: message });
        chatHistory.push({ role: 'assistant', text: data.reply || '' });

        let html = '';

        // Show fetched URL status pills
        if (Array.isArray(data.fetched_urls) && data.fetched_urls.length) {
          html += '<div class="url-status-list">' + data.fetched_urls.map((u) => {
            if (u.ok) {
              const kb = (u.chars_extracted / 1000).toFixed(1) + 'k chars';
              return '<div class="url-pill"><span>✅ Leído: <strong>' + esc(u.title || u.url) + '</strong></span><span>' + esc(kb) + '</span></div>';
            }
            return '<div class="url-pill err"><span>⚠️ No se pudo leer ' + esc(u.url) + '</span></div>';
          }).join('') + '</div>';
        }

        html += '<div style="white-space:pre-line;">' + esc(data.reply) + '</div>';

        // Recommended existing models chips
        if (Array.isArray(data.recommended_ids) && data.recommended_ids.length) {
          state.highlightedIds = new Set(data.recommended_ids);
          render();
          html += '<div class="advisor-recs" style="margin-top:8px;">' + data.recommended_ids.map((id) => {
            const found = MODELS.find((m) => m.id === id);
            return '<button type="button" class="qchip" data-chat-jump="' + esc(id) + '">↳ ' + esc(found?.name || id) + '</button>';
          }).join('') + '</div>';
        }

        // Proposed patch preview + 1-click apply
        if (data.proposed_patch && ((data.proposed_patch.upsert_models || []).length || (data.proposed_patch.benchmark_updates || []).length)) {
          const propId = 'prop_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
          const sources = (data.fetched_urls || []).filter((u) => u.ok).map((u) => ({ title: u.title || u.url, url: u.url }));
          proposalStore.set(propId, { patch: data.proposed_patch, sources });

          const itemsHtml = (data.proposed_patch.upsert_models || []).map((m) => {
            const actionBadge = m._action === 'update'
              ? '<span class="badge cyan">↻ Actualizar</span>'
              : '<span class="badge green">+ Nuevo</span>';
            return '<div class="proposal-item">' +
              '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;flex-wrap:wrap;">' +
                '<strong>' + esc(m.name) + '</strong>' + actionBadge +
              '</div>' +
              '<div style="color:var(--muted);margin-top:2px;">' + esc(m.provider) + ' · ' + esc(m.price_label) + '</div>' +
              (m.highlights ? '<div style="color:var(--muted);margin-top:3px;">' + esc(m.highlights.slice(0, 150)) + '</div>' : '') +
            '</div>';
          }).join('');

          const benchHtml = (data.proposed_patch.benchmark_updates || []).map((b) =>
            '<div class="proposal-item"><strong>🏆 Benchmark ' + esc(b.id) + '</strong>: ' +
              esc(b.benchmarks?.rank_label || '') +
              (b.benchmarks?.aa_video_t2v_elo ? ' · T2V ' + b.benchmarks.aa_video_t2v_elo : '') +
              (b.benchmarks?.aa_video_i2v_elo ? ' · I2V ' + b.benchmarks.aa_video_i2v_elo : '') +
            '</div>'
          ).join('');

          html += '<div class="proposal-card">' +
            '<div style="font-weight:800;font-size:12px;color:#e9d5ff;">📋 Propuesta de actualización detectada</div>' +
            '<div style="font-size:11.5px;color:var(--muted);">' + esc(data.proposed_patch.summary) + '</div>' +
            itemsHtml + benchHtml +
            '<div class="proposal-actions">' +
              '<button type="button" class="btn primary" data-apply-prop="' + propId + '">✅ Aplicar al catálogo</button>' +
              '<button type="button" class="btn" data-copy-prop="' + propId + '">📋 Copiar JSON</button>' +
            '</div>' +
            '<div data-prop-status="' + propId + '" style="font-size:11.5px;"></div>' +
          '</div>';
        }

        html += '<div style="font-size:10.5px;color:var(--muted);margin-top:7px;">Motor: <code>' + esc(data.engine) + '</code></div>';
        pendingBubble.innerHTML = html;

        pendingBubble.querySelectorAll('[data-chat-jump]').forEach((chip) => {
          chip.addEventListener('click', () => {
            state.q = chip.dataset.chatJump;
            document.getElementById('q').value = chip.dataset.chatJump;
            state.cat = 'all';
            state.family = '';
            updateFamilyPills();
            render();
            closeChatDrawer();
          });
        });

        pendingBubble.querySelectorAll('[data-apply-prop]').forEach((btn) => {
          const pid = btn.dataset.applyProp;
          const st = pendingBubble.querySelector('[data-prop-status="' + pid + '"]');
          btn.addEventListener('click', () => applyProposal(pid, btn, st));
        });

        pendingBubble.querySelectorAll('[data-copy-prop]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const entry = proposalStore.get(btn.dataset.copyProp);
            if (!entry) return;
            try {
              await navigator.clipboard.writeText(JSON.stringify(entry.patch, null, 2));
              const prev = btn.textContent;
              btn.textContent = '✓ Copiado';
              setTimeout(() => { btn.textContent = prev; }, 1200);
            } catch {}
          });
        });

        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
      } catch (err) {
        pendingBubble.innerHTML = '<span style="color:#fca5a5;">⚠️ ' + esc(err.message) + '</span>';
      } finally {
        chatSendBtn.disabled = false;
      }
    }

    document.getElementById('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      sendChatMessage(chatInputEl.value);
    });
    chatInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage(chatInputEl.value);
      }
    });
    document.querySelectorAll('[data-chat-send]').forEach((btn) => {
      btn.addEventListener('click', () => sendChatMessage(btn.dataset.chatSend));
    });

    // Admin AI Sync form
    document.getElementById('sync-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const mode = document.getElementById('sync-mode').value;
      const focus = document.getElementById('sync-focus').value.trim();
      const key = document.getElementById('sync-key').value.trim();
      const btn = document.getElementById('sync-submit-btn');
      const out = document.getElementById('sync-out');

      btn.disabled = true;
      out.classList.add('show');
      out.innerHTML = '<span style="color:var(--cyan);">🔎 Investigando proveedores, variantes y benchmarks en vivo con IA… (puede tardar 10–25s)</span>';

      try {
        const headers = { 'Content-Type': 'application/json' };
        if (key) headers.Authorization = 'Bearer ' + key;
        const res = await fetch('/api/admin/sync', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ mode, focus }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || data.reason || 'Error en sincronización');

        out.innerHTML =
          '<strong style="color:#6ee7b7;">✅ Catálogo actualizado con éxito</strong><br/>' +
          '<div>' + esc(data.summary) + '</div>' +
          '<div style="color:var(--muted);margin-top:4px;">Motor: <code>' + esc(data.engine) + '</code> · Nuevos: ' + (data.added || []).length + ' · Actualizados: ' + (data.updated || []).length + '</div>';

        // Refresh live catalog & history in place
        const [modelsResp, histResp] = await Promise.all([
          fetch('/api/models').then((r) => r.json()),
          fetch('/api/changelog').then((r) => r.json()),
        ]);
        if (Array.isArray(modelsResp.models)) MODELS = modelsResp.models;
        if (Array.isArray(histResp.history)) HISTORY = histResp.history;
        META.updated_at = modelsResp.updated_at || META.updated_at;
        META.last_sync_at = modelsResp.last_sync_at || META.last_sync_at;
        META.last_sync_engine = modelsResp.last_sync_engine || META.last_sync_engine;
        renderMetaBadges();
        renderHistory();
        renderCompareStrip();
        render();
      } catch (err) {
        out.innerHTML = '<span style="color:#fca5a5;">⚠️ ' + esc(err.message) + '</span>';
      } finally {
        btn.disabled = false;
      }
    });

    // Standard filter bindings
    document.getElementById('q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
    document.getElementById('sort').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
    document.getElementById('calc-count').addEventListener('input', (e) => { state.count = Math.max(1, Number(e.target.value) || 1); render(); });
    document.getElementById('calc-sec').addEventListener('input', (e) => { state.sec = Math.max(1, Number(e.target.value) || 1); render(); });

    document.getElementById('h3-family-pill').addEventListener('click', () => {
      state.family = state.family === 'minimax-h3' ? '' : 'minimax-h3';
      updateFamilyPills();
      render();
    });

    document.querySelectorAll('#cat-pills [data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.cat = btn.dataset.cat;
        document.querySelectorAll('#cat-pills [data-cat]').forEach((b) => b.classList.toggle('active', b === btn));
        render();
      });
    });

    document.querySelectorAll('#audio-pills [data-flag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.flag;
        if (state.flags.has(f)) state.flags.delete(f);
        else state.flags.add(f);
        btn.classList.toggle('toggle-on', state.flags.has(f));
        render();
      });
    });

    let LANG = ${JSON.stringify(initialLang)};
    try {
      const savedLang = localStorage.getItem('am_models_lang');
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang === 'en' || urlLang === 'es') LANG = urlLang;
      else if (savedLang === 'en' || savedLang === 'es') LANG = savedLang;
    } catch {}

    const I18N = {
      es: {
        heroTitle: 'Directorio Auto-Actualizable de Inferencia IA',
        heroSub: 'Compara proveedores, <strong>variantes específicas (MiniMax H3 Max Turbo, H3 Max en fal.ai, FastH3 en Reactor, Atmee V2/V1, Wan 3.0, MAGI-2, Seedance, Kling)</strong>, audio nativo, precios por segundo y <strong>benchmarks Artificial Analysis Video Arena</strong>.',
        compareTitle: '🏆 Comparativa en vivo: Mejor $/segundo y Calidad',
        compareSub: 'Datos listos para humanos y routers autónomos',
        searchPh: 'Buscar variante, proveedor, endpoint o benchmark (ej.: H3 Max Turbo, Reactor, FastH3, fal, MAGI-2, Wan 3.0)…',
        chatNav: '💬 Hablar con la IA',
        chatBar: '💬 Hablar con la IA / Leer URL',
        histBtn: '📜 Historial IA',
        syncBtn: '✨ Sync Completo',
        cheapestVideo: '💸 Video más barato',
        cheapestAudio: '🔊 Audio nativo más barato',
        topElo: '🏆 Top Benchmark Elo',
        bestRealtime: '⚡ Tiempo real más económico',
      },
      en: {
        heroTitle: 'Self-Updating AI Inference Directory & Benchmarks',
        heroSub: 'Compare AI video, voice & avatar providers, <strong>specific variants (MiniMax H3 Max Turbo, H3 Max on fal.ai, Reactor FastH3, Wan 3.0, MAGI-2, Seedance, Kling)</strong>, native audio, $/second pricing, and <strong>Artificial Analysis Video Arena Elo</strong>.',
        compareTitle: '🏆 Live Leaderboard: Best $/Second & Quality',
        compareSub: 'Structured for humans and autonomous agent routers',
        searchPh: 'Search variant, provider, endpoint, or benchmark (e.g. H3 Max Turbo, Reactor, FastH3, fal, MAGI-2, Wan 3.0)…',
        chatNav: '💬 Ask AI',
        chatBar: '💬 Ask AI / Read URL',
        histBtn: '📜 AI Changelog',
        syncBtn: '✨ Full Sync',
        cheapestVideo: '💸 Cheapest Video ($/s)',
        cheapestAudio: '🔊 Cheapest Native Audio',
        topElo: '🏆 Top Elo Benchmark',
        bestRealtime: '⚡ Cheapest Real-Time',
      },
    };

    function renderCompareStrip() {
      const holder = document.getElementById('compare-grid');
      if (!holder) return;
      const t = I18N[LANG] || I18N.es;
      const priced = (arr) => arr.filter((m) => typeof m.price_per_sec_usd === 'number').sort((a, b) => a.price_per_sec_usd - b.price_per_sec_usd);
      const cheapestVideo = priced(MODELS.filter((m) => m.category === 'video'))[0];
      const cheapestAudio = priced(MODELS.filter((m) => m.category === 'video' && m.audio_mode === 'native'))[0];
      const topElo = MODELS.filter((m) => bestElo(m) !== null).sort((a, b) => (bestElo(b) || 0) - (bestElo(a) || 0))[0];
      const bestRealtime = priced(MODELS.filter((m) => m.realtime || m.category === 'realtime'))[0];

      const picks = [
        { label: t.cheapestVideo, item: cheapestVideo, extra: cheapestVideo ? ('$' + cheapestVideo.price_per_sec_usd + '/s · ' + cheapestVideo.provider) : '—' },
        { label: t.cheapestAudio, item: cheapestAudio, extra: cheapestAudio ? ('$' + cheapestAudio.price_per_sec_usd + '/s · ' + cheapestAudio.provider) : '—' },
        { label: t.topElo, item: topElo, extra: topElo ? ('Elo ' + bestElo(topElo) + ' · ' + topElo.price_label) : '—' },
        { label: t.bestRealtime, item: bestRealtime, extra: bestRealtime ? ('$' + bestRealtime.price_per_sec_usd + '/s · ' + bestRealtime.provider) : '—' },
      ];

      holder.innerHTML = picks.map((p) => {
        const name = p.item ? p.item.name : '—';
        const qVal = p.item ? p.item.id : '';
        return '<button type="button" class="compare-card" data-pick-q="' + esc(qVal) + '">'
          + '<div class="compare-label">' + esc(p.label) + '</div>'
          + '<div class="compare-model">' + esc(name) + '</div>'
          + '<div class="compare-meta">' + esc(p.extra) + '</div>'
          + '</button>';
      }).join('');

      holder.querySelectorAll('[data-pick-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.pickQ || '';
          state.q = val;
          document.getElementById('q').value = val;
          render();
        });
      });
    }

    function applyLang(lang) {
      LANG = lang === 'en' ? 'en' : 'es';
      document.documentElement.lang = LANG;
      const t = I18N[LANG];
      const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
      const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
      setText('hero-title', t.heroTitle);
      setHtml('hero-subtitle', t.heroSub);
      setText('compare-title', t.compareTitle);
      setText('compare-sub', t.compareSub);
      setText('open-chat-nav', t.chatNav);
      setText('open-chat-bar', t.chatBar);
      setText('open-history-btn', t.histBtn);
      setText('open-sync-btn', t.syncBtn);
      setText('lang-toggle-btn', '🌐 ' + LANG.toUpperCase());
      const qEl = document.getElementById('q');
      if (qEl) qEl.placeholder = t.searchPh;
      try { localStorage.setItem('am_models_lang', LANG); } catch {}
      renderCompareStrip();
    }

    document.getElementById('lang-toggle-btn').addEventListener('click', () => {
      applyLang(LANG === 'es' ? 'en' : 'es');
    });

    renderMetaBadges();
    updateFamilyPills();
    applyLang(LANG);
    render();
  </script>
</body>
</html>`;
}
