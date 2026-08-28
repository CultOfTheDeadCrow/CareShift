// Typed, fail-fast access to build-time environment variables (D-06).
//
// Throws a named, actionable error at import time when a required variable
// is absent or malformed, rather than letting an undefined base URL reach
// the network later.

class MissingEnvVarError extends Error {
  constructor(name: string) {
    super(
      `Missing required environment variable "${name}". Set it in .env.local ` +
        `(see .env.example) before running the app.`,
    );
    this.name = 'MissingEnvVarError';
  }
}

function readAbsoluteHttpsUrl(name: string, value: string | undefined): string {
  if (!value || value.trim() === '') {
    throw new MissingEnvVarError(name);
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(
      `Environment variable "${name}" is not a valid absolute URL: "${value}"`,
    );
  }

  // Local-first development points at a plain http:// loopback PocketBase
  // instance; production must be an https:// origin. Allow http only for
  // 127.0.0.1/localhost so a misconfigured deploy still fails loudly.
  const isLoopbackHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');

  if (parsed.protocol !== 'https:' && !isLoopbackHttp) {
    throw new Error(
      `Environment variable "${name}" must be an absolute https:// URL ` +
        `(or an http://127.0.0.1 / http://localhost URL for local development), got: "${value}"`,
    );
  }

  return value;
}

export const env = {
  VITE_PB_URL: readAbsoluteHttpsUrl('VITE_PB_URL', import.meta.env.VITE_PB_URL),
};
