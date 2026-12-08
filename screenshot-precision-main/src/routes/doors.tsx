import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/doors")({
  beforeLoad: () => {
    throw redirect({ href: "/tk/catalog", reloadDocument: true });
  },
});
