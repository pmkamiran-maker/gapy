import { webcrypto } from "node:crypto";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DoorCatalog } from "@/components/shop/door-catalog";
import { DOOR_REQUEST_PATH } from "@/lib/door-request";
import { handleDoorRequest } from "@/lib/door-request-server";
import { ShopProvider } from "@/lib/shop-store";

const origin = "https://gapy.example";
const config = { url: "https://test.supabase.co", key: "sb_publishable_test" };
const submission = {
  id: "8eab7509-7c20-4d76-90bb-df604990ec68",
  positionId: "excel-175",
  phone: "+993 (00) 000-000",
  locale: "ru",
};

function post(data: unknown, caller = origin) {
  return new Request(origin + DOOR_REQUEST_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: caller },
    body: JSON.stringify(data),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("Requests for catalog positions", () => {
  it("stores the canonical position and normalized phone; retries return the same receipt", async () => {
    const saved = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ code: "23505" }, { status: 409 }));
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string | URL, options: RequestInit) =>
        String(url).includes("gapy_catalog_changes")
          ? Promise.resolve(
              Response.json([
                { id: "excel-175", hidden: false, patch: { price: 199 } },
              ]),
            )
          : saved(options),
      ),
    );

    const response = await handleDoorRequest(
      post(submission),
      config,
      "test-ingress",
    );
    expect(response?.status).toBe(201);
    expect(await response?.json()).toEqual({ id: submission.id });
    const write = saved.mock.calls[0]?.[0];
    expect(new Headers(write?.headers).get("x-gapy-ingress")).toBe(
      "test-ingress",
    );
    expect(JSON.parse(write?.body)).toMatchObject({
      position_id: "excel-175",
      phone: "+99300000000",
      item: {
        name: "Y10",
        width: 860,
        height: 2050,
        opening: "Правые",
        price: 199,
        currency: "USD",
      },
    });
    const retry = await handleDoorRequest(
      post(submission),
      config,
      "test-ingress",
    );
    expect(retry?.status).toBe(200);
    expect(await retry?.json()).toEqual({ id: submission.id });
  });

  it("blocks cross-site submissions, client prices, and removed items", async () => {
    const network = vi
      .fn()
      .mockResolvedValue(
        Response.json([{ id: "excel-175", hidden: true, patch: {} }]),
      );
    vi.stubGlobal("fetch", network);
    expect(
      (
        await handleDoorRequest(
          post(submission, "https://other.example"),
          config,
          "test",
        )
      )?.status,
    ).toBe(403);
    expect(
      (
        await handleDoorRequest(
          post({ ...submission, price: 0 }),
          config,
          "test",
        )
      )?.status,
    ).toBe(400);
    expect(
      (await handleDoorRequest(post(submission), config, "test"))?.status,
    ).toBe(404);
    expect(network).toHaveBeenCalledTimes(1);
  });

  it("saves a cart atomically with canonical TMT prices and stable unique row IDs", async () => {
    vi.stubGlobal("crypto", webcrypto);
    const writes: RequestInit[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, init) => {
        if (String(url).includes("gapy_catalog_changes"))
          return Response.json([]);
        writes.push(init);
        return new Response(null, { status: 201 });
      }),
    );
    const { positionId: _, ...contact } = submission;
    const items = [
      { positionId: "excel-11", qty: 2 },
      { positionId: "excel-13", qty: 1 },
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(
        (await handleDoorRequest(post({ ...contact, items }), config, "test"))
          ?.status,
      ).toBe(201);
    }
    const rows = JSON.parse(String(writes[0]?.body));
    expect(rows).toHaveLength(2);
    expect(rows[0].id).not.toEqual(rows[1].id);
    expect(rows[0].item).toMatchObject({
      qty: 2,
      namedSize: "2040×860×100",
      unitPriceTmt: 1546,
      requestId: contact.id,
    });
    expect(rows[1].item).toMatchObject({
      qty: 1,
      namedSize: "2040×860×120",
      requestId: contact.id,
    });
    expect(writes[1]?.body).toBe(writes[0]?.body);
    expect(
      (
        await handleDoorRequest(
          post({
            ...contact,
            items: [...items, { positionId: "excel-999999", qty: 1 }],
          }),
          config,
          "test",
        )
      )?.status,
    ).toBe(404);
    expect(writes).toHaveLength(2);
  });

  it("opens a request form for the chosen card and confirms only after receiving a receipt", async () => {
    const network = vi.fn(async (_url: string, init: RequestInit) => {
      if (!init.body) return Response.json({ available: true });
      const data = JSON.parse(String(init.body));
      return Response.json({ id: data.id }, { status: 201 });
    });
    vi.stubGlobal("fetch", network);
    render(
      <ShopProvider>
        <DoorCatalog onProduct={() => {}} />
      </ShopProvider>,
    );
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "Y10" },
    });
    const details = screen.getByRole("button", { name: /Строка Excel 175$/ });
    fireEvent.click(
      within(details.closest("article")!).getByRole("button", {
        name: "Оставить заявку",
      }),
    );
    const dialog = within(screen.getByRole("dialog", { name: "Y10" }));
    await vi.waitFor(() =>
      expect(dialog.getByLabelText("Телефон")).toBeEnabled(),
    );
    fireEvent.change(dialog.getByLabelText("Телефон"), {
      target: { value: submission.phone },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Отправить заявку" }));
    expect(await dialog.findByRole("status")).toHaveTextContent(
      "Заявка отправлена",
    );
    expect(network).toHaveBeenCalledWith(
      DOOR_REQUEST_PATH,
      expect.objectContaining({ method: "POST" }),
    );
    expect(
      JSON.parse(String(network.mock.calls.at(-1)?.[1].body)),
    ).toMatchObject({
      positionId: "excel-175",
      phone: submission.phone,
    });
  });
});
