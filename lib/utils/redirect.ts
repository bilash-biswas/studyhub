/**
 * Restricts post-login/post-registration redirects to same-origin relative paths
 * to prevent open-redirect vulnerabilities.
 */
export function sanitizeRedirectPath(
  rawUrl: string | null | undefined,
  fallback: string = "/dashboard"
): string {
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
