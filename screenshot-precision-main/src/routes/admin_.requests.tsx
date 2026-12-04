import { createFileRoute } from "@tanstack/react-router";

import {
  AdminRequests,
  REQUESTS_TITLE,
} from "@/components/shop/admin-requests";

export const Route = createFileRoute("/admin_/requests")({
  head: () => ({
    meta: [{ title: REQUESTS_TITLE }, { name: "robots", content: "noindex" }],
  }),
  component: AdminRequests,
});
