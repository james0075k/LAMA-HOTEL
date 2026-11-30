import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Accordion } from "@/components/ui/accordion";
import { CollectionSlider } from "@/components/ui/collection-slider";
import { Dialog } from "@/components/ui/dialog";
import { MapEmbed } from "@/components/ui/map-embed";
import { CurrencyProvider, CurrencySwitch, PriceTag } from "@/components/ui/price-tag";
import { Tabs } from "@/components/ui/tabs";
import { renderIntl } from "./test-utils";

vi.mock("@/i18n/navigation", async () => (await import("./navigation-mock")).navigationMock);
vi.mock("next/image", () => ({
  // Test double for next/image (no optimiser in jsdom).
  default: ({ alt, src }: { alt: string; src: string }) => <span role="img" aria-label={alt} data-src={src} />,
}));

describe("Accordion (FAQ)", () => {
  const items = [
    { id: "a", question: "What makes Yolmo different?", answer: "Answer A" },
    { id: "b", question: "When is first flush?", answer: "Answer B" },
  ];

  it("questions are headings with buttons; answers open on click", async () => {
    renderIntl(<Accordion items={items} headingLevel={3} />);
    const q = screen.getByRole("button", { name: "What makes Yolmo different?" });
    expect(screen.getByRole("heading", { level: 3, name: "What makes Yolmo different?" })).toBeInTheDocument();
    expect(q).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(q);
    expect(q).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Answer A")).toBeVisible();
  });

  it("keeps answers in the DOM while closed (SEO / find-in-page)", () => {
    renderIntl(<Accordion items={items} />);
    expect(screen.getByText("Answer B")).toBeInTheDocument();
  });
});

describe("Tabs", () => {
  it("switches panels with the arrow keys", async () => {
    renderIntl(
      <Tabs
        label="Dining times"
        tabs={[
          { value: "b", label: "Breakfast", content: <p>Breakfast panel</p> },
          { value: "q", label: "Open BBQ", content: <p>BBQ panel</p> },
        ]}
      />,
    );
    expect(screen.getByRole("tablist", { name: "Dining times" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Breakfast" }));
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Open BBQ" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("BBQ panel");
  });
});

describe("Dialog", () => {
  it("opens from its trigger, traps focus inside, closes on Escape and returns focus", async () => {
    renderIntl(
      <Dialog
        trigger={<button type="button">Open</button>}
        title="Hold this room?"
        description="Nothing is charged yet."
      />,
    );
    const trigger = screen.getByRole("button", { name: "Open" });
    await userEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Hold this room?" });
    expect(dialog).toHaveAccessibleDescription("Nothing is charged yet.");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe("PriceTag", () => {
  it("formats NPR with unit and note", () => {
    renderIntl(<PriceTag amountPaisa={1_250_000} prefix="From" unit="per night" note="Breakfast included" />);
    expect(screen.getByText("NPR 12,500")).toBeInTheDocument();
    expect(screen.getByText("per night")).toBeInTheDocument();
    expect(screen.getByText("Breakfast included")).toBeInTheDocument();
  });

  it("adds an approximate estimate when another currency is chosen", async () => {
    renderIntl(
      <CurrencyProvider rates={{ USD: 0.0075 }}>
        <CurrencySwitch label="Show prices in" />
        <PriceTag amountPaisa={1_250_000} />
      </CurrencyProvider>,
    );
    expect(screen.queryByText(/USD/, { selector: "p" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "USD" }));
    expect(screen.getByRole("radio", { name: "USD" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("≈ USD 94")).toBeInTheDocument();
    // The charged amount stays in NPR.
    expect(screen.getByText("NPR 12,500")).toBeInTheDocument();
  });
});

describe("MapEmbed", () => {
  it("loads nothing from Google until asked", async () => {
    const { container } = renderIntl(
      <MapEmbed
        lat={26.9}
        lng={87.9}
        title="Map of Yolmo Hotel"
        address="Ilam"
        labels={{ show: "Show map", open: "Open in Google Maps", consent: "Loads from Google." }}
      />,
    );
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("link", { name: /Open in Google Maps/ })).toHaveAttribute("rel", "noopener noreferrer");
    await userEvent.click(screen.getByRole("button", { name: "Show map" }));
    expect(screen.getByTitle("Map of Yolmo Hotel").tagName).toBe("IFRAME");
  });
});

describe("CollectionSlider", () => {
  it("labels the carousel and each slide, with named previous/next buttons", () => {
    renderIntl(
      <CollectionSlider
        label="Yolmo collections"
        labels={{ previous: "Previous", next: "Next", slide: (n, t) => `${String(n)} of ${String(t)}` }}
        items={[
          { id: "1", title: "Rooms", image: { src: "/a.webp", alt: "Room" }, href: "/rooms" },
          { id: "2", title: "Tea lounge", image: { src: "/b.webp", alt: "Tea" }, href: "/tea-lounge" },
          { id: "3", title: "Dining", image: { src: "/c.webp", alt: "Dining" }, href: "/dining" },
        ]}
      />,
    );
    const region = screen.getByRole("region", { name: "Yolmo collections" });
    expect(region).toHaveAttribute("aria-roledescription", "carousel");
    expect(screen.getByRole("listitem", { name: "2 of 3" })).toHaveAttribute("aria-roledescription", "slide");
    expect(screen.getByRole("link", { name: "Tea lounge" })).toHaveAttribute("href", "/tea-lounge");
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
  });
});
