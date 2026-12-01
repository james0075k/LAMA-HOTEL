import type { ReactNode } from "react";
import type { Locale } from "../lib/i18n";

/*
 * Transactional emails. Plain, table-based HTML with inline styles (what email clients actually support),
 * rendered by @react-email/render into HTML + a plain-text part. Brand colours mirror the site tokens.
 * Copy follows the content voice: calm, specific, says what happens next, always offers WhatsApp/phone.
 */

const c = { tea: "#1e3a2c", mist: "#eef2ef", ink: "#16211b", slate: "#58666b", gold: "#c8a15a", white: "#ffffff" };

function Layout({ preview, children, locale }: { preview: string; children: ReactNode; locale: Locale }) {
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body style={{ margin: 0, background: c.mist, fontFamily: "Helvetica, Arial, sans-serif", color: c.ink }}>
        <div style={{ display: "none", maxHeight: 0, overflow: "hidden" }}>{preview}</div>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ background: c.mist }}>
          <tbody>
            <tr>
              <td align="center" style={{ padding: "32px 16px" }}>
                <table
                  role="presentation"
                  width="100%"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{ maxWidth: 560, background: c.white, borderRadius: 14 }}
                >
                  <tbody>
                    <tr>
                      <td style={{ padding: "28px 32px 0", fontFamily: "Georgia, serif", fontSize: 26, color: c.tea }}>
                        Yolmo
                        <div style={{ fontFamily: "Helvetica, Arial, sans-serif", fontSize: 12, color: c.slate }}>
                          {locale === "ne" ? "इलाम, नेपाल" : "Ilam, Nepal"}
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "24px 32px 32px", fontSize: 16, lineHeight: 1.6 }}>{children}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

