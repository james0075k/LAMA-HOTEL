/** Normalises an API call from a public form into: ok · field errors (400) · a message for the whole form. */
export type SubmitResult =
  { kind: "ok" } | { kind: "fields"; fields: Record<string, string> } | { kind: "rateLimited" } | { kind: "failed" };

interface ApiErrorBody {
  error?: { code?: string; details?: { path?: string; message?: string }[] };
}

export async function submitForm(call: () => Promise<{ response: Response; error?: unknown }>): Promise<SubmitResult> {
  try {
    const { response, error } = await call();
    if (response.ok) return { kind: "ok" };
    if (response.status === 429) return { kind: "rateLimited" };
    const details = (error as ApiErrorBody | undefined)?.error?.details;
    if (response.status === 400 && details?.length) {
      const fields: Record<string, string> = {};
      for (const d of details) if (d.path && d.message && !(d.path in fields)) fields[d.path] = d.message;
      return { kind: "fields", fields };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
