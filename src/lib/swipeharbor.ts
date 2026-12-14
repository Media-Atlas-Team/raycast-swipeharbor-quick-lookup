export const SWIPEHARBOR_ORIGIN = 'https://swipeharbor.com';
export const DOMAIN_PULSE_PATH = '/api/public/domain-pulse';

export interface DomainPulseNetworkCount {
  network: string;
  count: number;
}

export interface DomainPulseAdPreview {
  id: string;
  platform: string;
  headline: string;
  foreverLink: string;
}

export interface DomainPulseSummary {
  domain: string;
  activeAds: number | null;
  totalAds: number | null;
  networks: DomainPulseNetworkCount[];
  topAds: DomainPulseAdPreview[];
  raw: Record<string, unknown>;
}

export class DomainPulseError extends Error {
  status: number;
  code: string;
  endpoint: string;

  constructor(message: string, status: number, code: string, endpoint: string) {
    super(message);
    this.name = 'DomainPulseError';
    this.status = status;
    this.code = code;
    this.endpoint = endpoint;
  }
}

export function normalizeDomain(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    throw new DomainPulseError('Enter a domain name (e.g., example.com).', 0, 'EMPTY_DOMAIN', DOMAIN_PULSE_PATH);
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let host: string;
  try {
    host = new URL(withScheme).hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  } catch {
    throw new DomainPulseError(`Invalid domain: "${raw}"`, 0, 'INVALID_DOMAIN', DOMAIN_PULSE_PATH);
  }
  if (!host || !host.includes('.') || !/^[a-z0-9.-]+$/.test(host)) {
    throw new DomainPulseError(`Invalid domain: "${raw}"`, 0, 'INVALID_DOMAIN', DOMAIN_PULSE_PATH);
  }
  return host;
}

export function normalizeAuditUrl(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    throw new DomainPulseError('Enter a landing page URL or domain.', 0, 'EMPTY_URL', '/tools/funnel-audit');
  }
  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasExplicitScheme ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new DomainPulseError(`Invalid URL: "${raw}"`, 0, 'INVALID_URL', '/tools/funnel-audit');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new DomainPulseError(
      `Unsupported URL protocol "${parsed.protocol}". Only http:// and https:// URLs are allowed.`,
      0,
      'UNSUPPORTED_PROTOCOL',
      '/tools/funnel-audit',
    );
  }
  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    throw new DomainPulseError(`Invalid landing page hostname in "${raw}".`, 0, 'INVALID_URL', '/tools/funnel-audit');
  }
  return parsed.toString();
}

export function buildDomainPulseApiUrl(domain: string): string {
  const clean = normalizeDomain(domain);
  return `${SWIPEHARBOR_ORIGIN}${DOMAIN_PULSE_PATH}?domain=${encodeURIComponent(clean)}`;
}

export function buildBrandLookupUrl(domain?: string): string {
  if (!domain || !domain.trim()) {
    return `${SWIPEHARBOR_ORIGIN}/brand-ad-lookup`;
  }
  const clean = normalizeDomain(domain);
  return `${SWIPEHARBOR_ORIGIN}/brand-ad-lookup?domain=${encodeURIComponent(clean)}`;
}

export function buildFunnelAuditUrl(rawUrl?: string): string {
  if (!rawUrl || !rawUrl.trim()) {
    return `${SWIPEHARBOR_ORIGIN}/tools/funnel-audit`;
  }
  const normalized = normalizeAuditUrl(rawUrl);
  return `${SWIPEHARBOR_ORIGIN}/tools/funnel-audit?url=${encodeURIComponent(normalized)}`;
}

export function buildVslSearchUrl(query?: string): string {
  const clean = (query ?? '').trim();
  if (!clean) {
    return `${SWIPEHARBOR_ORIGIN}/vsl`;
  }
  return `${SWIPEHARBOR_ORIGIN}/vsl?q=${encodeURIComponent(clean)}`;
}

