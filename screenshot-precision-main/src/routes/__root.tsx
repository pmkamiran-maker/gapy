import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";

import appCss from "../styles.css?url";

function usePageLanguage() {
  return useRouterState({
    select: (state) =>
      state.location.pathname.startsWith("/ru") ? "ru" : "tk",
  });
}
function NotFoundComponent() {
  const lang = usePageLanguage();
  return (
    <main className="min-h-screen grid place-content-center p-6 text-center">
      <h1 className="text-7xl">404</h1>
      <h2>{lang === "ru" ? "Страница не найдена" : "Sahypa tapylmady"}</h2>
      <a href={"/" + lang + "/catalog"}>
        {lang === "ru" ? "Перейти в каталог" : "Kataloga geçmek"} →
      </a>
    </main>
  );
}
function ErrorComponent({ reset }: ErrorComponentProps) {
  const lang = usePageLanguage(),
    router = useRouter();
  return (
    <main className="min-h-screen grid place-content-center p-6">
      <h1>
        {lang === "ru"
          ? "Не удалось загрузить страницу"
          : "Sahypany ýükläp bolmady"}
      </h1>
      <button
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        {lang === "ru" ? "Повторить" : "Gaýtala"}
      </button>
    </main>
  );
}
export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { property: "og:type", content: "website" },
      ],
      links: [
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossOrigin: "anonymous",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap",
        },
      ],
    }),
    shellComponent: RootShell,
    component: RootComponent,
    notFoundComponent: NotFoundComponent,
    errorComponent: ErrorComponent,
  },
);

function RootShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  return (
    <html lang={path.startsWith("/tk") ? "tk" : "ru"}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
