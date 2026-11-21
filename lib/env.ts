// lib/env.ts
// Centralized, typed environment configuration.
// All access is lazy (runtime) so secrets are never validated at build/module-import time.
// Never expose secret values to browser code. Never log secret values.

interface EnvConfig {
  // Required runtime secrets (server-side only)
  JWT_SECRET: string | undefined;
  MONGODB_URI: string | undefined;
  JWT_REFRESH_SECRET: string | undefined;

  // Optional runtime configuration
  NODE_ENV: string | undefined;
  NEXT_PUBLIC_APP_URL: string | undefined;
  NEXT_PUBLIC_API_URL: string | undefined;
}

const env: EnvConfig = {
  JWT_SECRET: process.env.JWT_SECRET,
  MONGODB_URI: process.env.MONGODB_URI,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
};

/**
 * Get the JWT secret. Returns undefined if not configured (build-safe).
 * Callers must handle the undefined case at runtime.
 */
export function getJwtSecret(): string | undefined {
  return env.JWT_SECRET;
}

/**
 * Get the JWT refresh secret. Returns undefined if not configured.
 */
export function getJwtRefreshSecret(): string | undefined {
  return env.JWT_REFRESH_SECRET;
}

/**
 * Get the MongoDB URI. Returns undefined if not configured (build-safe).
 */
export function getMongoDbUri(): string | undefined {
  return env.MONGODB_URI;
}

/**
 * Get the Next.js app URL. Returns undefined if not configured.
 */
export function getAppUrl(): string | undefined {
  return env.NEXT_PUBLIC_APP_URL;
}

/**
 * Get the public API base URL. Falls back to "/api" if not set.
 */
export function getApiBaseUrl(): string {
  return env.NEXT_PUBLIC_API_URL || "/api";
}

/**
 * Get the Node environment. Defaults to "development".
 */
export function getNodeEnv(): string {
  return env.NODE_ENV || "development";
}

/**
 * Validate that required runtime secrets are present.
 * Returns a list of missing variable names. Does NOT throw.
 * Safe to call during build; will simply report missing vars.
 */
export function validateEnv(): { valid: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!env.JWT_SECRET) missing.push("JWT_SECRET");
  if (!env.MONGODB_URI) missing.push("MONGODB_URI");
  return { valid: missing.length === 0, missing };
}

/**
 * Require JWT_SECRET at runtime. Throws a controlled error if missing,
 * but only when actually called (never at module import/build time).
 * Does not expose the secret value.
 */
export function requireJwtSecret(): string {
  if (!env.JWT_SECRET) {
    const err = new Error(
      "JWT_SECRET environment variable is not set. Configure it in your deployment environment.",
    );
    // Log without exposing the secret
    console.error("[env] JWT_SECRET is missing. Authentication will fail until configured.");
    throw err;
  }
  return env.JWT_SECRET;
}

/**
 * Require MONGODB_URI at runtime. Throws a controlled error if missing,
 * but only when actually called (never at module import/build time).
 */
export function requireMongoDbUri(): string {
  if (!env.MONGODB_URI) {
    const err = new Error(
      "MONGODB_URI environment variable is not set. Configure it in your deployment environment.",
    );
    console.error("[env] MONGODB_URI is missing. Database connection will fail until configured.");
    throw err;
  }
  return env.MONGODB_URI;
}

/**
 * Check if JWT_SECRET meets minimum length for production.
 * Does not expose the secret value.
 */
export function isJwtSecretProductionSafe(): boolean {
  if (env.NODE_ENV !== "production") return true;
  if (!env.JWT_SECRET) return false;
  return env.JWT_SECRET.length >= 32;
}

export default env;
