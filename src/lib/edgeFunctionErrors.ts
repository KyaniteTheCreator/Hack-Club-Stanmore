import { errorMessage } from "./errorMessage";

export async function edgeFunctionErrorMessage(
  error: unknown,
  functionName: string,
): Promise<string> {
  const message = errorMessage(
    error,
    `Unable to call the ${functionName} Edge Function.`,
  );
  const context =
    error !== null && typeof error === "object" && "context" in error
      ? error.context
      : undefined;
  if (context instanceof Response) {
    const body = await context.clone().text();
    if (body) {
      try {
        const parsed: unknown = JSON.parse(body);
        if (parsed !== null && typeof parsed === "object") {
          if ("error" in parsed && typeof parsed.error === "string") {
            return parsed.error;
          }
          if ("message" in parsed && typeof parsed.message === "string") {
            return parsed.message;
          }
        }
      } catch {
        return body.slice(0, 500);
      }
    }
    if (context.status === 404) {
      return `The ${functionName} Edge Function was not found. Deploy it to this Supabase project before retrying.`;
    }
  }

  if (/failed to send a request to the edge function|failed to fetch/i.test(message)) {
    return `Could not reach the ${functionName} Edge Function. Verify it is deployed to this Supabase project and check the Supabase URL, network, and CORS settings.`;
  }
  return message;
}
