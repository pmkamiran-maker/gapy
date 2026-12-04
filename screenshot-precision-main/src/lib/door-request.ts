import { z } from "zod";

import { contactPhoneSchema } from "@/lib/order-request";

export const DOOR_REQUEST_PATH = "/api/door-requests";
export const DOOR_REQUESTS_TABLE = "gapy_door_requests";

export const doorRequestSchema = z.strictObject({
  id: z.uuid(),
  positionId: z.string().regex(/^(?:excel-[1-9]\d*|item-[a-f0-9-]{36})$/),
  phone: contactPhoneSchema,
  locale: z.enum(["ru", "tk", "en"]),
});

const savedRequestItem = z.object({
  name: z.string(),
  detail: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
  namedSize: z.string().optional(),
  opening: z.string().optional(),
  price: z.number(),
  currency: z.literal("USD"),
});

export const inboxRowsSchema = z.array(
  z.object({
    id: z.uuid(),
    position_id: z.string(),
    phone: z.string().regex(/^\+?[0-9]{7,15}$/),
    item: savedRequestItem,
    status: z.enum(["new", "contacted"]),
    created_at: z.string(),
  }),
);

export type InboxRow = z.infer<typeof inboxRowsSchema>[number];
