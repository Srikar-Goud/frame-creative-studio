import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { imageInput, model, formats } from "../../art-model";
import { supabaseUrl, publishableKey } from "../../supabase";
export const maxDuration = 60;
const requests = new Map<string, number[]>();
const reply = (message: string, status: number) =>
  Response.json(
    { message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
async function permitted() {
  if (
    process.env.FRAME_ENABLE_PAID_IMAGES !== "true" ||
    !process.env.GEMINI_API_KEY ||
    !supabaseUrl ||
    !publishableKey
  )
    return;
  const jar = await cookies();
  const client = createServerClient(supabaseUrl, publishableKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) =>
        items.forEach(({ name, value, options }) =>
          jar.set(name, value, options),
        ),
    },
  });
  const result = await client.auth.getUser();
  const id = result.data.user?.id;
  if (
    id &&
    process.env.FRAME_IMAGE_USER_IDS?.split(",")
      .map((v) => v.trim())
      .includes(id)
  )
    return id;
}
export async function GET() {
  const enabled = !!(await permitted().catch(() => null));
  return Response.json(
    { enabled, model },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(request: Request) {
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply("Invalid request.", 400);
  const reader = request.body?.getReader();
  if (!reader) return reply("Missing prompt.", 400);
  const decoder = new TextDecoder();
  let raw = "",
    size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 16384) {
        void reader.cancel();
        return reply("Prompt too large.", 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } catch {
    return reply("Invalid request.", 400);
  }
  const parsed = imageInput.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(raw))
      .catch(() => null),
  );
  if (!parsed.success)
    return reply("Check the prompt and paid generation confirmation.", 400);
  const owner = await permitted().catch(() => null);
  if (!owner)
    return reply("Image generation is disabled for this account.", 403);
  const now = Date.now(),
    recent = (requests.get(owner) || []).filter((t) => now - t < 60000);
  if (recent.length >= 3)
    return reply("Image limit reached. Try again in a minute.", 429);
  requests.set(owner, [...recent, now]);
  const { prompt, style, format } = parsed.data;
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        model +
        ":generateContent",
      {
        method: "POST",
        headers: {
          "x-goog-api-key": process.env.GEMINI_API_KEY!,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(50000),
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text:
                    "Create one " +
                    style +
                    " background. No text, lettering, logos or watermarks. Leave space for editable typography. Visual brief:\n" +
                    prompt,
                },
              ],
            },
          ],
          generationConfig: {
            candidateCount: 1,
            responseModalities: ["IMAGE"],
            imageConfig: { aspectRatio: formats[format][2], imageSize: "1K" },
          },
        }),
      },
    );
    if (response.status === 429)
      return reply("Provider quota reached. Retry later.", 429);
    if (!response.ok)
      return reply(
        "Google could not generate this image. Check model access and billing.",
        502,
      );
    const data = await response.json();
    const image = data.candidates?.[0]?.content?.parts?.find(
      (part: { inlineData?: unknown }) => part.inlineData,
    )?.inlineData;
    if (
      !image?.data ||
      !["image/png", "image/jpeg", "image/webp"].includes(image.mimeType)
    )
      return reply("No image returned. Try another prompt.", 422);
    return new Response(Buffer.from(image.data, "base64"), {
      headers: { "Content-Type": image.mimeType, "Cache-Control": "no-store" },
    });
  } catch {
    return reply("Image service timed out or is unavailable.", 503);
  }
}
