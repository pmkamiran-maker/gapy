import { createFileRoute, notFound } from "@tanstack/react-router";
import { loadStore } from "@/commerce/store-loader";
import { Store } from "@/commerce/Store";
export const Route = createFileRoute("/$")({
  loader: async ({ params }) => {
    const [lang, screen = "", id = "", ...extra] = (params._splat ?? "").split(
      "/",
    );
    if (
      !["tk", "ru"].includes(lang ?? "") ||
      extra.length ||
      ![
        "",
        "catalog",
        "door",
        "cart",
        "measure",
        "compare",
        "favorites",
        "page",
      ].includes(screen) ||
      Boolean(id) !== ["door", "page"].includes(screen)
    )
      throw notFound();
    const result = await loadStore(),
      d = result.data;
    if (
      (screen === "door" && !d.products.some((p) => p.id === id)) ||
      (screen === "page" && !d.pages.some((p) => p.id === id))
    )
      throw notFound();
    return { ...result, lang: lang as "ru" | "tk", screen, id };
  },
  head: ({ loaderData: r }) => {
    if (!r) return {};
    const { data: d, screen, id, lang: l, base } = r;
    const p = d.products.find((v) => v.id === id);
    const page = d.pages.find((v) => v.id === id);
    const labels: Record<string, string[]> = {
      catalog: ["Каталог дверей", "Gapy katalogy"],
      cart: ["Корзина", "Sebet"],
      measure: ["Заказать замер", "Ölçeg sargamak"],
      favorites: ["Избранное", "Halanlarym"],
      compare: ["Сравнение", "Deňeşdirme"],
    };
    const title =
        (p?.name[l] ||
          page?.name[l] ||
          labels[screen]?.[l === "ru" ? 0 : 1] ||
          d.settings.headline[l]) + " · BERK GAPY",
      description = p?.description[l] || d.settings.intro[l];
    const suffix = [screen, id].filter(Boolean).join("/");
    const path = (lg: string) => base + "/" + lg + (suffix ? "/" + suffix : "");
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        {
          property: "og:image",
          content: base + (p?.gallery[0]?.src ?? d.settings.hero),
        },
        ...(["cart", "favorites", "compare"].includes(screen)
          ? [{ name: "robots", content: "noindex" }]
          : []),
      ],
      links: [
        { rel: "canonical", href: path(l) },
        ...["tk", "ru", "x-default"].map((h) => ({
          rel: "alternate",
          hrefLang: h,
          href: path(h === "x-default" ? "tk" : h),
        })),
      ],
    };
  },
  component: () => <Store {...Route.useLoaderData()} />,
});
