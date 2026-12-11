import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { CATALOG_PATH, readCatalogChanges } from "./lib/live-catalog";
import { handleDoorRequest } from "./lib/door-request-server";
import { handleOrderRequest } from "./lib/order-request-server";
import {
  publicSupabaseConfig,
  SUPABASE_CONFIG_PATH,
  type PublicSupabaseConfig,
} from "./lib/supabase-config";

type ServerEntry = {
  fetch: (
    request: Request,
    opts: { context: { gapyCatalogSupabase: PublicSupabaseConfig | null } },
  ) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(
  response: Response,
): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(
    consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`),
  );
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as {
      unhandled?: unknown;
      message?: unknown;
    };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown) {
    try {
      type Settings = {
        SUPABASE_URL?: string;
        SUPABASE_PUBLISHABLE_KEY?: string;
        GAPY_REQUEST_INGRESS_KEY?: string;
      } & Parameters<typeof handleOrderRequest>[1];
      const bindings = (
        request as Request & { runtime?: { cloudflare?: { env?: Settings } } }
      ).runtime?.cloudflare?.env;
      // Nitro can supply a request context as the second argument on Vercel.
      const runtime: Settings = {
        ...(typeof process === "undefined" ? {} : process.env),
        ...(env as Settings | undefined),
        ...bindings,
      };
      const path = new URL(request.url).pathname;
      const supabase = publicSupabaseConfig(
        runtime.SUPABASE_URL,
        runtime.SUPABASE_PUBLISHABLE_KEY,
      );
      if (path === SUPABASE_CONFIG_PATH || path === CATALOG_PATH) {
        const headers = { "Cache-Control": "no-store" };
        if (request.method !== "GET")
          return new Response(null, {
            status: 405,
            headers: { ...headers, Allow: "GET" },
          });
        if (path === SUPABASE_CONFIG_PATH)
          return Response.json(supabase, { headers });
        try {
          return Response.json(
            supabase ? await readCatalogChanges(supabase) : [],
            { headers },
          );
        } catch {
          return Response.json(
            { error: "catalog_unavailable" },
            { status: 503, headers },
          );
        }
      }

      const doorResponse = await handleDoorRequest(
        request,
        supabase,
        runtime.GAPY_REQUEST_INGRESS_KEY,
      );
      if (doorResponse) return doorResponse;

      const orderResponse = await handleOrderRequest(
        request,
        runtime,
        fetch,
        supabase,
      );
      if (orderResponse) return orderResponse;

      const handler = await getServerEntry();
      const response = await handler.fetch(request, {
        context: { gapyCatalogSupabase: supabase },
      });
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
