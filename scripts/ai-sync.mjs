#!/usr/bin/env node
/**
 * Local AI Catalog Sync helper for AgentMine Models.
 *
 * Usage (dry-run / preview via Secret Vault):
 *   ~/.gemini/config/plugins/secret-vault/bin/secret-vault-run --secret GEMINI_API_KEY -- node scripts/ai-sync.mjs
 *
 * Usage (trigger remote deployed Worker):
 *   ~/.gemini/config/plugins/secret-vault/bin/secret-vault-run --secret SHORTFORGE_ADMIN_PASSWORD -- \
 *     node scripts/ai-sync.mjs --remote https://models.agentmine.org --mode full
 */
import { runAiCatalogSync } from '../src/ai-updater.js';

function parseArgs(argv) {
  const opts = { mode: 'full', focus: '', remote: '' };
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--mode' && argv[i + 1]) opts.mode = argv[++i];
    else if (arg === '--focus' && argv[i + 1]) opts.focus = argv[++i];
    else if (arg === '--remote' && argv[i + 1]) opts.remote = argv[++i];
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv);

  if (opts.remote) {
    const token = process.env.ADMIN_SECRET || process.env.SHORTFORGE_ADMIN_PASSWORD || '';
    if (!token) {
      console.error('Error: ADMIN_SECRET (or SHORTFORGE_ADMIN_PASSWORD) is required for --remote sync.');
      process.exit(1);
    }
    const url = `${opts.remote.replace(/\/$/, '')}/api/admin/sync`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: opts.mode, focus: opts.focus }),
    });
    const data = await res.json();
    console.log(JSON.stringify({ status: res.status, ...data }, null, 2));
    if (!res.ok) process.exit(1);
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    console.error('Error: GEMINI_API_KEY not found in environment. Run with secret-vault-run --secret GEMINI_API_KEY.');
    process.exit(1);
  }

  const res = await runAiCatalogSync(
    {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY,
      GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
    },
    { mode: opts.mode, focus: opts.focus, trigger: 'local_cli' }
  );
  console.log(JSON.stringify(res, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