export function parseDomainPulseResponse(
  domain: string,
  payload: unknown,
): DomainPulseSummary {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new DomainPulseError(
      'SwipeHarbor Domain Pulse returned an unexpected response payload.',
      200,
      'INVALID_PAYLOAD',
      DOMAIN_PULSE_PATH,
    );
  }

  const record = payload as Record<string, unknown>;
  if (record.ok === false) {
    const errText =
      typeof record.error === 'string'
        ? record.error
        : typeof record.message === 'string'
          ? record.message
          : 'Domain Pulse reported an unavailable state.';
    throw new DomainPulseError(errText, 200, 'API_UNAVAILABLE', DOMAIN_PULSE_PATH);
  }

  const data =
    record.data && typeof record.data === 'object' && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : record;

  const activeAds = typeof data.activeAds === 'number' ? data.activeAds : null;
  const totalAds = typeof data.totalAds === 'number' ? data.totalAds : null;

  const networks: DomainPulseNetworkCount[] = [];
  if (data.networks && typeof data.networks === 'object' && !Array.isArray(data.networks)) {
    for (const [network, count] of Object.entries(data.networks as Record<string, unknown>)) {
      if (typeof count === 'number' && Number.isFinite(count)) {
        networks.push({ network, count });
      }
    }
  } else if (Array.isArray(data.networks)) {
    for (const item of data.networks) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>;
        const name = String(entry.network ?? entry.platform ?? '').trim();
        const count = Number(entry.count ?? entry.ads ?? NaN);
        if (name && Number.isFinite(count)) {
          networks.push({ network: name, count });
        }
      }
    }
  }

  const rawAds = Array.isArray(data.topAds)
    ? data.topAds
    : Array.isArray(data.ads)
      ? data.ads
      : [];
  const topAds: DomainPulseAdPreview[] = rawAds
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .slice(0, 5)
    .map((ad, idx) => ({
      id: String(ad.id ?? idx + 1),
      platform: String(ad.platform ?? 'unknown'),
      headline: String(ad.headline ?? ad.title ?? 'Observed Ad Creative'),
      foreverLink: String(ad.foreverLink ?? ad.url ?? buildBrandLookupUrl(domain)),
    }));

  return {
    domain,
    activeAds,
    totalAds,
    networks,
    topAds,
    raw: record,
  };
}

export async function fetchDomainPulse(
  rawDomain: string,
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<DomainPulseSummary> {
  const domain = normalizeDomain(rawDomain);
  const url = buildDomainPulseApiUrl(domain);

  if (typeof fetchImpl !== 'function') {
    throw new DomainPulseError('Fetch is unavailable in this runtime.', 0, 'FETCH_UNAVAILABLE', DOMAIN_PULSE_PATH);
  }

  // Strictly single request — fail closed on non-2xx or invalid JSON with zero retry loops.
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'User-Agent': 'raycast-swipeharbor-quick-lookup/1.0.0 (Media Atlas)',
    },
  });

  const text = await response.text();
  if (!response.ok) {
    let detail = `Domain Pulse unavailable (HTTP ${response.status}).`;
    try {
      const errJson = JSON.parse(text) as Record<string, unknown>;
      if (typeof errJson.error === 'string') {
        detail = `Domain Pulse error (${response.status}): ${errJson.error}`;
      } else if (typeof errJson.message === 'string') {
        detail = `Domain Pulse error (${response.status}): ${errJson.message}`;
      }
    } catch {
      // keep clean HTTP error message without leaking raw HTML
    }
    throw new DomainPulseError(detail, response.status, `HTTP_${response.status}`, DOMAIN_PULSE_PATH);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new DomainPulseError(
      `SwipeHarbor Domain Pulse returned non-JSON content (HTTP ${response.status}).`,
      response.status,
      'INVALID_JSON',
      DOMAIN_PULSE_PATH,
    );
  }

  return parseDomainPulseResponse(domain, parsed);
}
