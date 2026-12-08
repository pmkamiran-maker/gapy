import { api } from "./commerce/api.server";
import { renderErrorPage } from "./lib/error-page";
export default {
  async fetch(request: Request) {
    const url = new URL(request.url),
      path = url.pathname;
    if (
      path.startsWith("/api/store/") ||
      path.startsWith("/media/") ||
      path === "/sitemap.xml"
    )
      return api(request);
    if (path === "/robots.txt")
      return new Response(
        "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: " +
          (process.env["PUBLIC_URL"] ?? url.origin) +
          "/sitemap.xml\n",
        { headers: { "Content-Type": "text/plain" } },
      );
    const aliases: Record<string, string> = {
      "/": "/tk",
      "/doors": "/tk/catalog",
      "/login": "/admin",
      "/register": "/admin",
      "/admin/requests": "/admin?section=legacy",
    };
    if (
      path === "/doors" &&
      ["wood", "steel"].includes(url.searchParams.get("category") ?? "")
    )
      url.searchParams.set(
        "category",
        url.searchParams.get("category") === "wood" ? "interior" : "entrance",
      );
    if (Object.hasOwn(aliases, path))
      return new Response(null, {
        status: 302,
        headers: {
          Location:
            aliases[path]! +
            (url.search && !aliases[path]!.includes("?") ? url.search : ""),
        },
      });
    if (path.startsWith("/api/"))
      return Response.json({ error: "missing" }, { status: 404 });
    try {
      const { default: handler } =
        await import("@tanstack/react-start/server-entry");
      return await handler.fetch(request);
    } catch {
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
  },
};
