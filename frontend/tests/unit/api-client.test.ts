import { afterEach, describe, expect, it, vi } from "vitest";
import { apiOrigin, browserApi, readCsrfCookie, serverApi } from "@/lib/api/client";

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = "ylm_stg_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});

describe("api client", () => {
  it("derives the origin from API_INTERNAL_URL", () => {
    expect(apiOrigin("http://127.0.0.1:4000/v1")).toBe("http://127.0.0.1:4000");
    expect(apiOrigin("https://staging-api.yolmohotel.com/v1/")).toBe("https://staging-api.yolmohotel.com");
  });

  it("finds the CSRF cookie whatever the environment prefix", () => {
    expect(readCsrfCookie("a=1; ylm_prod_csrf=tok%3D1; b=2")).toBe("tok=1");
    expect(readCsrfCookie("a=1")).toBeUndefined();
  });

  it("server client calls typed paths on the internal origin", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ data: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const api = serverApi("http://127.0.0.1:4000/v1");
    const { data } = await api.GET("/v1/rooms", { params: { query: { locale: "ne" } } });
    expect(data?.data).toEqual([]);
    const req = fetchMock.mock.calls[0]?.[0] as Request;
    expect(req.url).toBe("http://127.0.0.1:4000/v1/rooms?locale=ne");
  });

  it("browser client sends the CSRF header on mutations only", async () => {
    document.cookie = "ylm_stg_csrf=abc123";
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal("fetch", fetchMock);
    const api = browserApi();
    await api.POST("/v1/auth/logout");
    await api.GET("/v1/faqs", { params: { query: { locale: "en" } } }).catch(() => undefined);
    const [post, get] = fetchMock.mock.calls.map((c) => c[0] as Request);
    expect(post?.headers.get("x-csrf-token")).toBe("abc123");
    expect(get?.headers.get("x-csrf-token")).toBeNull();
  });
});
