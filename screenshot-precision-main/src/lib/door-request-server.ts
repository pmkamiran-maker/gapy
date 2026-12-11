import {
  DOOR_REQUESTS_TABLE,
  DOOR_REQUEST_PATH,
  doorRequestSchema,
} from "@/lib/door-request";
import {
  applyCatalogChanges,
  readCatalogChanges,
  positionPriceTmt,
} from "@/lib/live-catalog";
import { readJsonBody } from "@/lib/request-json";
import type { PublicSupabaseConfig } from "@/lib/supabase-config";

// Stable row IDs let PostgREST atomically insert every variant and recognize retries.
async function lineUuid(requestKey: string, positionId: string) {
  const bytes = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(requestKey + "/" + positionId),
    ),
  ).slice(0, 16);
  bytes[6] = (bytes[6]! & 15) | 128;
  bytes[8] = (bytes[8]! & 63) | 128;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export async function handleDoorRequest(
  request: Request,
  config: PublicSupabaseConfig | null,
  ingressKey: string | undefined,
) {
  const url = new URL(request.url);
  if (url.pathname !== DOOR_REQUEST_PATH) return undefined;

  const headers = { "Cache-Control": "no-store" };
  if (request.method === "GET")
    return Response.json(
      { available: Boolean(config && ingressKey) },
      { headers },
    );
  if (request.method !== "POST") {
    return new Response(null, {
      status: 405,
      headers: { ...headers, Allow: "GET, POST" },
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

  const result = doorRequestSchema.safeParse(
    await readJsonBody(request, 24 * 1024),
  );
  if (!result.success) return reply(400, { error: "invalid" });
  const { id, phone, locale } = result.data;

  try {
    const changes = await readCatalogChanges(config);
    const positions = new Map(
      applyCatalogChanges(changes).positions.map((item) => [item.id, item]),
    );
    const batch = "items" in result.data;
    const lines =
      "items" in result.data
        ? result.data.items
        : [{ positionId: result.data.positionId, qty: 1 }];
    const requestKey = JSON.stringify([
      id,
      locale,
      phone.replace(/[ ()-]/g, ""),
      lines,
    ]);
    const rows = [];
    for (const { positionId, qty } of lines) {
      const position = positions.get(positionId);
      if (!position || (batch && position.availability === "out"))
        return reply(404, { error: "position_missing" });
      const { name, detail, width, height, namedSize, opening, price } =
        position;
      rows.push({
        id: batch ? await lineUuid(requestKey, positionId) : id,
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
          unitPriceTmt: positionPriceTmt(price),
          qty,
          requestId: id,
        },
      });
    }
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
        body: JSON.stringify(batch ? rows : rows[0]),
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
