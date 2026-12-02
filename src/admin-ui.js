import { AI_PROVIDER_PRESETS, SUPPORTED_API_KEYS } from './admin-auth.js';

export function renderAdminHtml({ initialSession, runtimeInfo = {} }) {
  const safeJson = (val) => JSON.stringify(val).replace(/</g, '\\u003c');
  const bootJson = safeJson({
    session: initialSession,
    runtime: runtimeInfo,
    presets: AI_PROVIDER_PRESETS,
    keyDefs: SUPPORTED_API_KEYS,
  });

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AgentMine Models — Panel de Administración</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%2325f4ee'/%3E%3Cstop offset='1' stop-color='%23a78bfa'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='32' height='32' rx='8' fill='url(%23g)'/%3E%3Ctext x='16' y='22' text-anchor='middle' font-family='sans-serif' font-weight='900' font-size='18' fill='%23070910'%3EM%3C/text%3E%3C/svg%3E" />
  <meta name="robots" content="noindex, nofollow" />
  <style>
    :root {
      --bg: #070910;
      --surface: #0f1320;
      --surface-2: #161c2e;
      --border: rgba(255, 255, 255, 0.09);
      --border-strong: rgba(255, 255, 255, 0.18);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #fe2c55;
      --cyan: #25f4ee;
      --green: #10b981;
      --amber: #f59e0b;
      --purple: #a78bfa;
      --danger: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(circle at 12% 0%, rgba(37, 244, 238, 0.08), transparent 36%),
        radial-gradient(circle at 88% 8%, rgba(167, 139, 250, 0.1), transparent 34%),
        var(--bg);
      color: var(--text);
      min-height: 100vh;
    }
    a { color: inherit; text-decoration: none; }
    button, input, select, textarea { font-family: inherit; }

    .topbar {
      position: sticky;
      top: 0;
      z-index: 30;
      background: rgba(7, 9, 16, 0.9);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border);
    }
    .topbar-inner {
      max-width: 1240px;
      margin: 0 auto;
      padding: 12px 18px;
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
      font-size: 15.5px;
      letter-spacing: -0.02em;
    }
    .brand-icon {
      width: 32px;
      height: 32px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--cyan), var(--purple));
      display: grid;
      place-items: center;
      color: #070910;
      font-weight: 900;
      font-size: 15px;
    }
    .top-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .wrap {
      max-width: 1240px;
      margin: 0 auto;
      padding: 24px 18px 64px;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--muted);
      white-space: nowrap;
    }
    .badge.cyan { color: var(--cyan); border-color: rgba(37, 244, 238, 0.35); background: rgba(37, 244, 238, 0.1); }
    .badge.green { color: #6ee7b7; border-color: rgba(16, 185, 129, 0.35); background: rgba(16, 185, 129, 0.12); }
    .badge.purple { color: #ddd6fe; border-color: rgba(167, 139, 250, 0.4); background: rgba(167, 139, 250, 0.14); }
    .badge.amber { color: #fcd34d; border-color: rgba(245, 158, 11, 0.38); background: rgba(245, 158, 11, 0.12); }
    .badge.red { color: #fca5a5; border-color: rgba(239, 68, 68, 0.4); background: rgba(239, 68, 68, 0.12); }

    .btn {
      padding: 8px 13px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn:hover { border-color: var(--cyan); color: var(--cyan); }
    .btn.primary {
      background: linear-gradient(135deg, var(--cyan), #38bdf8);
      color: #070910;
      border-color: transparent;
    }
    .btn.primary:hover { filter: brightness(1.08); color: #070910; }
    .btn.purple {
      background: rgba(167, 139, 250, 0.2);
      border-color: rgba(167, 139, 250, 0.45);
      color: #ede9fe;
    }
    .btn.purple:hover { background: rgba(167, 139, 250, 0.32); color: #fff; }
    .btn.success {
      background: rgba(16, 185, 129, 0.18);
      border-color: rgba(16, 185, 129, 0.45);
      color: #6ee7b7;
    }
    .btn.success:hover { background: rgba(16, 185, 129, 0.3); color: #fff; }
    .btn.danger {
      background: rgba(239, 68, 68, 0.12);
      border-color: rgba(239, 68, 68, 0.35);
      color: #fca5a5;
    }
    .btn.danger:hover { background: rgba(239, 68, 68, 0.26); color: #fff; border-color: var(--danger); }
    .btn.sm { padding: 5px 9px; font-size: 11.5px; border-radius: 8px; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }

    .input, .select, .textarea {
      width: 100%;
      background: #0a0e19;
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 13px;
      outline: none;
      transition: border-color 0.15s;
    }
    .input:focus, .select:focus, .textarea:focus { border-color: var(--cyan); }
    .textarea { resize: vertical; min-height: 70px; line-height: 1.45; }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 18px;
    }
    .card-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 14px;
      flex-wrap: wrap;
    }
    .card-title { margin: 0; font-size: 16px; font-weight: 800; letter-spacing: -0.01em; }
    .card-sub { margin: 4px 0 0; font-size: 12.5px; color: var(--muted); line-height: 1.45; }

    /* Auth / Setup Centered Views */
    .auth-shell {
      max-width: 540px;
      margin: 48px auto 0;
    }
    .auth-card {
      background: linear-gradient(180deg, rgba(22, 28, 46, 0.9), rgba(15, 19, 32, 0.98));
      border: 1px solid rgba(37, 244, 238, 0.22);
      border-radius: 20px;
      padding: 28px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    }
    .setup-banner {
      border-color: rgba(245, 158, 11, 0.42);
      background: linear-gradient(180deg, rgba(245, 158, 11, 0.1), rgba(15, 19, 32, 0.98));
    }
    .code-block {
      background: #06080f;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12px;
      color: var(--cyan);
      overflow-x: auto;
      line-height: 1.6;
      margin: 10px 0;
    }
    .alert {
      padding: 10px 12px;
      border-radius: 10px;
      font-size: 12.5px;
      line-height: 1.45;
      margin-top: 10px;
      display: none;
    }
    .alert.show { display: block; }
    .alert.err { background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.35); color: #fca5a5; }
    .alert.ok { background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35); color: #6ee7b7; }
    .alert.info { background: rgba(37, 244, 238, 0.1); border: 1px solid rgba(37, 244, 238, 0.3); color: #a5f3fc; }

    /* Dashboard Layout */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .kpi-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .kpi-label { font-size: 11.5px; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-value { font-size: 19px; font-weight: 800; letter-spacing: -0.02em; word-break: break-word; }
    .kpi-meta { font-size: 11.5px; color: var(--muted); }

    .tabs {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 18px;
      border-bottom: 1px solid var(--border);
      padding-bottom: 12px;
    }
    .tab-btn {
      padding: 9px 14px;
      border-radius: 11px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--muted);
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
    }
    .tab-btn:hover { color: var(--text); border-color: var(--border-strong); }
    .tab-btn.active {
      background: rgba(37, 244, 238, 0.14);
      border-color: rgba(37, 244, 238, 0.5);
      color: var(--cyan);
    }

    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 13px;
    }
    .field label {
      font-size: 12px;
      font-weight: 700;
      color: #cbd5e1;
    }
    .field-hint {
      font-size: 11.5px;
      color: var(--muted);
      line-height: 1.4;
    }
    .toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 13px;
      border-radius: 12px;
      background: #0a0e19;
      border: 1px solid var(--border);
      margin-bottom: 12px;
    }
    .toggle-row input[type="checkbox"] {
      width: 18px;
      height: 18px;
      accent-color: var(--cyan);
      cursor: pointer;
      flex-shrink: 0;
    }
    .chip-row {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .chip {
      font-size: 11px;
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid rgba(167, 139, 250, 0.32);
      background: rgba(167, 139, 250, 0.08);
      color: #ddd6fe;
      cursor: pointer;
    }
    .chip:hover { background: rgba(167, 139, 250, 0.24); color: #fff; }

    /* Keys Vault */
    .keys-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .key-card {
      background: #0b0f1b;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .key-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .key-form {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .key-form .input { flex: 1; min-width: 220px; }

    /* Catalog Table */
    .catalog-toolbar {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 14px;
      align-items: center;
    }
    .catalog-toolbar .search-box { flex: 1; min-width: 220px; }
    .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: #0b0f1b;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
    }
    th, td {
      padding: 11px 12px;
      text-align: left;
      border-bottom: 1px solid var(--border);
      vertical-align: middle;
    }
    th {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      background: rgba(255, 255, 255, 0.02);
      white-space: nowrap;
    }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background: rgba(255, 255, 255, 0.02); }
    .row-actions {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    /* Logs */
    .log-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .log-item {
      background: #0b0f1b;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12.5px;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(3, 5, 10, 0.78);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      width: 100%;
      max-width: 780px;
      max-height: 90vh;
      overflow-y: auto;
      background: var(--surface);
      border: 1px solid rgba(37, 244, 238, 0.28);
      border-radius: 18px;
      padding: 20px;
    }
    .modal-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 90;
      padding: 11px 16px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 700;
      background: var(--surface-2);
      border: 1px solid rgba(37, 244, 238, 0.45);
      color: var(--text);
      box-shadow: 0 14px 35px rgba(0, 0, 0, 0.5);
      display: none;
    }
    .toast.show { display: block; }
    .toast.err { border-color: rgba(239, 68, 68, 0.55); color: #fca5a5; }
    .toast.ok { border-color: rgba(16, 185, 129, 0.55); color: #6ee7b7; }

    @media (max-width: 960px) {
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grid-2 { grid-template-columns: 1fr; }
    }
    @media (max-width: 640px) {
      .kpi-grid { grid-template-columns: 1fr; }
      .modal-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <span class="brand-icon">M</span>
        <span>AgentMine Models</span>
        <span class="badge purple">🔐 Admin</span>
      </div>
      <div class="top-actions">
        <span id="session-pill" class="badge">Comprobando sesión…</span>
        <a class="btn sm" href="/">📡 Ver sitio público</a>
        <button type="button" class="btn sm danger" id="logout-btn" style="display:none;">Cerrar sesión</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <!-- STATE 1: Setup Banner when ADMIN_SECRET is not configured -->
    <section id="view-setup" class="auth-shell" style="display:none;">
      <div class="auth-card setup-banner">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
          <span class="badge amber">⚠️ Configuración inicial requerida</span>
        </div>
        <h1 style="margin:0 0 8px;font-size:22px;">ADMIN_SECRET no está configurado en el Worker</h1>
        <p style="margin:0 0 14px;color:var(--muted);font-size:13.5px;line-height:1.55;">
          El panel <code>/admin</code> usa autenticación con sesión firmada (<code>HttpOnly; Secure; SameSite=Strict</code>) y cifrado <strong>AES-256-GCM</strong> derivado de <code>ADMIN_SECRET</code> para proteger tus claves API en <code>CATALOG_KV</code>.
        </p>
        <div style="font-size:12.5px;font-weight:700;margin-bottom:4px;">Opción 1 — CLI de Wrangler:</div>
        <div class="code-block">cd agentmine-models<br/>wrangler secret put ADMIN_SECRET</div>
        <div style="font-size:12.5px;font-weight:700;margin:12px 0 4px;">Opción 2 — Cloudflare Dashboard:</div>
        <p style="margin:0 0 14px;color:var(--muted);font-size:12.5px;line-height:1.5;">
          Cloudflare Workers &amp; Pages → <strong>agentmine-models</strong> → Settings → Variables and Secrets → Add Secret <code>ADMIN_SECRET</code>.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;" id="setup-runtime-badges"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <a class="btn primary" href="/">← Volver al directorio público</a>
          <button type="button" class="btn" id="setup-retry-btn">↻ Reintentar verificación</button>
        </div>
      </div>
    </section>

    <!-- STATE 2: Login Screen -->
    <section id="view-login" class="auth-shell" style="display:none;">
      <div class="auth-card">
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
          <span class="badge cyan">🍪 HttpOnly · Secure · SameSite=Strict</span>
          <span class="badge purple">🔒 AES-256-GCM KV Vault</span>
        </div>
        <h1 style="margin:0 0 6px;font-size:22px;">Iniciar sesión de Administrador</h1>
        <p style="margin:0 0 18px;color:var(--muted);font-size:13px;line-height:1.5;">
          Accede una vez con <code>ADMIN_SECRET</code> para gestionar proveedores IA, rotar claves API cifradas, ejecutar sincronizaciones y editar o aprobar modelos del catálogo.
        </p>
        <form id="login-form">
          <div class="field">
            <label for="login-password">Clave maestra (ADMIN_SECRET)</label>
            <input id="login-password" class="input" type="password" autocomplete="current-password" placeholder="Ingresa ADMIN_SECRET…" required />
          </div>
          <button type="submit" class="btn primary" id="login-submit-btn" style="width:100%;justify-content:center;padding:11px;">
            🔐 Entrar al Panel Admin
          </button>
          <div id="login-alert" class="alert err"></div>
        </form>
      </div>
    </section>

    <!-- STATE 3: Authenticated Admin Dashboard -->
    <section id="view-dashboard" style="display:none;">
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Motor IA Admin / Cron</div>
          <div class="kpi-value" id="kpi-provider">—</div>
          <div class="kpi-meta" id="kpi-model">—</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Catálogo de Modelos</div>
          <div class="kpi-value" id="kpi-models-total">—</div>
          <div class="kpi-meta" id="kpi-models-meta">—</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Claves API Cifradas</div>
          <div class="kpi-value" id="kpi-keys-count">—</div>
          <div class="kpi-meta">Almacenadas con AES-256-GCM en KV</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Chat Público &amp; Cron Diario</div>
          <div class="kpi-value" id="kpi-public-cron">—</div>
          <div class="kpi-meta" id="kpi-cron-meta">Cron 06:00 UTC</div>
        </div>
      </div>

      <nav class="tabs" role="tablist">
        <button type="button" class="tab-btn active" data-tab="ai">🧠 Proveedor IA &amp; Chat</button>
        <button type="button" class="tab-btn" data-tab="keys">🔐 Claves API (AES-GCM)</button>
        <button type="button" class="tab-btn" data-tab="sync">✨ Sync IA &amp; Logs</button>
        <button type="button" class="tab-btn" data-tab="catalog">📦 Catálogo (<span id="tab-catalog-count">0</span>)</button>
      </nav>

      <!-- TAB 1: AI Provider & Public Chat & Cron Config -->
      <div id="panel-ai" class="tab-panel">
        <form id="config-form">
          <div class="grid-2">
            <div class="card">
              <div class="card-head">
                <div>
                  <h2 class="card-title">🧠 Proveedor IA Activo (Admin &amp; Cron)</h2>
                  <p class="card-sub">Define qué motor y modelo ejecuta el Sync diario, Admin Chat y curación automática.</p>
                </div>
                <span class="badge purple" id="cfg-key-indicator">Estado clave</span>
              </div>

              <div class="field">
                <label for="cfg-provider">Proveedor activo</label>
                <select id="cfg-provider" class="select">
                  <option value="workers-ai">Cloudflare Workers AI (Integrado · Sin API key)</option>
                  <option value="gemini">Google Gemini (+ Search Grounding)</option>
                  <option value="openai">OpenAI API</option>
                  <option value="openrouter">OpenRouter Gateway</option>
                  <option value="anthropic">Anthropic Claude</option>
                </select>
              </div>

              <div class="field">
                <label for="cfg-model">ID del Modelo activo</label>
                <input id="cfg-model" class="input" type="text" maxlength="120" required />
                <div class="chip-row" id="cfg-model-presets"></div>
              </div>

              <label class="toggle-row">
                <div>
                  <div style="font-size:13px;font-weight:700;">Google Search Grounding (solo Gemini Admin/Cron)</div>
                  <div class="field-hint">Reservado exclusivamente para sesiones Admin autenticadas y el Cron diario.</div>
                </div>
                <input type="checkbox" id="cfg-grounding" />
              </label>
            </div>

            <div class="card">
              <div class="card-head">
                <div>
                  <h2 class="card-title">💬 Chat Público &amp; ⏰ Cron Diario</h2>
                  <p class="card-sub">El chat público (<code>🤖 Hablar con la IA</code>) opera siempre sobre Cloudflare Workers AI + rate limit por IP.</p>
                </div>
                <span class="badge cyan">Protegido</span>
              </div>

              <label class="toggle-row">
                <div>
                  <div style="font-size:13px;font-weight:700;">Chat &amp; Asesor IA público habilitado</div>
                  <div class="field-hint">Proveedor público bloqueado a <code>Cloudflare Workers AI</code> para proteger cuotas externas.</div>
                </div>
                <input type="checkbox" id="cfg-public-chat" />
              </label>

              <div class="field">
                <label for="cfg-public-model">Modelo Workers AI para Chat Público</label>
                <input id="cfg-public-model" class="input" type="text" maxlength="120" required />
              </div>

              <div class="field">
                <label for="cfg-rate-limit">Límite por IP (consultas / hora)</label>
                <input id="cfg-rate-limit" class="input" type="number" min="1" max="200" required />
              </div>

              <label class="toggle-row">
                <div>
                  <div style="font-size:13px;font-weight:700;">Cron diario automático (<code id="cfg-cron-sched">0 6 * * *</code> UTC)</div>
                  <div class="field-hint">Actualiza modelos, precios y benchmarks Elo automáticamente cada día.</div>
                </div>
                <input type="checkbox" id="cfg-cron-enabled" />
              </label>

              <div class="field" style="margin-bottom:0;">
                <label for="cfg-cron-mode">Modo por defecto del Cron</label>
                <select id="cfg-cron-mode" class="select">
                  <option value="full">Completo (modelos, variantes, precios y benchmarks)</option>
                  <option value="variants">Solo variantes y nuevos proveedores</option>
                  <option value="benchmarks">Solo benchmarks Elo (Artificial Analysis)</option>
                </select>
              </div>
            </div>
          </div>

          <div style="margin-top:16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <span class="field-hint" id="cfg-updated-at">Sin cambios guardados aún.</span>
            <button type="submit" class="btn primary" id="cfg-save-btn">💾 Guardar Configuración IA</button>
          </div>
          <div id="cfg-alert" class="alert"></div>
        </form>
      </div>

      <!-- TAB 2: AES-GCM Encrypted API Keys Vault -->
      <div id="panel-keys" class="tab-panel" style="display:none;">
        <div class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">🔐 Bóveda de Claves API (AES-256-GCM en CATALOG_KV)</h2>
              <p class="card-sub">
                Todas las claves se cifran en servidor con <strong>AES-256-GCM + HKDF-SHA256</strong> derivado de <code>ADMIN_SECRET</code> (sal e IV aleatorios por registro).
                Nunca se devuelven en texto plano: solo se muestra su estado enmascarado (<code>Configurada · ••••xxxx</code>).
              </p>
            </div>
            <span class="badge green">Zero Plaintext Exposure</span>
          </div>
          <div class="keys-list" id="keys-list"></div>
        </div>
      </div>

      <!-- TAB 3: AI Catalog Sync & Logs -->
      <div id="panel-sync" class="tab-panel" style="display:none;">
        <div class="grid-2">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">✨ Ejecutar Sync IA del Catálogo</h2>
                <p class="card-sub">Usa tu sesión autenticada (sin volver a pegar contraseñas) y el motor IA activo configurado.</p>
              </div>
            </div>
            <form id="admin-sync-form">
              <div class="field">
                <label for="admin-sync-mode">Modo de sincronización</label>
                <select id="admin-sync-mode" class="select">
                  <option value="full">Completo (modelos, variantes, precios y benchmarks)</option>
                  <option value="variants">Solo variantes y proveedores (fal.ai, Reactor, WaveSpeed…)</option>
                  <option value="benchmarks">Solo benchmarks Elo (Artificial Analysis Video Arena)</option>
                </select>
              </div>
              <div class="field">
                <label for="admin-sync-focus">Enfoque opcional (prompt libre)</label>
                <input id="admin-sync-focus" class="input" type="text" maxlength="180" placeholder="Ej.: Revisa precios de MiniMax H3, Wan 3.0 y Kling en fal.ai y WaveSpeed" />
              </div>
              <button type="submit" class="btn primary" id="admin-sync-btn">🚀 Ejecutar Sync IA Ahora</button>
              <div id="admin-sync-alert" class="alert"></div>
            </form>
          </div>

          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">📜 Estado y Logs de Sincronización</h2>
                <p class="card-sub" id="sync-summary-line">Historial reciente de ejecuciones Cron, Admin y Chat.</p>
              </div>
              <button type="button" class="btn sm" id="refresh-logs-btn">↻ Actualizar</button>
            </div>
            <div class="log-list" id="sync-logs-list"></div>
          </div>
        </div>
      </div>

      <!-- TAB 4: Catalog Models Manager -->
      <div id="panel-catalog" class="tab-panel" style="display:none;">
        <div class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">📦 Gestión del Catálogo (Aprobar / Editar / Eliminar)</h2>
              <p class="card-sub">Los cambios se guardan inmediatamente en <code>CATALOG_KV</code> y se reflejan en el directorio público y la API JSON.</p>
            </div>
            <button type="button" class="btn primary" id="new-model-btn">+ Nuevo Modelo</button>
          </div>

          <div id="deleted-seeds-bar" class="alert info" style="margin-bottom:12px;"></div>

          <div class="catalog-toolbar">
            <input id="cat-search" class="input search-box" type="search" placeholder="Filtrar por ID, nombre, proveedor o familia…" />
            <select id="cat-status-filter" class="select" style="width:auto;min-width:170px;">
              <option value="all">Estado: Todos</option>
              <option value="verified">✅ Verificados</option>
              <option value="pending">⏳ Pendientes de revisión</option>
              <option value="hidden">🙈 Ocultos / Borrador</option>
              <option value="ai-sync">🤖 Creados por IA Sync</option>
            </select>
            <select id="cat-category-filter" class="select" style="width:auto;min-width:155px;">
              <option value="all">Categoría: Todas</option>
              <option value="video">🎬 Video</option>
              <option value="avatar">👤 Avatares</option>
              <option value="voice">🗣️ Voz / TTS</option>
              <option value="realtime">⚡ Tiempo real</option>
              <option value="aggregator">🔌 Agregadores</option>
            </select>
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Modelo / ID</th>
                  <th>Proveedor · Familia</th>
                  <th>Categoría</th>
                  <th>Precio ($/s)</th>
                  <th>Elo</th>
                  <th>Estado</th>
                  <th style="text-align:right;">Acciones</th>
                </tr>
              </thead>
              <tbody id="catalog-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  </main>

  <!-- Model Create / Edit Modal -->
  <div class="modal-backdrop" id="model-modal" role="dialog" aria-modal="true" aria-labelledby="model-modal-title">
    <div class="modal">
      <div class="card-head" style="margin-bottom:12px;">
        <div>
          <h2 class="card-title" id="model-modal-title">Editar Modelo</h2>
          <p class="card-sub">Edita precios, endpoints, audio, benchmarks o visibilidad en el catálogo en vivo.</p>
        </div>
        <button type="button" class="btn sm" id="close-model-modal">Cerrar ✕</button>
      </div>

      <form id="model-form">
        <input type="hidden" id="m-mode" value="edit" />
        <div class="modal-grid">
          <div class="field">
            <label for="m-id">ID (kebab-case) *</label>
            <input id="m-id" class="input" type="text" required placeholder="ej: minimax-h3-fast" />
          </div>
          <div class="field">
            <label for="m-family">Familia</label>
            <input id="m-family" class="input" type="text" placeholder="ej: minimax-h3" />
          </div>
          <div class="field">
            <label for="m-name">Nombre visible *</label>
            <input id="m-name" class="input" type="text" required placeholder="Nombre del modelo o variante" />
          </div>
          <div class="field">
            <label for="m-provider">Proveedor *</label>
            <input id="m-provider" class="input" type="text" required placeholder="ej: MiniMax × fal.ai" />
          </div>
          <div class="field">
            <label for="m-category">Categoría</label>
            <select id="m-category" class="select">
              <option value="video">Video</option>
              <option value="avatar">Avatar</option>
              <option value="voice">Voz / TTS</option>
              <option value="realtime">Tiempo real</option>
              <option value="aggregator">Agregador</option>
            </select>
          </div>
          <div class="field">
            <label for="m-origin">Origen</label>
            <input id="m-origin" class="input" type="text" placeholder="Global / EE. UU. / China" />
          </div>
          <div class="field">
            <label for="m-price-usd">Precio USD / segundo</label>
            <input id="m-price-usd" class="input" type="number" step="0.0001" min="0" max="50" placeholder="0.04" />
          </div>
          <div class="field">
            <label for="m-price-label">Etiqueta de precio</label>
            <input id="m-price-label" class="input" type="text" placeholder="$0.04/s (768p)" />
          </div>
          <div class="field">
            <label for="m-max-dur">Duración máxima (seg)</label>
            <input id="m-max-dur" class="input" type="number" min="1" max="3600" value="15" />
          </div>
          <div class="field">
            <label for="m-url">URL oficial</label>
            <input id="m-url" class="input" type="url" placeholder="https://..." />
          </div>
          <div class="field">
            <label for="m-audio-mode">Modo de audio</label>
            <select id="m-audio-mode" class="select">
              <option value="native">Audio nativo</option>
              <option value="audio_driven">Audio externo + Lip-Sync</option>
              <option value="voice_only">Solo voz / TTS</option>
              <option value="partial">Audio parcial</option>
              <option value="silent">Sin audio (mudo)</option>
            </select>
          </div>
          <div class="field">
            <label for="m-audio-label">Descripción de audio</label>
            <input id="m-audio-label" class="input" type="text" placeholder="Audio estéreo nativo" />
          </div>
          <div class="field">
            <label for="m-t2v-elo">Benchmark T2V Elo</label>
            <input id="m-t2v-elo" class="input" type="number" min="500" max="2500" placeholder="Opcional" />
          </div>
          <div class="field">
            <label for="m-i2v-elo">Benchmark I2V Elo</label>
            <input id="m-i2v-elo" class="input" type="number" min="500" max="2500" placeholder="Opcional" />
          </div>
          <div class="field">
            <label for="m-rank-label">Etiqueta Benchmark</label>
            <input id="m-rank-label" class="input" type="text" placeholder="Top Tier (AA Video Arena)" />
          </div>
          <div class="field">
            <label for="m-speed-note">Nota de velocidad</label>
            <input id="m-speed-note" class="input" type="text" placeholder="Sub-3s inferencia" />
          </div>
        </div>

        <div class="field">
          <label for="m-endpoints">Endpoints API (separados por coma)</label>
          <input id="m-endpoints" class="input" type="text" placeholder="minimax/h3-max-turbo/text-to-video" />
        </div>
        <div class="field">
          <label for="m-channels">Canales de acceso (separados por coma)</label>
          <input id="m-channels" class="input" type="text" placeholder="fal.ai API, Directo" />
        </div>
        <div class="field">
          <label for="m-highlights">Resumen / Highlights</label>
          <textarea id="m-highlights" class="textarea" placeholder="Descripción clara de capacidades y fortalezas…"></textarea>
        </div>

        <div class="modal-grid">
          <label class="toggle-row">
            <span style="font-size:12.5px;font-weight:700;">⚡ Tiempo real</span>
            <input type="checkbox" id="m-realtime" />
          </label>
          <label class="toggle-row">
            <span style="font-size:12.5px;font-weight:700;">🎭 Control de emociones</span>
            <input type="checkbox" id="m-emotion" />
          </label>
          <label class="toggle-row">
            <span style="font-size:12.5px;font-weight:700;">👄 Lip-Sync</span>
            <input type="checkbox" id="m-lipsync" />
          </label>
          <label class="toggle-row">
            <span style="font-size:12.5px;font-weight:700;">🌐 Publicado en catálogo público</span>
            <input type="checkbox" id="m-published" checked />
          </label>
        </div>

        <div class="field">
          <label for="m-review-status">Estado de revisión</label>
          <select id="m-review-status" class="select">
            <option value="verified">✅ Verificado / Aprobado</option>
            <option value="pending">⏳ Pendiente de revisión</option>
          </select>
        </div>

        <div id="model-form-alert" class="alert err"></div>
        <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px;">
          <button type="button" class="btn" id="cancel-model-modal">Cancelar</button>
          <button type="submit" class="btn primary" id="save-model-btn">💾 Guardar Modelo</button>
        </div>
      </form>
    </div>
  </div>

  <div class="toast" id="toast"></div>

  <script>
    const BOOT = ${bootJson};
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const state = {
      session: BOOT.session || { configured: false, authenticated: false },
      overview: null,
      activeTab: 'ai',
      catSearch: '',
      catStatus: 'all',
      catCategory: 'all',
    };

    function showToast(msg, kind = 'ok') {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'toast show ' + kind;
      clearTimeout(el._t);
      el._t = setTimeout(() => { el.className = 'toast'; }, 3500);
    }

    function setAlert(id, msg, kind = 'err') {
      const el = document.getElementById(id);
      if (!el) return;
      if (!msg) {
        el.className = 'alert';
        el.textContent = '';
        return;
      }
      el.className = 'alert show ' + kind;
      el.textContent = msg;
    }

    function renderViewState() {
      const setupEl = document.getElementById('view-setup');
      const loginEl = document.getElementById('view-login');
      const dashEl = document.getElementById('view-dashboard');
      const pill = document.getElementById('session-pill');
      const logoutBtn = document.getElementById('logout-btn');

      setupEl.style.display = 'none';
      loginEl.style.display = 'none';
      dashEl.style.display = 'none';
      logoutBtn.style.display = 'none';

      if (!state.session.configured) {
        setupEl.style.display = 'block';
        pill.className = 'badge amber';
        pill.textContent = '⚠️ ADMIN_SECRET pendiente';
        const rt = BOOT.runtime || {};
        document.getElementById('setup-runtime-badges').innerHTML =
          '<span class="badge ' + (rt.kv_connected ? 'green' : 'red') + '">' + (rt.kv_connected ? '✓ CATALOG_KV conectado' : '✕ KV no conectado') + '</span>' +
          '<span class="badge ' + (rt.workers_ai_bound ? 'cyan' : 'amber') + '">' + (rt.workers_ai_bound ? '✓ Workers AI activo' : 'Workers AI local') + '</span>' +
          '<span class="badge purple">⏰ Cron ' + esc(rt.cron_schedule || '0 6 * * *') + ' UTC</span>' +
          '<span class="badge">📦 ' + esc(rt.catalog_count ?? 24) + ' modelos</span>';
        return;
      }

      if (!state.session.authenticated) {
        loginEl.style.display = 'block';
        pill.className = 'badge';
        pill.textContent = '🔒 Sin sesión';
        return;
      }

      dashEl.style.display = 'block';
      logoutBtn.style.display = 'inline-flex';
      pill.className = 'badge green';
      const expStr = state.session.expires_at
        ? ' · expira ' + state.session.expires_at.slice(0, 10)
        : '';
      pill.textContent = '✓ Sesión activa' + expStr;
    }

    async function apiJson(url, options = {}) {
      const res = await fetch(url, {
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        ...options,
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        state.session.authenticated = false;
        renderViewState();
      }
      if (!res.ok) {
        throw new Error(data.error || data.reason || ('HTTP ' + res.status));
      }
      return data;
    }

    async function loadOverview() {
      const data = await apiJson('/api/admin/overview', { method: 'GET' });
      state.overview = data;
      renderDashboard();
    }

    function renderModelPresets(provider) {
      const preset = (BOOT.presets && BOOT.presets[provider]) || null;
      const box = document.getElementById('cfg-model-presets');
      const keyInd = document.getElementById('cfg-key-indicator');
      if (!preset) {
        box.innerHTML = '';
        return;
      }
      box.innerHTML = (preset.models || []).map((m) =>
        '<button type="button" class="chip" data-preset-model="' + esc(m) + '">' + esc(m) + '</button>'
      ).join('');
      box.querySelectorAll('[data-preset-model]').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.getElementById('cfg-model').value = btn.dataset.presetModel;
        });
      });

      if (!preset.requires_key) {
        keyInd.className = 'badge green';
        keyInd.textContent = '✓ Integrado (sin API key)';
      } else {
        const keyObj = (state.overview?.keys || []).find((k) => k.name === preset.requires_key);
        if (keyObj && keyObj.configured) {
          keyInd.className = 'badge green';
          keyInd.textContent = '✓ ' + keyObj.masked;
        } else {
          keyInd.className = 'badge amber';
          keyInd.textContent = '⚠️ Falta ' + preset.requires_key;
        }
      }
    }

    function renderDashboard() {
      const ov = state.overview;
      if (!ov) return;
      const cfg = ov.config || {};
      const stats = ov.catalog_stats || {};
      const keys = ov.keys || [];
      const configuredKeys = keys.filter((k) => k.configured).length;

      // KPIs
      const preset = BOOT.presets?.[cfg.active_provider];
      document.getElementById('kpi-provider').textContent = preset ? preset.label.split(' (')[0] : cfg.active_provider;
      document.getElementById('kpi-model').textContent = cfg.active_model || '—';
      document.getElementById('kpi-models-total').textContent = String(stats.total ?? 0) + ' modelos';
      document.getElementById('kpi-models-meta').textContent =
        (stats.verified ?? 0) + ' verificados · ' + (stats.pending ?? 0) + ' pendientes · ' + (stats.hidden ?? 0) + ' ocultos';
      document.getElementById('kpi-keys-count').textContent = configuredKeys + ' / ' + keys.length;
      document.getElementById('kpi-public-cron').textContent =
        (cfg.public_chat_enabled ? 'Chat ON' : 'Chat OFF') + ' · ' + (cfg.cron_enabled ? 'Cron ON' : 'Cron OFF');
      document.getElementById('kpi-cron-meta').textContent =
        'Cron ' + (cfg.cron_schedule || '0 6 * * *') + ' UTC · RL ' + (cfg.public_chat_rate_limit_per_hour || 25) + '/h';
      document.getElementById('tab-catalog-count').textContent = String(stats.total ?? 0);

      // Config form
      document.getElementById('cfg-provider').value = cfg.active_provider || 'workers-ai';
      document.getElementById('cfg-model').value = cfg.active_model || '';
      document.getElementById('cfg-grounding').checked = Boolean(cfg.gemini_grounding_enabled);
      document.getElementById('cfg-public-chat').checked = Boolean(cfg.public_chat_enabled);
      document.getElementById('cfg-public-model').value = cfg.public_chat_model || '';
      document.getElementById('cfg-rate-limit').value = cfg.public_chat_rate_limit_per_hour || 25;
      document.getElementById('cfg-cron-enabled').checked = Boolean(cfg.cron_enabled);
      document.getElementById('cfg-cron-sched').textContent = cfg.cron_schedule || '0 6 * * *';
      document.getElementById('cfg-cron-mode').value = cfg.cron_mode || 'full';
      document.getElementById('cfg-updated-at').textContent = cfg.updated_at
        ? 'Última actualización: ' + cfg.updated_at.slice(0, 19).replace('T', ' ') + ' UTC'
        : 'Usando configuración por defecto.';
      renderModelPresets(cfg.active_provider || 'workers-ai');

      renderKeysList();
      renderSyncLogs();
      renderCatalogTable();
    }

    function renderKeysList() {
      const keys = state.overview?.keys || [];
      const container = document.getElementById('keys-list');
      container.innerHTML = keys.map((k) => {
        const badgeClass = k.source === 'kv_encrypted'
          ? 'green'
          : (k.source === 'env_secret' ? 'cyan' : (k.source === 'kv_decrypt_failed' ? 'red' : ''));
        const updatedText = k.updated_at ? ' · Actualizada ' + k.updated_at.slice(0, 16).replace('T', ' ') + ' UTC' : '';
        return \`
          <div class="key-card" data-key-card="\${esc(k.name)}">
            <div class="key-top">
              <div>
                <div style="font-weight:800;font-size:14px;">\${esc(k.label)} <code style="color:var(--cyan);font-size:12px;">\${esc(k.name)}</code></div>
                <div class="field-hint">\${esc(k.description)}\${esc(updatedText)}</div>
              </div>
              <span class="badge \${badgeClass}" data-key-status="\${esc(k.name)}">\${esc(k.masked)}</span>
            </div>
            <div class="key-form">
              <input type="password" class="input" autocomplete="new-password" data-key-input="\${esc(k.name)}" placeholder="\${k.configured ? 'Pegar nueva clave para rotar…' : esc(k.placeholder || 'Pegar API key…')}" />
              <button type="button" class="btn primary sm" data-key-save="\${esc(k.name)}">🔒 \${k.configured ? 'Rotar' : 'Guardar'}</button>
              \${k.source === 'kv_encrypted' || k.source === 'kv_decrypt_failed'
                ? '<button type="button" class="btn danger sm" data-key-del="' + esc(k.name) + '">🗑️ Eliminar</button>'
                : ''}
            </div>
          </div>
        \`;
      }).join('');

      container.querySelectorAll('[data-key-save]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const name = btn.dataset.keySave;
          const input = container.querySelector('[data-key-input="' + name + '"]');
          const value = (input?.value || '').trim();
          if (value.length < 8) {
            showToast('La clave debe tener al menos 8 caracteres.', 'err');
            return;
          }
          btn.disabled = true;
          try {
            const resp = await apiJson('/api/admin/keys', {
              method: 'POST',
              body: JSON.stringify({ key_name: name, value }),
            });
            input.value = '';
            showToast('Clave ' + name + ' cifrada y guardada (' + resp.status.masked + ').', 'ok');
            await loadOverview();
          } catch (err) {
            showToast(err.message, 'err');
          } finally {
            btn.disabled = false;
          }
        });
      });

      container.querySelectorAll('[data-key-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const name = btn.dataset.keyDel;
          btn.disabled = true;
          try {
            await apiJson('/api/admin/keys/' + encodeURIComponent(name), { method: 'DELETE' });
            showToast('Clave cifrada ' + name + ' eliminada de KV.', 'ok');
            await loadOverview();
          } catch (err) {
            showToast(err.message, 'err');
          } finally {
            btn.disabled = false;
          }
        });
      });
    }

    function renderSyncLogs() {
      const history = state.overview?.history || [];
      const stats = state.overview?.catalog_stats || {};
      const summaryEl = document.getElementById('sync-summary-line');
      summaryEl.textContent = stats.last_sync_at
        ? 'Último sync: ' + stats.last_sync_at.slice(0, 16).replace('T', ' ') + ' UTC (' + (stats.last_sync_engine || '—') + ')'
        : 'Sin sincronizaciones registradas en KV aún.';

      const listEl = document.getElementById('sync-logs-list');
      if (!history.length) {
        listEl.innerHTML = '<div class="log-item"><span style="color:var(--muted);">No hay registros de sincronización ni auditoría todavía.</span></div>';
        return;
      }

      listEl.innerHTML = history.map((h) => {
        const srcs = (h.sources || []).slice(0, 4).map((s) => {
          const url = typeof s === 'string' ? s : s.url;
          const title = typeof s === 'string' ? s : (s.title || s.url);
          return '<a href="' + esc(url) + '" target="_blank" rel="noopener" style="color:var(--cyan);text-decoration:underline;">' + esc(title) + '</a>';
        }).join(' · ');
        return \`
          <div class="log-item">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
              <strong>\${esc((h.at || '').slice(0, 19).replace('T', ' '))} UTC</strong>
              <span class="badge purple">\${esc(h.engine || '—')}</span>
            </div>
            <div>\${esc(h.summary || '')}</div>
            <div style="font-size:11.5px;color:var(--muted);">
              Trigger: <code>\${esc(h.trigger || 'manual')}</code> · Modo: <code>\${esc(h.mode || 'full')}</code> · +\${(h.added || []).length} / ↻\${(h.updated || []).length} · Total: \${h.total_models ?? '—'}
            </div>
            \${srcs ? '<div style="font-size:11.5px;color:var(--muted);">Fuentes: ' + srcs + '</div>' : ''}
          </div>
        \`;
      }).join('');
    }

    function bestElo(m) {
      const b = m.benchmarks;
      if (!b) return null;
      const vals = [b.aa_video_t2v_elo, b.aa_video_i2v_elo].filter((v) => typeof v === 'number');
      return vals.length ? Math.max(...vals) : null;
    }

    function renderCatalogTable() {
      const models = state.overview?.models || [];
      const deletedSeeds = state.overview?.deleted_seed_ids || [];

      const delBar = document.getElementById('deleted-seeds-bar');
      if (deletedSeeds.length) {
        delBar.className = 'alert show info';
        delBar.innerHTML = 'Modelos base eliminados (' + deletedSeeds.length + '): ' +
          deletedSeeds.map((id) => '<button type="button" class="chip" data-restore-seed="' + esc(id) + '">↺ Restaurar ' + esc(id) + '</button>').join(' ');
        delBar.querySelectorAll('[data-restore-seed]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            try {
              await apiJson('/api/admin/models/restore-seed', {
                method: 'POST',
                body: JSON.stringify({ id: btn.dataset.restoreSeed }),
              });
              showToast('Modelo base restaurado: ' + btn.dataset.restoreSeed, 'ok');
              await loadOverview();
            } catch (err) {
              showToast(err.message, 'err');
            }
          });
        });
      } else {
        delBar.className = 'alert';
        delBar.innerHTML = '';
      }

      const q = state.catSearch.trim().toLowerCase();
      const filtered = models.filter((m) => {
        if (state.catCategory !== 'all' && m.category !== state.catCategory) return false;
        if (state.catStatus === 'verified' && m.review_status !== 'verified') return false;
        if (state.catStatus === 'pending' && m.review_status !== 'pending') return false;
        if (state.catStatus === 'hidden' && m.published !== false) return false;
        if (state.catStatus === 'ai-sync' && m.managed_by !== 'ai-sync') return false;
        if (q) {
          const blob = [m.id, m.name, m.provider, m.family, m.category, m.price_label].filter(Boolean).join(' ').toLowerCase();
          if (!blob.includes(q)) return false;
        }
        return true;
      });

      const tbody = document.getElementById('catalog-tbody');
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:24px;">No hay modelos que coincidan con el filtro.</td></tr>';
        return;
      }

      tbody.innerHTML = filtered.map((m) => {
        const elo = bestElo(m);
        const priceStr = m.price_per_sec_usd != null ? ('$' + m.price_per_sec_usd + '/s') : 'N/A';
        const statusBadges = [
          m.review_status === 'pending'
            ? '<span class="badge amber">⏳ Pendiente</span>'
            : '<span class="badge green">✓ Verificado</span>',
          m.published === false ? '<span class="badge red">Oculto</span>' : '',
          m.managed_by === 'ai-sync' ? '<span class="badge purple">IA Sync</span>' : (m.managed_by === 'admin' ? '<span class="badge cyan">Admin</span>' : ''),
        ].filter(Boolean).join(' ');

        return \`
          <tr data-model-row="\${esc(m.id)}">
            <td>
              <div style="font-weight:700;">\${esc(m.name)}</div>
              <div style="font-size:11px;color:var(--muted);"><code>\${esc(m.id)}</code></div>
            </td>
            <td>
              <div>\${esc(m.provider)}</div>
              <div style="font-size:11px;color:var(--muted);">\${esc(m.family || '—')}</div>
            </td>
            <td><span class="badge">\${esc(m.category)}</span></td>
            <td>
              <div style="font-weight:700;color:var(--cyan);">\${esc(priceStr)}</div>
              <div style="font-size:11px;color:var(--muted);max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="\${esc(m.price_label)}">\${esc(m.price_label)}</div>
            </td>
            <td>\${elo ? '<span class="badge amber">' + elo + '</span>' : '<span style="color:var(--muted);">—</span>'}</td>
            <td><div style="display:flex;gap:4px;flex-wrap:wrap;">\${statusBadges}</div></td>
            <td>
              <div class="row-actions">
                \${(m.review_status === 'pending' || m.published === false)
                  ? '<button type="button" class="btn success sm" data-approve-model="' + esc(m.id) + '">✅ Aprobar</button>'
                  : ''}
                <button type="button" class="btn sm" data-edit-model="\${esc(m.id)}">✏️ Editar</button>
                <button type="button" class="btn danger sm" data-delete-model="\${esc(m.id)}">🗑️</button>
              </div>
            </td>
          </tr>
        \`;
      }).join('');

      tbody.querySelectorAll('[data-approve-model]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.approveModel;
          btn.disabled = true;
          try {
            await apiJson('/api/admin/models/' + encodeURIComponent(id) + '/approve', { method: 'POST' });
            showToast('Modelo aprobado y publicado: ' + id, 'ok');
            await loadOverview();
          } catch (err) {
            showToast(err.message, 'err');
            btn.disabled = false;
          }
        });
      });

      tbody.querySelectorAll('[data-edit-model]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const m = (state.overview?.models || []).find((x) => x.id === btn.dataset.editModel);
          if (m) openModelModal('edit', m);
        });
      });

      tbody.querySelectorAll('[data-delete-model]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.deleteModel;
          if (!confirm('¿Eliminar el modelo "' + id + '" del catálogo en vivo?')) return;
          btn.disabled = true;
          try {
            await apiJson('/api/admin/models/' + encodeURIComponent(id), { method: 'DELETE' });
            showToast('Modelo eliminado: ' + id, 'ok');
            await loadOverview();
          } catch (err) {
            showToast(err.message, 'err');
            btn.disabled = false;
          }
        });
      });
    }

    // Model Modal Logic
    const modelModal = document.getElementById('model-modal');
    function openModelModal(mode, model = null) {
      setAlert('model-form-alert', '');
      document.getElementById('m-mode').value = mode;
      document.getElementById('model-modal-title').textContent = mode === 'create' ? 'Nuevo Modelo en Catálogo' : ('Editar: ' + (model?.name || ''));
      const idEl = document.getElementById('m-id');
      idEl.value = model?.id || '';
      idEl.readOnly = mode === 'edit';
      document.getElementById('m-family').value = model?.family || '';
      document.getElementById('m-name').value = model?.name || '';
      document.getElementById('m-provider').value = model?.provider || '';
      document.getElementById('m-category').value = model?.category || 'video';
      document.getElementById('m-origin').value = model?.origin || 'Global';
      document.getElementById('m-price-usd').value = model?.price_per_sec_usd ?? '';
      document.getElementById('m-price-label').value = model?.price_label || '';
      document.getElementById('m-max-dur').value = model?.max_duration_sec ?? 15;
      document.getElementById('m-url').value = model?.url || '';
      document.getElementById('m-audio-mode').value = model?.audio_mode || 'native';
      document.getElementById('m-audio-label').value = model?.audio_label || '';
      document.getElementById('m-t2v-elo').value = model?.benchmarks?.aa_video_t2v_elo ?? '';
      document.getElementById('m-i2v-elo').value = model?.benchmarks?.aa_video_i2v_elo ?? '';
      document.getElementById('m-rank-label').value = model?.benchmarks?.rank_label || '';
      document.getElementById('m-speed-note').value = model?.benchmarks?.speed_note || '';
      document.getElementById('m-endpoints').value = (model?.endpoint_ids || []).join(', ');
      document.getElementById('m-channels').value = (model?.access_channels || []).join(', ');
      document.getElementById('m-highlights').value = model?.highlights || '';
      document.getElementById('m-realtime').checked = Boolean(model?.realtime);
      document.getElementById('m-emotion').checked = Boolean(model?.emotion_control);
      document.getElementById('m-lipsync').checked = Boolean(model?.lip_sync);
      document.getElementById('m-published').checked = model ? model.published !== false : true;
      document.getElementById('m-review-status').value = model?.review_status || 'verified';
      modelModal.classList.add('open');
    }

    function closeModelModal() {
      modelModal.classList.remove('open');
    }

    document.getElementById('new-model-btn').addEventListener('click', () => openModelModal('create'));
    document.getElementById('close-model-modal').addEventListener('click', closeModelModal);
    document.getElementById('cancel-model-modal').addEventListener('click', closeModelModal);
    modelModal.addEventListener('click', (e) => { if (e.target === modelModal) closeModelModal(); });

    document.getElementById('model-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('model-form-alert', '');
      const mode = document.getElementById('m-mode').value;
      const id = document.getElementById('m-id').value.trim();
      const splitCsv = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean);

      const priceRaw = document.getElementById('m-price-usd').value.trim();
      const t2vRaw = document.getElementById('m-t2v-elo').value.trim();
      const i2vRaw = document.getElementById('m-i2v-elo').value.trim();
      const rankLabel = document.getElementById('m-rank-label').value.trim();
      const speedNote = document.getElementById('m-speed-note').value.trim();

      const payload = {
        id,
        family: document.getElementById('m-family').value.trim(),
        name: document.getElementById('m-name').value.trim(),
        provider: document.getElementById('m-provider').value.trim(),
        category: document.getElementById('m-category').value,
        origin: document.getElementById('m-origin').value.trim(),
        price_per_sec_usd: priceRaw === '' ? null : Number(priceRaw),
        price_label: document.getElementById('m-price-label').value.trim(),
        max_duration_sec: Number(document.getElementById('m-max-dur').value) || 15,
        url: document.getElementById('m-url').value.trim(),
        audio_mode: document.getElementById('m-audio-mode').value,
        audio_label: document.getElementById('m-audio-label').value.trim(),
        endpoint_ids: splitCsv(document.getElementById('m-endpoints').value),
        access_channels: splitCsv(document.getElementById('m-channels').value),
        highlights: document.getElementById('m-highlights').value.trim(),
        realtime: document.getElementById('m-realtime').checked,
        emotion_control: document.getElementById('m-emotion').checked,
        lip_sync: document.getElementById('m-lipsync').checked,
        published: document.getElementById('m-published').checked,
        review_status: document.getElementById('m-review-status').value,
        benchmarks: (t2vRaw || i2vRaw || rankLabel || speedNote) ? {
          aa_video_t2v_elo: t2vRaw ? Number(t2vRaw) : null,
          aa_video_i2v_elo: i2vRaw ? Number(i2vRaw) : null,
          rank_label: rankLabel,
          speed_note: speedNote,
        } : null,
      };

      const btn = document.getElementById('save-model-btn');
      btn.disabled = true;
      try {
        if (mode === 'create') {
          await apiJson('/api/admin/models', { method: 'POST', body: JSON.stringify(payload) });
          showToast('Modelo creado: ' + payload.name, 'ok');
        } else {
          await apiJson('/api/admin/models/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(payload) });
          showToast('Modelo actualizado: ' + payload.name, 'ok');
        }
        closeModelModal();
        await loadOverview();
      } catch (err) {
        setAlert('model-form-alert', err.message, 'err');
      } finally {
        btn.disabled = false;
      }
    });

    // Event bindings
    document.getElementById('setup-retry-btn').addEventListener('click', () => window.location.reload());

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('login-alert', '');
      const password = document.getElementById('login-password').value;
      const btn = document.getElementById('login-submit-btn');
      btn.disabled = true;
      try {
        const resp = await apiJson('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ password }),
        });
        document.getElementById('login-password').value = '';
        state.session = {
          configured: true,
          authenticated: true,
          expires_at: resp.expires_at,
        };
        renderViewState();
        await loadOverview();
        showToast('Sesión iniciada correctamente.', 'ok');
      } catch (err) {
        setAlert('login-alert', err.message, 'err');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('logout-btn').addEventListener('click', async () => {
      try {
        await apiJson('/api/admin/logout', { method: 'POST' });
      } catch {}
      state.session.authenticated = false;
      state.overview = null;
      renderViewState();
      showToast('Sesión cerrada.', 'ok');
    });

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        state.activeTab = tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-panel').forEach((p) => {
          p.style.display = p.id === ('panel-' + tab) ? 'block' : 'none';
        });
      });
    });

    document.getElementById('cfg-provider').addEventListener('change', (e) => {
      const provider = e.target.value;
      const preset = BOOT.presets?.[provider];
      if (preset) {
        document.getElementById('cfg-model').value = preset.default_model;
      }
      renderModelPresets(provider);
    });

    document.getElementById('config-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      setAlert('cfg-alert', '');
      const btn = document.getElementById('cfg-save-btn');
      btn.disabled = true;
      try {
        const body = {
          active_provider: document.getElementById('cfg-provider').value,
          active_model: document.getElementById('cfg-model').value.trim(),
          gemini_grounding_enabled: document.getElementById('cfg-grounding').checked,
          public_chat_enabled: document.getElementById('cfg-public-chat').checked,
          public_chat_model: document.getElementById('cfg-public-model').value.trim(),
          public_chat_rate_limit_per_hour: Number(document.getElementById('cfg-rate-limit').value) || 25,
          cron_enabled: document.getElementById('cfg-cron-enabled').checked,
          cron_mode: document.getElementById('cfg-cron-mode').value,
        };
        await apiJson('/api/admin/config', { method: 'PUT', body: JSON.stringify(body) });
        showToast('Configuración IA guardada en CATALOG_KV.', 'ok');
        await loadOverview();
      } catch (err) {
        setAlert('cfg-alert', err.message, 'err');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('admin-sync-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('admin-sync-btn');
      const mode = document.getElementById('admin-sync-mode').value;
      const focus = document.getElementById('admin-sync-focus').value.trim();
      btn.disabled = true;
      setAlert('admin-sync-alert', '🔎 Ejecutando sincronización IA en vivo… (puede tardar 10–30s)', 'info');
      try {
        const data = await apiJson('/api/admin/sync', {
          method: 'POST',
          body: JSON.stringify({ mode, focus }),
        });
        setAlert(
          'admin-sync-alert',
          '✅ Sync completado (' + data.engine + '): +' + (data.added || []).length + ' nuevos, ↻' + (data.updated || []).length + ' actualizados. ' + (data.summary || ''),
          'ok'
        );
        showToast('Catálogo sincronizado con IA.', 'ok');
        await loadOverview();
      } catch (err) {
        setAlert('admin-sync-alert', '⚠️ ' + err.message, 'err');
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('refresh-logs-btn').addEventListener('click', () => loadOverview().catch((e) => showToast(e.message, 'err')));
    document.getElementById('cat-search').addEventListener('input', (e) => { state.catSearch = e.target.value; renderCatalogTable(); });
    document.getElementById('cat-status-filter').addEventListener('change', (e) => { state.catStatus = e.target.value; renderCatalogTable(); });
    document.getElementById('cat-category-filter').addEventListener('change', (e) => { state.catCategory = e.target.value; renderCatalogTable(); });

    // Initial boot
    renderViewState();
    if (state.session.configured && state.session.authenticated) {
      loadOverview().catch((err) => showToast(err.message, 'err'));
    }
  </script>
</body>
</html>`;
}
