import test from "node:test";
import assert from "node:assert/strict";
import { createRouter, models } from "../app/api/generate/router";
import { examples, sample, requestSchema, kitSchema } from "../app/data";
import { POST } from "../app/api/generate/route";
const env = { NODE_ENV: "test", GEMINI_API_KEY: "test-private-key" } as const;
const input = { brief: examples[0] };
const json = JSON.stringify(sample(input.brief));
const failure = (status: number, message: string) =>
  Object.assign(new Error(message), { status });
function setup(...results: (string | Error)[]) {
  const calls: string[] = [];
  const generate = createRouter(async (key, model) => {
    assert.equal(key, env.GEMINI_API_KEY);
    calls.push(model);
    const value = results.shift();
    if (value instanceof Error) throw value;
    return value;
  }, env);
  return { calls, generate };
}
test("both examples satisfy the response schema", () =>
  examples.forEach((b) => kitSchema.parse(sample(b))));
test("primary and timing", async () => {
  const { calls, generate } = setup(json);
  const r = await generate(input);
  assert.equal(r.model, models[0]);
  assert.ok(r.durationMs >= 0);
  assert.deepEqual(calls, [models[0]]);
});
for (const e of [
  failure(503, "busy"),
  failure(408, "timeout"),
  new Error("fetch failed"),
  failure(
    429,
    JSON.stringify({
      error: {
        details: [{ violations: [{ quotaDimensions: { model: models[0] } }] }],
      },
    }),
  ),
]) {
  test("one fallback for " + e.message, async () => {
    const { calls, generate } = setup(e, json);
    assert.equal((await generate(input)).model, models[1]);
    assert.deepEqual(calls, models);
  });
}
test("project quota uses RetryInfo and pauses both models", async () => {
  const { calls, generate } = setup(
    failure(
      429,
      JSON.stringify({ error: { details: [{ retryDelay: "13.5s" }] } }),
    ),
  );
  assert.equal((await generate(input)).retryAfter, 14);
  assert.equal((await generate(input)).mode, "demo");
  assert.equal(calls.length, 1);
});
test("both fail without a third model", async () => {
  const { calls, generate } = setup(failure(502, ""), failure(429, "limit"));
  assert.equal((await generate(input)).retryAfter, 60);
  assert.deepEqual(calls, models);
});
for (const err of [
  failure(403, env.GEMINI_API_KEY),
  failure(404, "model missing"),
  "{",
  "{}",
  json.replace("The Last Light", env.GEMINI_API_KEY),
]) {
  test("sanitized demo without fallback", async () => {
    const { calls, generate } = setup(err);
    const result = await generate(input);
    assert.equal(result.mode, "demo");
    assert.equal(result.model, null);
    assert.ok(!JSON.stringify(result).includes(env.GEMINI_API_KEY));
    assert.equal(calls.length, 1);
  });
}
test("client and server cannot substitute other models", async () => {
  assert.equal(
    requestSchema.safeParse({ ...input, model: "paid" }).success,
    false,
  );
  const generate = createRouter(async () => json, {
    ...env,
    GEMINI_FALLBACK_MODEL: "paid",
  });
  assert.equal((await generate(input)).mode, "demo");
});
test("invalid and oversized requests", async () => {
  for (const [body, status] of [
    ["{}", 400],
    ["x".repeat(65537), 413],
  ] as const) {
    const r = await POST(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
    );
    assert.equal(r.status, status);
  }
});
test("SDK sends the key in a header and requests structured JSON", async (t) => {
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  const requests: Request[] = [];
  globalThis.fetch = async (url, init) => {
    const request = new Request(url, init);
    requests.push(request);
    if (requests.length === 1)
      return Response.json(
        { error: { code: 503, message: "Unavailable" } },
        { status: 503 },
      );
    return Response.json({
      candidates: [
        { content: { parts: [{ text: json }] }, finishReason: "STOP" },
      ],
    });
  };
  const r = await createRouter(undefined, env)(input);
  assert.equal(requests.length, 2);
  assert.equal(r.model, models[1]);
  for (const [i, req] of requests.entries()) {
    assert.ok(req.url.includes(models[i]));
    assert.ok(!req.url.includes(env.GEMINI_API_KEY));
    assert.equal(req.headers.get("x-goog-api-key"), env.GEMINI_API_KEY);
    const body = await req.json();
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.ok(body.generationConfig.responseJsonSchema.properties.titles);
  }
});
import { localRevision } from "../app/data";
test("offline title refinement keeps user edits", () => {
  const original = { ...sample(input.brief), short: "An edited description" };
  const changed = localRevision(original, sample(input.brief, "concise"));
  assert.notEqual(changed.titles[0], original.titles[0]);
  assert.equal(changed.short, original.short);
  assert.deepEqual(changed.titles.slice(1), original.titles.slice(1));
});
