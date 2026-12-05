import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { LocationFields, SocialForm } from "@/components/admin/pages/settings-contact";

type Loc = Parameters<typeof LocationFields>[0]["value"];

function LocationHarness({ initial, address = "" }: { initial: Loc; address?: string }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <LocationFields
        value={v}
        name="Yolmo Hotel"
        address={address}
        onChange={(patch) => {
          setV({ ...v, ...patch });
        }}
      />
      <pre data-testid="state">{JSON.stringify(v)}</pre>
    </>
  );
}

const empty: Loc = { mapLat: null, mapLng: null, mapZoom: 15, mapPlaceUrl: "" };
const state = () => JSON.parse(screen.getByTestId("state").textContent) as Loc;

describe("admin → Settings → map pin", () => {
  it("reads the pin from a pasted Google Maps link and offers a preview", async () => {
    render(<LocationHarness initial={empty} />);
    expect(screen.getByRole("note")).toHaveTextContent("shows Ilam town");
    await userEvent.type(
      screen.getByLabelText("Paste from Google Maps"),
      "https://www.google.com/maps/place/Yolmo/@26.91,87.92,17z/data=!4m6!3d26.9107!4d87.9241",
    );
    await userEvent.click(screen.getByRole("button", { name: "Use this location" }));
    expect(state()).toMatchObject({ mapLat: 26.9107, mapLng: 87.9241 });
    expect(screen.getByRole("status")).toHaveTextContent("Pin set to 26.9107, 87.9241");

    expect(screen.getByRole("note")).toHaveTextContent("points at your pin");
    await userEvent.click(screen.getByRole("button", { name: "Preview the website map" }));
    expect(screen.getByTitle("Map preview")).toHaveAttribute(
      "src",
      "https://www.google.com/maps?q=26.9107%2C87.9241&z=15&output=embed",
    );
  });

  it("without a pin, previews the address; removing a pin falls back to it", async () => {
    render(<LocationHarness initial={{ ...empty, mapLat: 26.9, mapLng: 87.9 }} address="Barbote Road, Ilam" />);
    await userEvent.click(screen.getByRole("button", { name: "Remove pin" }));
    expect(state()).toMatchObject({ mapLat: null, mapLng: null });
    expect(screen.getByRole("note")).toHaveTextContent("looks up the address");
    await userEvent.click(screen.getByRole("button", { name: "Preview the website map" }));
    expect(screen.getByTitle("Map preview").getAttribute("src")).toContain(
      encodeURIComponent("Yolmo Hotel, Barbote Road, Ilam"),
    );
  });

  it("a short share link becomes the listing link and explains how to get the pin", async () => {
    render(<LocationHarness initial={empty} />);
    await userEvent.type(screen.getByLabelText("Paste from Google Maps"), "https://maps.app.goo.gl/AbCdEf123{Enter}");
    expect(state()).toMatchObject({ mapLat: null, mapPlaceUrl: "https://maps.app.goo.gl/AbCdEf123" });
    expect(screen.getByRole("status")).toHaveTextContent(/right-click the hotel/);
  });

  it("flags a listing link that is not Google Maps", () => {
    render(<LocationHarness initial={{ ...empty, mapPlaceUrl: "https://evil.example/map" }} />);
    expect(screen.getByText("Paste a https:// link from Google Maps")).toBeInTheDocument();
  });
});

describe("admin → Settings → social media", () => {
  const blank = { facebook: "", instagram: "", tiktok: "", youtube: "", tripadvisor: "", googleReviews: "" };

  it("saves valid links and blocks saving a link from the wrong site", async () => {
    const onSave = vi.fn();
    render(<SocialForm value={blank} busy={false} onSave={onSave} />);
    const save = screen.getByRole("button", { name: "Save social links" });

    await userEvent.type(screen.getByLabelText("Instagram"), "https://facebook.com/yolmo");
    expect(screen.getByText("Paste the full https:// link from Instagram")).toBeInTheDocument();
    expect(save).toBeDisabled();

    await userEvent.clear(screen.getByLabelText("Instagram"));
    await userEvent.type(screen.getByLabelText("Instagram"), "https://www.instagram.com/yolmohotel");
    expect(save).toBeEnabled();
    await userEvent.click(save);
    expect(onSave).toHaveBeenCalledWith({ ...blank, instagram: "https://www.instagram.com/yolmohotel" });
  });
});
