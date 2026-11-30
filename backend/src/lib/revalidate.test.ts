import { afterEach, describe, expect, it, vi } from "vitest";
import { httpRevalidator } from "./revalidate";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("httpRevalidator", () => {
  it("POSTs secret + tags to /api/revalidate on every target", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    httpRevalidator(["http://127.0.0.1:3100/", "https://preview.example.com"], "s3cret").notify(["rooms"]);
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://127.0.0.1:3100/api/revalidate");
    expect(JSON.parse(init.body as string)).toEqual({ secret: "s3cret", tags: ["rooms"] });
  });

  it("does nothing without a secret, targets or tags", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    httpRevalidator(["http://x"], undefined).notify(["rooms"]);
    httpRevalidator([], "s").notify(["rooms"]);
    httpRevalidator(["http://x"], "s").notify([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never throws when a frontend is down or rejects", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("ECONNREFUSED"))
      .mockResolvedValueOnce(new Response("no", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(() => {
      httpRevalidator(["http://a", "http://b"], "s").notify(["faqs"]);
    }).not.toThrow();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
