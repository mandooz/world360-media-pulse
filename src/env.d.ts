/// <reference types="astro/client" />

import type { EditionConfig } from '@/config/editions';
import type { LangCode } from '@/types/media';

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

export interface KVNamespaceLike {
  get<T = unknown>(key: string, type?: 'text' | 'json'): Promise<T | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

type RuntimeEnv = {
  DB?: D1DatabaseLike;
  SESSION?: KVNamespaceLike;
  TMDB_API_KEY?: string;
  GEMINI_API_KEY?: string;
  INDEXNOW_KEY?: string;
  ADMIN_PASSPHRASE?: string;
  [key: string]: unknown;
};

declare global {
  namespace App {
    interface Locals {
      lang: LangCode;
      edition: EditionConfig;
      origin: string;
      isSubdomain: boolean;
      db: D1DatabaseLike | null;
      kv: KVNamespaceLike | null;
      envVars: Record<string, string | undefined>;
      runtime?: {
        env?: RuntimeEnv;
        ctx?: {
          waitUntil: (promise: Promise<unknown>) => void;
        };
      };
    }
  }
}

export {};
