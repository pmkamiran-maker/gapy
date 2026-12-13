import { Outlet, createFileRoute } from "@tanstack/react-router";

/** Catalog index and product detail pages share this route layout. */
export const Route = createFileRoute("/doors")({
  component: () => <Outlet />,
});
