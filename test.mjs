import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  DomainPulseError,
  buildBrandLookupUrl,
  buildDomainPulseApiUrl,
  buildFunnelAuditUrl,
  buildVslSearchUrl,
  fetchDomainPulse,
  normalizeAuditUrl,
  normalizeDomain,
} from './src/lib/swipeharbor.ts';

const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

test('Raycast package.json has Media Atlas author, icon, and 3 required commands', () => {
  assert.equal(pkg.author, 'media-atlas');
  assert.equal(pkg.name, 'swipeharbor-quick-lookup');
  assert.equal(pkg.commands.length, 3);
  assert.deepEqual(
    pkg.commands.map((c) => c.name),
    ['domain-pulse', 'funnel-audit', 'vsl-search'],
  );
  assert.ok(fs.existsSync(new URL('./assets/command-icon.png', import.meta.url)));
});

test('normalizeDomain and URL builders produce clean canonical SwipeHarbor URLs', () => {
  assert.equal(normalizeDomain('https://WWW.Example.com/landing?ref=1'), 'example.com');
  assert.equal(buildDomainPulseApiUrl('ag1.com'), 'https://swipeharbor.com/api/public/domain-pulse?domain=ag1.com');
  assert.equal(buildBrandLookupUrl('ag1.com'), 'https://swipeharbor.com/brand-ad-lookup?domain=ag1.com');
  assert.equal(buildBrandLookupUrl(), 'https://swipeharbor.com/brand-ad-lookup');
  assert.equal(
    buildFunnelAuditUrl('example.com/offer'),
    'https://swipeharbor.com/tools/funnel-audit?url=https%3A%2F%2Fexample.com%2Foffer',
  );
  assert.equal(buildVslSearchUrl('joint pain'), 'https://swipeharbor.com/vsl?q=joint%20pain');
  assert.equal(buildVslSearchUrl(''), 'https://swipeharbor.com/vsl');
});

test('normalizeAuditUrl rejects dangerous non-http(s) protocols', () => {
  assert.throws(() => normalizeAuditUrl('javascript:alert(1)'), DomainPulseError);
  assert.throws(() => normalizeDomain('not_a_domain'), DomainPulseError);
});

test('fetchDomainPulse parses valid JSON summary cleanly', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          domain: 'example.com',
          activeAds: 12,
          totalAds: 44,
          networks: { newsbreak: 8, taboola: 4 },
          topAds: [{ id: 'a1', platform: 'newsbreak', headline: 'Top Ad', foreverLink: 'https://swipeharbor.com/ad/a1' }],
        });
      },
    };
  };

  const res = await fetchDomainPulse('https://www.example.com/', mockFetch);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://swipeharbor.com/api/public/domain-pulse?domain=example.com');
  assert.equal(res.activeAds, 12);
  assert.equal(res.totalAds, 44);
  assert.equal(res.networks.length, 2);
  assert.equal(res.topAds[0].id, 'a1');
});

test('fetchDomainPulse fails closed on 404/401/500 and non-JSON HTML with ZERO retries', async () => {
  for (const status of [401, 403, 404, 500]) {
    let count = 0;
    const mockFetch = async () => {
      count += 1;
      return {
        ok: false,
        status,
        async text() {
          return JSON.stringify({ error: `Unavailable ${status}` });
        },
      };
    };
    await assert.rejects(
      () => fetchDomainPulse('example.com', mockFetch),
      (err) => err instanceof DomainPulseError && err.status === status,
    );
    assert.equal(count, 1);
  }

  let htmlCount = 0;
  await assert.rejects(
    () =>
      fetchDomainPulse('example.com', async () => {
        htmlCount += 1;
        return { ok: true, status: 200, async text() { return '<html>Not JSON</html>'; } };
      }),
    (err) => err instanceof DomainPulseError && err.code === 'INVALID_JSON',
  );
  assert.equal(htmlCount, 1);
});
