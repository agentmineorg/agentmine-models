import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

test('GET /api/compare returns $/sec leaderboards, picks, and filtered routing_feed', async () => {
  const res = await worker.fetch(
    new Request('https://models.agentmine.org/api/compare?category=video&audio=native&max_price=0.10&limit=5'),
    {}
  );
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.picks?.cheapest_video, 'cheapest_video pick should exist');
  assert.ok(data.picks?.cheapest_native_audio, 'cheapest_native_audio pick should exist');
  assert.ok(Array.isArray(data.leaderboards?.cheapest_video), 'leaderboards.cheapest_video should be array');
  assert.ok(Array.isArray(data.routing_feed) && data.routing_feed.length > 0, 'routing_feed should have models');
  for (const item of data.routing_feed) {
    assert.equal(item.category, 'video');
    assert.equal(item.audio_mode, 'native');
    assert.ok(item.price_per_sec_usd <= 0.10);
  }
  // Sorted ascending by price_per_sec_usd
  for (let i = 1; i < data.routing_feed.length; i += 1) {
    assert.ok(data.routing_feed[i].price_per_sec_usd >= data.routing_feed[i - 1].price_per_sec_usd);
  }
});

test('Bilingual homepage (?lang=en and default es), JSON-LD, robots.txt, sitemap.xml, llms.txt & SKILL.md', async () => {
  const enRes = await worker.fetch(new Request('https://models.agentmine.org/?lang=en'), {});
  assert.equal(enRes.status, 200);
  const enHtml = await enRes.text();
  assert.match(enHtml, /<html lang="en">/);
  assert.match(enHtml, /application\/ld\+json/);
  assert.match(enHtml, /hreflang="en"/);
  assert.match(enHtml, /compare-grid/);
  assert.match(enHtml, /agentmine-browser-bridge/);

  const robotsRes = await worker.fetch(new Request('https://models.agentmine.org/robots.txt'), {});
  assert.equal(robotsRes.status, 200);
  assert.match(await robotsRes.text(), /Sitemap: https:\/\/models\.agentmine\.org\/sitemap\.xml/);

  const sitemapRes = await worker.fetch(new Request('https://models.agentmine.org/sitemap.xml'), {});
  assert.equal(sitemapRes.status, 200);
  assert.match(await sitemapRes.text(), /\/api\/compare/);

  const llmsRes = await worker.fetch(new Request('https://models.agentmine.org/llms.txt'), {});
  const llmsTxt = await llmsRes.text();
  assert.match(llmsTxt, /\/api\/compare/);
  assert.match(llmsTxt, /agentmine-browser-bridge/);

  const skillRes = await worker.fetch(new Request('https://models.agentmine.org/SKILL.md'), {});
  const skillTxt = await skillRes.text();
  assert.match(skillTxt, /\/api\/compare/);
  assert.match(skillTxt, /agentmine-browser-bridge/);
});
