import { createFileRoute } from "@tanstack/react-router";
import { Office } from "@/commerce/Office";
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "BERK GAPY · Управление магазином" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Office,
});
