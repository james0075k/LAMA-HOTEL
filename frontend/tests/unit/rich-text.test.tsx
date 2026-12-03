import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RichText } from "@/components/sections/rich-text";

/*
 * Phase 8 injection sweep: journal bodies are staff-written Tiptap JSON shown on public pages. A hostile or careless
 * link must never become a script URL, and markup in text must stay text.
 */
const docWith = (text: string, href?: string) => ({
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [{ type: "text", text, ...(href === undefined ? {} : { marks: [{ type: "link", attrs: { href } }] }) }],
    },
  ],
});

describe("RichText — journal bodies", () => {
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    " javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "//evil.example/phish",
  ])("renders a %s link as plain text, not a link", (href) => {
    const { container } = render(<RichText doc={docWith("Read more", href)} />);
    expect(container.querySelector("a")).toBeNull();
    expect(container.textContent).toBe("Read more");
  });

  it.each([
    ["https://ilam.gov.np", "noopener noreferrer"],
    ["mailto:stay@yolmohotel.com", null],
    ["/rooms/garden-room", null],
  ])("keeps a safe %s link", (href, rel) => {
    const { container } = render(<RichText doc={docWith("Link", href)} />);
    expect(container.querySelector("a")?.getAttribute("href")).toBe(href);
    expect(container.querySelector("a")?.getAttribute("rel")).toBe(rel);
  });

  it("shows markup in text as text", () => {
    const { container } = render(<RichText doc={docWith(`<img src=x onerror=alert(1)><script>alert(1)</script>`)} />);
    expect(container.querySelector("img, script")).toBeNull();
    expect(container.textContent).toContain("<script>");
  });

  it("drops unknown node types (e.g. a raw html node)", () => {
    const doc = { type: "doc", content: [{ type: "html", content: [{ type: "text", text: "<b>x</b>" }] }] };
    const { container } = render(<RichText doc={doc} />);
    expect(container.textContent).toBe("");
  });
});
