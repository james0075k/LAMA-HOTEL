import { describe, expect, it, vi } from "vitest";
import { directMailQueue, renderMail, type Mailer } from "./mail";

const inquiry = {
  name: "Asha",
  type: "Wedding",
  date: "2027-03-14",
  guests: 80,
  email: "asha@example.com",
  phone: "+9779800000000",
  message: "Garden ceremony <b>please</b>",
  adminUrl: "http://localhost:3000/admin/dining-events",
};

describe("renderMail", () => {
  it("renders HTML and a plain-text part with the right subject", async () => {
    const m = await renderMail({ template: "inquiryReceived", to: "asha@example.com", locale: "en", data: inquiry });
    expect(m.subject).toBe("We have your enquiry");
    expect(m.html).toContain("Namaste Asha");
    expect(m.text).toContain("Our team will reply within a day");
    expect(m.text).not.toContain("<table");
  });

  it("renders Nepali copy for ne", async () => {
    const m = await renderMail({
      template: "newsletterConfirm",
      to: "a@b.np",
      locale: "ne",
      data: { confirmUrl: "https://x/c" },
    });
    expect(m.subject).toContain("सदस्यता");
    expect(m.html).toContain('lang="ne"');
    expect(m.html).toContain("https://x/c");
  });

  it("escapes guest-provided text (no HTML injection in staff alerts)", async () => {
    const m = await renderMail({ template: "inquiryAlert", to: "staff@yolmohotel.com", locale: "en", data: inquiry });
    expect(m.html).not.toContain("<b>please</b>");
    expect(m.html).toContain("&lt;b&gt;please&lt;/b&gt;");
  });

  it("dining templates render", async () => {
    const data = {
      name: "Ram",
      date: "2027-01-02",
      time: "19:30",
      meal: "BBQ",
      guests: 4,
      phone: "98",
      notes: null,
      adminUrl: "x",
    };
    const guest = await renderMail({ template: "diningReceived", to: "r@x.np", locale: "en", data });
    const staff = await renderMail({ template: "diningAlert", to: "s@x.np", locale: "en", data });
    expect(guest.text).toContain("19:30");
    expect(staff.subject).toBe("Table request: BBQ on 2027-01-02");
  });
});

describe("directMailQueue", () => {
  it("sends in the background and never throws at the caller when SMTP fails", async () => {
    const send = vi.fn().mockRejectedValue(new Error("SMTP down"));
    const mailer: Mailer = { send };
    const queue = directMailQueue(mailer);
    await expect(
      queue.enqueue({ template: "newsletterConfirm", to: "a@b.np", locale: "en", data: { confirmUrl: "u" } }),
    ).resolves.toBeUndefined();
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledTimes(1);
    });
  });
});
