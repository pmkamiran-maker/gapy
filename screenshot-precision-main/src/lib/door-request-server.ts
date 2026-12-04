import {
  DOOR_REQUESTS_TABLE,
  DOOR_REQUEST_PATH,
  doorRequestSchema,
} from "@/lib/door-request";
import { applyCatalogChanges, readCatalogChanges } from "@/lib/live-catalog";
import { readJsonBody } from "@/lib/request-json";
import type { PublicSupabaseConfig } from "@/lib/supabase-config";

export async function handleDoorRequest(
  request: Request,
  config: PublicSupabaseConfig | null,
  ingressKey: string | undefined,
) {
  const url = new URL(request.url);
  if (url.pathname !== DOOR_REQUEST_PATH) return undefined;

  const headers = { "Cache-Control": "no-store" };
  if (request.method !== "POST") {
    return new Response(null, {
      status: 405,
      headers: { ...headers, Allow: "POST" },
    });
  }

  const reply = (status: number, body: Record<string, string>) =>
    Response.json(body, { status, headers });
  if (request.headers.get("Origin") !== url.origin)
    return reply(403, { error: "origin" });
  if (
    request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  ) {
    return reply(415, { error: "content_type" });
  }
  if (!config || !ingressKey) return reply(503, { error: "unavailable" });

  const result = doorRequestSchema.safeParse(await readJsonBody(request, 2048));
  if (!result.success) return reply(400, { error: "invalid" });
  const { id, positionId, phone, locale } = result.data;

  try {
    const changes = await readCatalogChanges(config);
    const item = applyCatalogChanges(changes).positions.find(
      ({ id }) => id === positionId,
    );
    if (!item) return reply(404, { error: "position_missing" });
    const { name, detail, width, height, namedSize, opening, price } = item;
    const response = await fetch(
      `${config.url}/rest/v1/${DOOR_REQUESTS_TABLE}`,
      {
        method: "POST",
        headers: {
          apikey: config.key,
          "x-gapy-ingress": ingressKey,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          id,
          position_id: positionId,
          phone: phone.replace(/[ ()-]/g, ""),
          locale,
          item: {
            name,
            detail,
            width,
            height,
            namedSize,
            opening,
            price,
            currency: "USD",
          },
        }),
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (response.ok) return reply(201, { id });
    if (response.status === 409 && (await response.json())?.code === "23505")
      return reply(200, { id });
  } catch {
    // Keep contact details and the ingress key out of logs.
  }

  return reply(503, { error: "unavailable" });
}
