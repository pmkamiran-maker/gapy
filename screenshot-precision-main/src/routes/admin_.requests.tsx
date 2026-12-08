import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/admin_/requests")({
  beforeLoad: () => {
    throw redirect({ href: "/admin?section=legacy", reloadDocument: true });
  },
});
