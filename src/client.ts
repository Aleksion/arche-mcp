import type { ArcheConfig } from "./config";

export class ArcheClientError extends Error {
  readonly status?: number;
  readonly body?: unknown;

  constructor(message: string, status?: number, body?: unknown) {
    super(message);
    this.name = "ArcheClientError";
    this.status = status;
    this.body = body;
  }
}

export interface CreateSessionResponse {
  ok: boolean;
  id: string;
  name?: string;
  streamPort?: number;
}

export interface ListSessionsResponse {
  ok: boolean;
  sessions: Array<{
    id: string;
    name?: string;
    createdAt?: string;
    created_at?: string;
    doc_size?: number;
  }>;
}

export interface ReadDocResponse {
  ok: boolean;
  session_id?: string;
  cfl: string;
  doc_hash?: string;
}

export interface ValidateDocResponse {
  ok: boolean;
  session_id?: string;
  current_doc_hash?: string;
  validated_doc_hash?: string;
  assertions?: unknown[];
  errors?: string[];
  error?: string;
  repaired?: boolean;
  repaired_cfl?: string;
}

export interface ApplyDocResponse {
  ok: boolean;
  session_id?: string;
  mode?: string;
  applied_doc_hash?: string;
  applied_revision_id?: string;
  mutation_confirmation?: string;
  result?: {
    commit_id?: string;
    fields?: unknown[];
    changes?: unknown[];
    [key: string]: unknown;
  };
  error?: string;
  [key: string]: unknown;
}

export interface SnapshotResponse {
  ok: boolean;
  session_id?: string;
  timestamp?: string;
  cells?: Array<{
    id: string;
    model_id?: string | null;
    field_name?: string | null;
    value?: unknown;
  }>;
  commits?: unknown[];
}

export class ArcheClient {
  constructor(private readonly config: ArcheConfig) {}

  async listSessions(): Promise<ListSessionsResponse> {
    return this.request<ListSessionsResponse>("GET", "/sessions");
  }

  async createSession(input: { id?: string }): Promise<CreateSessionResponse> {
    return this.request<CreateSessionResponse>("POST", "/sessions", input);
  }

  async readDoc(sessionId: string): Promise<ReadDocResponse> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<ReadDocResponse>("GET", `/sessions/${encoded}/doc`);
  }

  async validateDoc(sessionId: string, content: string): Promise<ValidateDocResponse> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<ValidateDocResponse>("POST", `/sessions/${encoded}/doc/validate`, {
      candidate: content,
      cfl: content,
    });
  }

  async commitDoc(
    sessionId: string,
    input: {
      content: string;
      validatedDocHash: string;
      message?: string;
    },
  ): Promise<ApplyDocResponse> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<ApplyDocResponse>("POST", `/sessions/${encoded}/doc/apply`, {
      validated_doc_hash: input.validatedDocHash,
      candidate: input.content,
      cfl: input.content,
      mode: "merge",
      allow_destructive: true,
      confirm_destructive: true,
      author: input.message?.trim() ? `arche-mcp:${input.message.trim()}` : "arche-mcp",
    });
  }

  async getSnapshot(sessionId: string): Promise<SnapshotResponse> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<SnapshotResponse>("GET", `/sessions/${encoded}/snapshot`);
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${this.config.url}${path}`;
    const headers = new Headers({
      "content-type": "application/json",
    });

    if (this.config.apiKey) {
      headers.set("authorization", `Bearer ${this.config.apiKey}`);
    }

    let response: Response;

    try {
      response = await fetch(url, {
        method,
        headers,
        body: body == null ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ArcheClientError(`Request failed: ${method} ${url} (${message})`);
    }

    let parsedBody: unknown = null;
    const raw = await response.text();
    if (raw) {
      try {
        parsedBody = JSON.parse(raw);
      } catch {
        parsedBody = raw;
      }
    }

    if (!response.ok) {
      const message = this.extractErrorMessage(parsedBody) ?? `${response.status} ${response.statusText}`;
      throw new ArcheClientError(`Backend error: ${message}`, response.status, parsedBody);
    }

    return parsedBody as T;
  }

  private extractErrorMessage(body: unknown): string | null {
    if (!body || typeof body !== "object") return null;
    const asRecord = body as Record<string, unknown>;
    if (typeof asRecord.error === "string") return asRecord.error;
    if (Array.isArray(asRecord.errors)) {
      return asRecord.errors.filter((value): value is string => typeof value === "string").join("; ");
    }
    return null;
  }
}
