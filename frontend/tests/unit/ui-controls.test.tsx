import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Wifi } from "lucide-react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { GuestStepper } from "@/components/ui/guest-stepper";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { RatingStars } from "@/components/ui/rating-stars";

describe("Button", () => {
  it("is a type=button by default (never submits a form by accident)", () => {
    render(<Button>Check rates</Button>);
    expect(screen.getByRole("button", { name: "Check rates" })).toHaveAttribute("type", "button");
  });

  it("loading disables it and sets aria-busy", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Reserving
      </Button>,
    );
    const btn = screen.getByRole("button", { name: "Reserving" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("asChild renders the child element with button styles", () => {
    render(
      <Button asChild variant="solid">
        <a href="https://example.com/rooms">View room</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "View room" });
    expect(link).toHaveClass("bg-tea-shade", "text-mist");
  });

  it("keeps colour and size classes together (tailwind-merge token regression)", () => {
    render(<Button variant="solid">View room</Button>);
    expect(screen.getByRole("button")).toHaveClass("text-mist", "text-body");
  });
});

describe("IconButton", () => {
  it("exposes its label as the accessible name", () => {
    render(<IconButton label="Share this room" icon={Wifi} />);
    expect(screen.getByRole("button", { name: "Share this room" })).toBeInTheDocument();
  });
});

describe("Chip", () => {
  it("toggles aria-pressed", async () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return (
        <Chip
          pressed={on}
          onClick={() => {
            setOn((v) => !v);
          }}
        >
          Garden view
        </Chip>
      );
    }
    render(<Demo />);
    const chip = screen.getByRole("button", { name: "Garden view" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Field", () => {
  it("wires label, hint and error to the control", () => {
    render(
      <Field label="Email" hint="We send your confirmation here" error="Add an email like name@example.com" required>
        {(p) => <Input {...p} />}
      </Field>,
    );
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveAccessibleDescription("Add an email like name@example.com");
    expect(screen.getByRole("alert")).toHaveTextContent("Add an email");
    // hint hides while there is an error, so the description is the actionable message
    expect(screen.queryByText("We send your confirmation here")).not.toBeInTheDocument();
  });

  it("describes the control with the hint when valid", () => {
    render(
      <Field label="Name" hint="As on your ID">
        {(p) => <Input {...p} />}
      </Field>,
    );
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("As on your ID");
    expect(screen.getByLabelText("Name")).not.toHaveAttribute("aria-invalid");
  });
});

describe("GuestStepper", () => {
  function Demo({ min = 1, max = 3 }: { min?: number; max?: number }) {
    const [v, setV] = useState(min);
    return (
      <GuestStepper
        label="Adults"
        value={v}
        min={min}
        max={max}
        onChange={setV}
        incrementLabel="Add an adult"
        decrementLabel="Remove an adult"
      />
    );
  }

  it("increments up to max and decrements down to min", async () => {
    render(<Demo />);
    const add = screen.getByRole("button", { name: "Add an adult" });
    const remove = screen.getByRole("button", { name: "Remove an adult" });
    expect(remove).toBeDisabled();
    await userEvent.click(add);
    await userEvent.click(add);
    expect(screen.getByRole("status")).toHaveTextContent("3");
    expect(add).toBeDisabled();
    await userEvent.click(remove);
    expect(screen.getByRole("status")).toHaveTextContent("2");
  });

  it("is a labelled group", () => {
    render(<Demo />);
    expect(screen.getByRole("group", { name: "Adults" })).toBeInTheDocument();
  });
});

describe("RatingStars + Badge", () => {
  it("announces the rating as text", () => {
    render(<RatingStars value={4.5} label="Rated 4.5 out of 5" />);
    expect(screen.getByRole("img", { name: "Rated 4.5 out of 5" })).toBeInTheDocument();
  });

  it("renders a badge", () => {
    render(<Badge tone="alert">Last 2 rooms</Badge>);
    expect(screen.getByText("Last 2 rooms")).toHaveClass("bg-rhododendron");
  });
});