function Button({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      style={{
        display: "inline-block",
        background: c.gold,
        color: c.ink,
        padding: "12px 24px",
        borderRadius: 999,
        textDecoration: "none",
        fontWeight: 600,
      }}
    >
      {children}
    </a>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <table role="presentation" cellPadding={0} cellSpacing={0} style={{ margin: "16px 0", fontSize: 15 }}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td style={{ color: c.slate, padding: "4px 16px 4px 0", verticalAlign: "top" }}>{k}</td>
            <td style={{ padding: "4px 0" }}>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ───────── Templates ───────── */

export interface NewsletterConfirmData {
  confirmUrl: string;
}
export function NewsletterConfirm({ locale, data }: { locale: Locale; data: NewsletterConfirmData }) {
  const ne = locale === "ne";
  return (
    <Layout locale={locale} preview={ne ? "आफ्नो सदस्यता पुष्टि गर्नुहोस्" : "Confirm your subscription"}>
      <p>{ne ? "नमस्ते," : "Namaste,"}</p>
      <p>
        {ne
          ? "इलामबाट चियाको मौसम, विशेष प्रस्ताव र कथाहरू पाउन तलको बटन थिच्नुहोस्।"
          : "Tap the button below to get tea-season notes, offers and stories from Ilam. We write a few times a year."}
      </p>
      <p>
        <Button href={data.confirmUrl}>{ne ? "सदस्यता पुष्टि गर्नुहोस्" : "Confirm subscription"}</Button>
      </p>
      <p style={{ color: c.slate, fontSize: 14 }}>
        {ne
          ? "तपाईंले यो माग गर्नुभएको होइन भने यो इमेल बेवास्ता गर्नुहोस्।"
          : "If you didn't ask for this, ignore this email and nothing will happen."}
      </p>
    </Layout>
  );
}

export interface InquiryData {
  name: string;
  type: string;
  date: string | null;
  guests: number;
  email: string;
  phone: string;
  message: string;
  adminUrl: string;
}
export function InquiryReceived({ locale, data }: { locale: Locale; data: InquiryData }) {
  const ne = locale === "ne";
  return (
    <Layout locale={locale} preview={ne ? "तपाईंको सोधपुछ प्राप्त भयो" : "We have your enquiry"}>
      <p>{ne ? `नमस्ते ${data.name},` : `Namaste ${data.name},`}</p>
      <p>
        {ne
          ? "तपाईंको सोधपुछका लागि धन्यवाद। हाम्रो टोलीले एक दिनभित्र जवाफ दिनेछ।"
          : "Thank you for your enquiry. Our team will reply within a day, usually sooner."}
      </p>
      <Facts
        rows={[
          [ne ? "कार्यक्रम" : "Event", data.type],
          [ne ? "मिति" : "Date", data.date ?? (ne ? "तय भएको छैन" : "Not set yet")],
          [ne ? "पाहुना" : "Guests", String(data.guests)],
        ]}
      />
      <p style={{ color: c.slate, fontSize: 14 }}>
        {ne ? "छिटो कुरा गर्न चाहनुहुन्छ? यो इमेलमा जवाफ दिनुहोस्।" : "Want to talk sooner? Just reply to this email."}
      </p>
    </Layout>
  );
}

export function InquiryAlert({ data }: { locale: Locale; data: InquiryData }) {
  return (
    <Layout locale="en" preview={`New ${data.type} enquiry from ${data.name}`}>
      <p>New enquiry from {data.name}.</p>
      <Facts
        rows={[
          ["Event", data.type],
          ["Date", data.date ?? "Not set"],
          ["Guests", String(data.guests)],
          ["Email", data.email],
          ["Phone", data.phone],
        ]}
      />
      <p style={{ whiteSpace: "pre-wrap" }}>{data.message}</p>
      <p>
        <Button href={data.adminUrl}>Open in admin</Button>
      </p>
    </Layout>
  );
}

export interface DiningData {
  name: string;
  date: string;
  time: string;
  meal: string;
  guests: number;
  phone: string;
  notes: string | null;
  adminUrl: string;
}
export function DiningReceived({ locale, data }: { locale: Locale; data: DiningData }) {
  const ne = locale === "ne";
  return (
    <Layout locale={locale} preview={ne ? "तपाईंको टेबल अनुरोध प्राप्त भयो" : "We have your table request"}>
      <p>{ne ? `नमस्ते ${data.name},` : `Namaste ${data.name},`}</p>
      <p>
        {ne
          ? "हामीले तपाईंको टेबल अनुरोध पायौं। पुष्टि गर्न हामी छिट्टै सम्पर्क गर्नेछौं।"
          : "We have your table request. We'll confirm by phone or email shortly."}
      </p>
      <Facts
        rows={[
          [ne ? "मिति" : "Date", data.date],
          [ne ? "समय" : "Time", data.time],
          [ne ? "भोजन" : "Meal", data.meal],
          [ne ? "पाहुना" : "Guests", String(data.guests)],
        ]}
      />
    </Layout>
  );
}

export function DiningAlert({ data }: { locale: Locale; data: DiningData }) {
  return (
    <Layout locale="en" preview={`Table request: ${data.meal} ${data.date} ${data.time}`}>
      <p>New table request from {data.name}.</p>
      <Facts
        rows={[
          ["Date", data.date],
          ["Time", data.time],
          ["Meal", data.meal],
          ["Guests", String(data.guests)],
          ["Phone", data.phone],
          ["Notes", data.notes ?? "—"],
        ]}
      />
      <p>
        <Button href={data.adminUrl}>Open in admin</Button>
      </p>
    </Layout>
  );
}

/* ───────── Bookings (Phase 5) ───────── */

export interface BookingMailData {
  ref: string;
  guestName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  /** "Garden Room × 2 · Flexible, breakfast included", or null for experience-only bookings. */
  room: string | null;
  experiences: { name: string; when: string; guests: number }[];
  total: string;
  refund: string | null;
  /** ISO date-time; null = non-refundable. */
  freeCancellationUntil: string | null;
  manageUrl: string;
  adminUrl: string;
}

function bookingRows(data: BookingMailData, ne: boolean): [string, string][] {
  const rows: [string, string][] = [[ne ? "बुकिङ नम्बर" : "Booking reference", data.ref]];
  if (data.room) {
    rows.push(
      [ne ? "कोठा" : "Room", data.room],
      [ne ? "चेक-इन" : "Check-in", data.checkIn],
      [ne ? "चेक-आउट" : "Check-out", data.checkOut],
      [ne ? "रात" : "Nights", String(data.nights)],
    );
  }
  for (const e of data.experiences) {
    rows.push([
      e.name,
      `${e.when} (Nepal time) · ${String(e.guests)} ${ne ? "जना" : e.guests === 1 ? "guest" : "guests"}`,
    ]);
  }
  rows.push([ne ? "जम्मा" : "Total", data.total]);
  return rows;
}

function cancellationLine(data: BookingMailData, ne: boolean): string {
  if (!data.freeCancellationUntil) {
    return ne ? "यो बुकिङ फिर्ता नहुने दरमा छ।" : "This booking is non-refundable.";
  }
  const until = new Date(data.freeCancellationUntil).toLocaleString("en-GB", {
    timeZone: "Asia/Kathmandu",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return ne ? `${until} (नेपाल समय) सम्म रद्द गर्दा पूरा रकम फिर्ता हुन्छ।` : `Free cancellation until ${until} (Nepal time).`;
}

export function BookingConfirmed({ locale, data }: { locale: Locale; data: BookingMailData }) {
  const ne = locale === "ne";
  return (
    <Layout
      locale={locale}
      preview={ne ? `तपाईंको बुकिङ पक्का भयो — ${data.ref}` : `Your booking is confirmed — ${data.ref}`}
    >
      <p>{ne ? `नमस्ते ${data.guestName},` : `Namaste ${data.guestName},`}</p>
      <p>
        {ne
          ? "तपाईंको भुक्तानी प्राप्त भयो र बुकिङ पक्का भयो। इलाममा तपाईंलाई स्वागत गर्न हामी उत्सुक छौं।"
          : "We've received your payment and your booking is confirmed. We look forward to welcoming you to Ilam."}
      </p>
      <Facts rows={bookingRows(data, ne)} />
      <p>{cancellationLine(data, ne)}</p>
      <p>
        <Button href={data.manageUrl}>{ne ? "बुकिङ हेर्नुहोस्" : "View or manage your booking"}</Button>
      </p>
    </Layout>
  );
}

export function BookingCancelled({ locale, data }: { locale: Locale; data: BookingMailData }) {
  const ne = locale === "ne";
  return (
    <Layout locale={locale} preview={ne ? `बुकिङ रद्द भयो — ${data.ref}` : `Booking cancelled — ${data.ref}`}>
      <p>{ne ? `नमस्ते ${data.guestName},` : `Namaste ${data.guestName},`}</p>
      <p>{ne ? `बुकिङ ${data.ref} रद्द गरिएको छ।` : `Booking ${data.ref} has been cancelled.`}</p>
      <p>
        {data.refund
          ? ne
            ? `${data.refund} फिर्ता हुनेछ — तपाईंले तिर्नुभएको माध्यमबाटै, सामान्यतया ५–१० कार्य दिनभित्र।`
            : `We'll refund ${data.refund} to the way you paid, usually within 5–10 working days.`
          : ne
            ? "यो रद्दमा फिर्ता रकम छैन।"
            : "No refund is due for this cancellation."}
      </p>
      <Facts rows={bookingRows(data, ne)} />
    </Layout>
  );
}

export type BookingAlertData = BookingMailData & {
  reason: "new" | "cancelled" | "duplicate-payment" | "needs-attention";
};

const alertTitle: Record<BookingAlertData["reason"], string> = {
  new: "New booking",
  cancelled: "Booking cancelled by the guest",
  "duplicate-payment": "Second payment for an already confirmed booking — refund one",
  "needs-attention": "Paid, but the rooms/seats were gone when payment arrived — contact the guest",
};

export function BookingAlert({ data }: { locale: Locale; data: BookingAlertData }) {
  return (
    <Layout locale="en" preview={`${alertTitle[data.reason]}: ${data.ref}`}>
      <p>
        <strong>{alertTitle[data.reason]}</strong> — {data.guestName}
      </p>
      <Facts
        rows={[
          ...bookingRows(data, false),
          ...(data.refund ? ([["Refund due", data.refund]] as [string, string][]) : []),
        ]}
      />
      <p>
        <Button href={data.adminUrl}>Open in admin</Button>
      </p>
    </Layout>
  );
}
