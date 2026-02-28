export type ArcheMode = "local" | "managed";

export interface ArcheConfig {
  mode: ArcheMode;
  url: string;
  apiKey?: string;
}

const DEFAULT_LOCAL_URL = "http://localhost:7080";

function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export function loadConfig(env: Record<string, string | undefined> = process.env): ArcheConfig {
  const mode = (env.ARCHE_MODE ?? "local") as ArcheMode;
  const url = normalizeUrl(env.ARCHE_URL ?? DEFAULT_LOCAL_URL);
  const apiKey = env.ARCHE_API_KEY?.trim();

  if (mode !== "local" && mode !== "managed") {
    throw new Error(`Invalid ARCHE_MODE: ${mode}`);
  }

  if (mode === "managed" && !apiKey) {
    throw new Error("ARCHE_API_KEY is required when ARCHE_MODE=managed");
  }

  return {
    mode,
    url,
    apiKey,
  };
}
