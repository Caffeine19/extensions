export interface VisitUrl {
  /** Normalized href to open, e.g. "https://www.google.com/" */
  href: string;
  /** Display form shown on the Visit row: keeps a typed scheme, e.g. "https://example.com/x" or "example.com/" */
  display: string;
}

// bare host with optional port and path/query/fragment, e.g. "www.google.com",
// "example.com:8080/x?y=1", "localhost:3000", "192.168.1.1", "[::1]"
const HOST_PATTERN =
  /^(?<host>(?:[a-z0-9-]+\.)*[a-z0-9-]+|\[[0-9a-f:]+\]|\d{1,3}(?:\.\d{1,3}){3})(?<port>:\d{1,5})?(?<rest>[/?#][^\s]*)?$/i;

function classifyHost(host: string): "domain" | "local" | undefined {
  if (host === "localhost" || host.startsWith("[")) return "local";
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return "local";
  if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host)) {
    const tld = host.split(".").pop() ?? "";
    if (tld.length >= 2 && /[a-z]/i.test(tld)) return "domain";
  }
  return undefined;
}

/**
 * Returns a visitable URL when the query looks like one (typed or pasted into
 * the search bar), so it can be opened directly instead of searched — the
 * behavior browser command bars (Zen, Arc) call "Visit".
 *
 * The display form follows the input, like Zen: a typed scheme is kept
 * ("https://example.com/x"), a bare host is shown without one ("example.com/").
 */
export function getVisitUrl(query: string): VisitUrl | undefined {
  const trimmed = query.trim();
  if (!trimmed || /\s/.test(trimmed)) return undefined;

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      return { href: url.href, display: url.href };
    } catch {
      return undefined;
    }
  }

  const match = HOST_PATTERN.exec(trimmed);
  if (!match?.groups) return undefined;
  const { host, port, rest } = match.groups;
  const kind = classifyHost(host);
  if (!kind) return undefined;

  const scheme = kind === "local" ? "http" : "https";
  try {
    const url = new URL(`${scheme}://${host}${port ?? ""}${rest ?? "/"}`);
    return { href: url.href, display: host + (port ?? "") + (rest ?? "/") };
  } catch {
    return undefined;
  }
}
