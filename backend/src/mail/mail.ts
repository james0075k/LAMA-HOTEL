import { render } from "@react-email/render";
import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { createTransport, type Transporter } from "nodemailer";
import { createElement } from "react";
import type { Locale } from "../lib/i18n";
import { logger } from "../lib/logger";
import {
  BookingAlert,
  BookingCancelled,
  BookingConfirmed,
  DiningAlert,
  DiningReceived,
  InquiryAlert,
  InquiryReceived,
  NewsletterConfirm,
  type BookingAlertData,
  type BookingMailData,
  type DiningData,
  type InquiryData,
  type NewsletterConfirmData,
} from "./templates";

/** Every email the system sends. Adding one = template + subject + a variant here. */
export type MailJob =
  | { template: "newsletterConfirm"; to: string; locale: Locale; data: NewsletterConfirmData }
  | { template: "inquiryReceived" | "inquiryAlert"; to: string; locale: Locale; data: InquiryData }
  | { template: "diningReceived" | "diningAlert"; to: string; locale: Locale; data: DiningData }
  | { template: "bookingConfirmed" | "bookingCancelled"; to: string; locale: Locale; data: BookingMailData }
  | { template: "bookingAlert"; to: string; locale: Locale; data: BookingAlertData };

const subjects: Record<MailJob["template"], (job: MailJob) => string> = {
  newsletterConfirm: (j) => (j.locale === "ne" ? "आफ्नो सदस्यता पुष्टि गर्नुहोस्" : "Confirm your Yolmo newsletter"),
  inquiryReceived: (j) => (j.locale === "ne" ? "तपाईंको सोधपुछ प्राप्त भयो" : "We have your enquiry"),
  inquiryAlert: (j) => `New enquiry: ${(j.data as InquiryData).type} — ${(j.data as InquiryData).name}`,
  diningReceived: (j) => (j.locale === "ne" ? "तपाईंको टेबल अनुरोध प्राप्त भयो" : "We have your table request"),
  diningAlert: (j) => `Table request: ${(j.data as DiningData).meal} on ${(j.data as DiningData).date}`,
  bookingConfirmed: (j) =>
    j.locale === "ne"
      ? `बुकिङ पक्का भयो — ${(j.data as BookingMailData).ref}`
      : `Your Yolmo booking is confirmed — ${(j.data as BookingMailData).ref}`,
  bookingCancelled: (j) =>
    j.locale === "ne"
      ? `बुकिङ रद्द भयो — ${(j.data as BookingMailData).ref}`
      : `Booking cancelled — ${(j.data as BookingMailData).ref}`,
  bookingAlert: (j) => {
    const d = j.data as BookingAlertData;
    const what = {
      new: "New booking",
      cancelled: "Cancelled",
      "duplicate-payment": "ACTION: duplicate payment",
      "needs-attention": "ACTION: paid, no inventory",
    }[d.reason];
    return `${what}: ${d.ref} — ${d.guestName}`;
  },
};

function element(job: MailJob) {
  switch (job.template) {
    case "newsletterConfirm":
      return createElement(NewsletterConfirm, { locale: job.locale, data: job.data });
    case "inquiryReceived":
      return createElement(InquiryReceived, { locale: job.locale, data: job.data });
    case "inquiryAlert":
      return createElement(InquiryAlert, { locale: job.locale, data: job.data });
    case "diningReceived":
      return createElement(DiningReceived, { locale: job.locale, data: job.data });
    case "diningAlert":
      return createElement(DiningAlert, { locale: job.locale, data: job.data });
    case "bookingConfirmed":
      return createElement(BookingConfirmed, { locale: job.locale, data: job.data });
    case "bookingCancelled":
      return createElement(BookingCancelled, { locale: job.locale, data: job.data });
    case "bookingAlert":
      return createElement(BookingAlert, { locale: job.locale, data: job.data });
  }
}

export interface RenderedMail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function renderMail(job: MailJob): Promise<RenderedMail> {
  const el = element(job);
  const [html, text] = await Promise.all([render(el), render(el, { plainText: true })]);
  return { to: job.to, subject: subjects[job.template](job), html, text };
}

/* ───────── Transport ───────── */

export interface Mailer {
  send(mail: RenderedMail): Promise<void>;
}

export function smtpMailer(smtpUrl: string, from: string): Mailer {
  const transport: Transporter = createTransport(smtpUrl);
  return {
    async send(mail) {
      await transport.sendMail({ from, ...mail });
    },
  };
}

/** No SMTP configured (local without Mailpit): log instead of failing the request. */
export const logMailer: Mailer = {
  send(mail) {
    logger.info({ to: mail.to, subject: mail.subject }, "mail (not sent: SMTP_URL unset)");
    return Promise.resolve();
  },
};

/* ───────── Queue ───────── */

export interface MailQueue {
  enqueue(job: MailJob): Promise<void>;
}

/** Tests: records jobs. */
export function memoryMailQueue(): MailQueue & { jobs: MailJob[] } {
  const jobs: MailJob[] = [];
  return {
    jobs,
    enqueue(job) {
      jobs.push(job);
      return Promise.resolve();
    },
  };
}

/** No Redis: render + send in the background of the request; failures are logged, never thrown at the guest. */
export function directMailQueue(mailer: Mailer): MailQueue {
  return {
    enqueue(job) {
      void renderMail(job)
        .then((m) => mailer.send(m))
        .catch((err: unknown) => {
          logger.error({ err, template: job.template }, "mail send failed (direct)");
        });
      return Promise.resolve();
    },
  };
}

export const MAIL_QUEUE = "mail";

/** Production: BullMQ queue with retries + exponential backoff; the worker process sends. */
export function bullMailQueue(connection: ConnectionOptions, prefix: string): MailQueue & { close(): Promise<void> } {
  const queue = new Queue<MailJob>(MAIL_QUEUE, { connection, prefix });
  return {
    async enqueue(job) {
      await queue.add(job.template, job, {
        attempts: 6,
        backoff: { type: "exponential", delay: 30_000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      });
    },
    close: () => queue.close(),
  };
}

export function startMailWorker(connection: ConnectionOptions, prefix: string, mailer: Mailer): Worker<MailJob> {
  const worker = new Worker<MailJob>(
    MAIL_QUEUE,
    async (job) => {
      await mailer.send(await renderMail(job.data));
    },
    { connection, prefix, concurrency: 4 },
  );
  worker.on("failed", (job, err) => {
    logger.error({ err, template: job?.data.template, attempts: job?.attemptsMade }, "mail job failed");
  });
  return worker;
}
