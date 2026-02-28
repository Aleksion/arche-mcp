export interface ToolContent {
  type: "text";
  text: string;
}

export interface ToolResponse {
  content: ToolContent[];
  isError?: boolean;
}

export function toText(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

export function success(value: unknown): ToolResponse {
  return {
    content: [{ type: "text", text: toText(value) }],
  };
}

export function toolError(error: unknown): ToolResponse {
  const message = error instanceof Error ? error.message : String(error);
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

export type SessionStagingState = Map<
  string,
  {
    content: string;
    validatedDocHash?: string;
    lastChangeCount?: number;
  }
>;
