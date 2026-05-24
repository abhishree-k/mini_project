/**
 * Pure client-side JWT decoder
 * Extracts and decodes the JWT payload without external libraries
 */

export interface DecodedToken {
  sub: string;
  exp: number;
}

/**
 * Decode JWT token payload (base64url decode, no library)
 * Returns { sub, exp } or null if invalid
 */
export function decodeToken(token: string): DecodedToken | null {
  try {
    // JWT format: header.payload.signature
    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const payload = parts[1];
    if (!payload) return null;

    // Base64url decode: replace - with +, _ with /
    const decoded = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const parsed = JSON.parse(decoded);

    // Validate required fields
    if (typeof parsed.sub !== "string" || typeof parsed.exp !== "number") {
      return null;
    }

    return {
      sub: parsed.sub,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
