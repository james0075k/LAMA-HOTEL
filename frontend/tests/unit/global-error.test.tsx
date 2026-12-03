import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import ne from "../../messages/ne.json";
import { GLOBAL_ERROR_COPY, GlobalErrorContent, localeFromPath } from "@/components/layout/global-error-content";

describe("global error screen", () => {
  it("keeps its built-in copy identical to the message files", () => {
    for (const [locale, messages] of [
      ["en", en],
      ["ne", ne],
    ] as const) {
      const copy = GLOBAL_ERROR_COPY[locale];
      expect(copy.title).toBe(messages.errors.title);
      expect(copy.body).toBe(messages.errors.body);
      expect(copy.retry).toBe(messages.errors.retry);
      expect(copy.whatsapp).toBe(messages.common.whatsapp);
    }
  });

  it("picks Nepali only for /ne paths", () => {
    expect(localeFromPath("/ne")).toBe("ne");
    expect(localeFromPath("/ne/rooms")).toBe("ne");
    expect(localeFromPath("/news")).toBe("en");
    expect(localeFromPath("/")).toBe("en");
    expect(localeFromPath("/admin/bookings")).toBe("en");
  });

  it("announces the error, retries on click and offers WhatsApp", () => {
    const onRetry = vi.fn();
    render(<GlobalErrorContent locale="en" digest="abc123" onRetry={onRetry} whatsappNumber="+977 980-0000000" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: en.errors.title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.errors.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/9779800000000");
    expect(screen.getByText("#abc123")).toBeInTheDocument();
  });

  it("shows no WhatsApp link while the number is still a placeholder", () => {
    render(<GlobalErrorContent locale="ne" onRetry={() => undefined} whatsappNumber="[[TODO]]" />);
    expect(screen.getByRole("heading", { level: 1, name: ne.errors.title })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
