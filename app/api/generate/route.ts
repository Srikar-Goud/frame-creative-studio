import { requestSchema } from "../../data";
import { createRouter, configured, models } from "./router";
export const maxDuration = 60;
const generate = createRouter();
const windows = new Map<string, { count: number; end: number }>();
const error = (message: string, status: number) =>
  Response.json({ error: message }, { status });
export function GET() {
  return Response.json({ enabled: configured(process.env), models });
}
export async function POST(req: Request) {
  if (!/^application\/json(?:;|$)/i.test(req.headers.get("content-type") || ""))
    return error("Send JSON.", 415);
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return error("Cross-site request blocked.", 403);
  const reader = req.body?.getReader();
  if (!reader) return error("Missing brief.", 400);
  let body = "",
    size = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 65536) {
        void reader.cancel();
        return error("Reduce the size of your release kit.", 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return error("Unable to read the brief.", 400);
  }
  let data;
  try {
    data = requestSchema.parse(JSON.parse(body));
  } catch {
    return error("Check your project name, audience and concept.", 400);
  }
  const now = Date.now();
  for (const [k, v] of windows) if (v.end <= now) windows.delete(k);
  const id = process.env.VERCEL
    ? req.headers.get("x-forwarded-for") || "local"
    : "local";
  const window = windows.get(id) || { count: 0, end: now + 60000 };
  windows.set(id, window);
  const limit = Math.max(
    1,
    Number(process.env.FRAME_REQUESTS_PER_MINUTE) || 10,
  );
  if (++window.count > limit) {
    const retryAfter = Math.ceil((window.end - now) / 1000);
    return Response.json(
      { error: "Studio request limit reached.", retryAfter },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }
  const result = await generate(data);
  return Response.json(
    result,
    result.retryAfter
      ? { status: 429, headers: { "Retry-After": String(result.retryAfter) } }
      : { status: 200 },
  );
}
