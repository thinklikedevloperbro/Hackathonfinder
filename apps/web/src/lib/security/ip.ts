// Which IP address a request came from. Proxy headers can be typed by anyone, so they are only
// believed as far as the deployment says: TRUST_PROXY_HEADER names the header the trusted proxy
// sets, and for X-Forwarded-For TRUSTED_PROXY_COUNT says how many proxies append to it.
// Pure function, unit tested.

export interface IpConfig {
  /** 'x-real-ip' (default), 'cf-connecting-ip', 'x-forwarded-for' or 'none'. */
  header?: string;
  /** For x-forwarded-for: proxies in front of the app that append to it (default 1). */
  proxies?: number;
}

export function ipConfigFromEnv(env: Record<string, string | undefined> = process.env): IpConfig {
  return {
    header: env.TRUST_PROXY_HEADER?.trim().toLowerCase() || undefined,
    proxies: env.TRUSTED_PROXY_COUNT ? Math.max(1, Number(env.TRUSTED_PROXY_COUNT) || 1) : undefined,
  };
}

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-f:]+(?:%[0-9a-z]+)?$/i;

/** A clean IP string, or '' when the value isn't one (a forged header full of junk, say). */
export function parseIp(value: string | null | undefined): string {
  if (!value) return '';
  let v = value.trim();
  // "1.2.3.4:5678" and "[2001:db8::1]:443"
  const bracket = v.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracket) v = bracket[1];
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(v)) v = v.split(':')[0];
  if (v.toLowerCase().startsWith('::ffff:') && IPV4.test(v.slice(7))) v = v.slice(7);
  if (IPV4.test(v)) return v;
  if (v.includes(':') && IPV6.test(v) && v.length <= 45) return v.toLowerCase();
  return '';
}

/**
 * The client IP.
 * - x-real-ip / cf-connecting-ip: one value set by the proxy; used as is.
 * - x-forwarded-for: each proxy appends the address it saw, so the trustworthy entry is the
 *   one `proxies` places from the right. Entries further left were supplied by the client.
 */
export function resolveClientIp(get: (name: string) => string | null | undefined, config: IpConfig = {}): string {
  const header = config.header ?? 'x-real-ip';
  if (header === 'none') return 'unknown';
  if (header === 'x-forwarded-for') {
    const parts = (get('x-forwarded-for') ?? '').split(',').map((p) => p.trim()).filter(Boolean);
    const index = parts.length - (config.proxies ?? 1);
    return parseIp(parts[Math.max(0, index)]) || 'unknown';
  }
  const direct = parseIp(get(header));
  if (direct) return direct;
  // Default setup only: fall back to the right-most X-Forwarded-For entry (added by our own
  // proxy), never the left-most one, which the visitor controls.
  if (!config.header) {
    const parts = (get('x-forwarded-for') ?? '').split(',').map((p) => p.trim()).filter(Boolean);
    return parseIp(parts[parts.length - 1]) || 'unknown';
  }
  return 'unknown';
}

/** The /24 of an IPv4 address or the /48 of an IPv6 one: groups a botnet's neighbours without storing the full address. */
export function ipPrefix(ip: string): string {
  if (IPV4.test(ip)) return `${ip.split('.').slice(0, 3).join('.')}.0/24`;
  if (ip.includes(':')) {
    const head = ip.split('::')[0].split(':').filter(Boolean).slice(0, 3);
    return `${head.join(':')}::/48`;
  }
  return 'unknown';
}
