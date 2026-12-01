import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { esewaSignature } from "../../src/modules/payments/providers";

/*
 * Local stand-in for Khalti ePayment v2, eSewa ePay v2 and a hosted card page — same request/response shapes as the
 * real sandboxes, so the API code under test is the production code. Used by integration tests (in-process) and the
 * Playwright stack (`pnpm mock:gateway`). Never deployed.
 */

type KhaltiStatus = "Initiated" | "Completed" | "User canceled" | "Pending";
interface KhaltiTxn {
  pidx: string;
  amount: number;
  returnUrl: string;
  orderId: string;
  status: KhaltiStatus;
}
interface EsewaTxn {
  uuid: string;
  totalAmount: string;
  productCode: string;
  successUrl: string;
  failureUrl: string;
  status: "PENDING" | "COMPLETE" | "CANCELED";
}
interface CardSession {
  id: string;
  amount: number;
  returnUrl: string;
  status: "open" | "paid" | "failed";
}

export interface MockGateway {
  url: string;
  khalti: Map<string, KhaltiTxn>;
  esewa: Map<string, EsewaTxn>;
  card: Map<string, CardSession>;
  /** Test hooks: make lookups lie about the amount, or fail outright. */
  tamper: { khaltiAmountDelta: number; esewaAmountDelta: number; down: boolean };
  close(): Promise<void>;
}

const id = () => randomBytes(9).toString("base64url");

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function page(res: ServerResponse, title: string, amount: string, payAction: string, cancelAction: string) {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head>
<body style="font-family:system-ui;max-width:28rem;margin:4rem auto;padding:0 1rem">
<main><h1>${title}</h1><p>Test payment of <strong>${amount}</strong>. Nothing is charged.</p>
<form method="post" action="${payAction}"><button type="submit" style="font-size:1.1rem;padding:.75rem 1.5rem">Pay ${amount}</button></form>
<form method="post" action="${cancelAction}" style="margin-top:1rem"><button type="submit">Cancel payment</button></form></main></body></html>`);
}

function redirect(res: ServerResponse, url: string) {
  res.writeHead(303, { Location: url });
  res.end();
}

const withQuery = (url: string, params: Record<string, string>) => {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
};

export async function startMockGateway(opts: { port?: number; esewaSecret: string }): Promise<MockGateway> {
  const khalti = new Map<string, KhaltiTxn>();
  const esewa = new Map<string, EsewaTxn>();
  const card = new Map<string, CardSession>();
  const tamper = { khaltiAmountDelta: 0, esewaAmountDelta: 0, down: false };
  let base = "";

  const server: Server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? "/", base);
      const path = url.pathname;
      const m = (re: RegExp) => re.exec(path);
      if (tamper.down) {
        send(res, 503, { detail: "maintenance" });
        return;
      }

      /* ── Khalti ── */
      if (req.method === "POST" && path === "/khalti/epayment/initiate/") {
        if (!/^Key .+/.test(req.headers.authorization ?? "")) {
          send(res, 401, { detail: "Invalid token." });
          return;
        }
        const b = JSON.parse(await readBody(req)) as { amount: number; return_url: string; purchase_order_id: string };
        if (!Number.isInteger(b.amount) || b.amount < 1000) {
          send(res, 400, { amount: ["Amount should be greater than Rs. 10"] });
          return;
        }
        const pidx = id();
        khalti.set(pidx, {
          pidx,
          amount: b.amount,
          returnUrl: b.return_url,
          orderId: b.purchase_order_id,
          status: "Initiated",
        });
        send(res, 200, { pidx, payment_url: `${base}/khalti/pay/${pidx}`, expires_in: 1800 });
        return;
      }
      let k = m(/^\/khalti\/pay\/([\w-]+)$/);
      if (req.method === "GET" && k?.[1]) {
        const t = khalti.get(k[1]);
        if (!t) {
          send(res, 404, { detail: "Not found" });
          return;
        }
        page(
          res,
          "Khalti (test)",
          `Rs. ${String(t.amount / 100)}`,
          `/khalti/pay/${t.pidx}/complete`,
          `/khalti/pay/${t.pidx}/cancel`,
        );
        return;
      }
      k = m(/^\/khalti\/pay\/([\w-]+)\/(complete|cancel)$/);
      if (req.method === "POST" && k?.[1]) {
        const t = khalti.get(k[1]);
        if (!t) {
          send(res, 404, { detail: "Not found" });
          return;
        }
        t.status = k[2] === "complete" ? "Completed" : "User canceled";
        redirect(
          res,
          withQuery(t.returnUrl, {
            pidx: t.pidx,
            status: t.status,
            purchase_order_id: t.orderId,
            total_amount: String(t.amount),
          }),
        );
        return;
      }
      if (req.method === "POST" && path === "/khalti/epayment/lookup/") {
        const b = JSON.parse(await readBody(req)) as { pidx: string };
        const t = khalti.get(b.pidx);
        if (!t) {
          send(res, 404, { detail: "Not found." });
          return;
        }
        send(res, 200, {
          pidx: t.pidx,
          total_amount: t.amount + tamper.khaltiAmountDelta,
          status: t.status,
          transaction_id: t.status === "Completed" ? `KT-${t.pidx}` : null,
          fee: 0,
          refunded: false,
        });
        return;
      }

      /* ── eSewa ── */
      if (req.method === "POST" && path === "/esewa/form") {
        const f = Object.fromEntries(new URLSearchParams(await readBody(req)));
        const msg = `total_amount=${f.total_amount ?? ""},transaction_uuid=${f.transaction_uuid ?? ""},product_code=${f.product_code ?? ""}`;
        if (f.signature !== esewaSignature(msg, opts.esewaSecret)) {
          send(res, 400, { message: "Invalid signature" });
          return;
        }
        const t: EsewaTxn = {
          uuid: f.transaction_uuid ?? "",
          totalAmount: f.total_amount ?? "",
          productCode: f.product_code ?? "",
          successUrl: f.success_url ?? "",
          failureUrl: f.failure_url ?? "",
          status: "PENDING",
        };
        esewa.set(t.uuid, t);
        page(
          res,
          "eSewa (test)",
          `Rs. ${t.totalAmount}`,
          `/esewa/pay/${t.uuid}/complete`,
          `/esewa/pay/${t.uuid}/cancel`,
        );
        return;
      }
      const e = m(/^\/esewa\/pay\/([\w-]+)\/(complete|cancel)$/);
      if (req.method === "POST" && e?.[1]) {
        const t = esewa.get(e[1]);
        if (!t) {
          send(res, 404, { message: "Not found" });
          return;
        }
        if (e[2] === "cancel") {
          t.status = "CANCELED";
          redirect(res, t.failureUrl);
          return;
        }
        t.status = "COMPLETE";
        const signed = "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names";
        const data: Record<string, string> = {
          transaction_code: `ES${id().slice(0, 6).toUpperCase()}`,
          status: "COMPLETE",
          // eSewa echoes whole amounts as "100.0".
          total_amount: Number.isInteger(Number(t.totalAmount)) ? `${t.totalAmount}.0` : t.totalAmount,
          transaction_uuid: t.uuid,
          product_code: t.productCode,
          signed_field_names: signed,
        };
        const message = signed
          .split(",")
          .map((n) => `${n}=${data[n] ?? ""}`)
          .join(",");
        data.signature = esewaSignature(message, opts.esewaSecret);
        redirect(res, withQuery(t.successUrl, { data: Buffer.from(JSON.stringify(data)).toString("base64") }));
        return;
      }
      if (req.method === "GET" && path === "/esewa/status") {
        const found = esewa.get(url.searchParams.get("transaction_uuid") ?? "");
        const t = found?.productCode === url.searchParams.get("product_code") ? found : undefined;
        if (t === undefined) {
          send(res, 200, { status: "NOT_FOUND", ref_id: null, total_amount: url.searchParams.get("total_amount") });
          return;
        }
        const total = Number(t.totalAmount) + tamper.esewaAmountDelta;
        send(res, 200, {
          product_code: t.productCode,
          transaction_uuid: t.uuid,
          total_amount: total,
          status: t.status,
          ref_id: t.status === "COMPLETE" ? `REF-${t.uuid}` : null,
        });
        return;
      }

      /* ── Card ── */
      if (req.method === "POST" && path === "/card/sessions") {
        const b = JSON.parse(await readBody(req)) as { amount: number; return_url: string };
        const s: CardSession = { id: `cs_${id()}`, amount: b.amount, returnUrl: b.return_url, status: "open" };
        card.set(s.id, s);
        send(res, 200, { id: s.id, url: `${base}/card/pay/${s.id}` });
        return;
      }
      const c = m(/^\/card\/pay\/([\w-]+)$/);
      if (req.method === "GET" && c?.[1]) {
        const s = card.get(c[1]);
        if (!s) {
          send(res, 404, {});
          return;
        }
        page(
          res,
          "Card payment (test)",
          `NPR ${String(s.amount / 100)}`,
          `/card/pay/${s.id}/complete`,
          `/card/pay/${s.id}/decline`,
        );
        return;
      }
      const cc = m(/^\/card\/pay\/([\w-]+)\/(complete|decline)$/);
      if (req.method === "POST" && cc?.[1]) {
        const s = card.get(cc[1]);
        if (!s) {
          send(res, 404, {});
          return;
        }
        s.status = cc[2] === "complete" ? "paid" : "failed";
        redirect(res, s.returnUrl);
        return;
      }
      const cs = m(/^\/card\/sessions\/([\w-]+)$/);
      if (req.method === "GET" && cs?.[1]) {
        const s = card.get(cs[1]);
        if (!s) {
          send(res, 404, {});
          return;
        }
        send(res, 200, { id: s.id, status: s.status, amount: s.amount });
        return;
      }
      send(res, 404, { detail: "No such mock endpoint" });
    })().catch((err: unknown) => {
      send(res, 500, { detail: String(err) });
    });
  });

  await new Promise<void>((resolve) => server.listen(opts.port ?? 0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`;
  return {
    url: base,
    khalti,
    esewa,
    card,
    tamper,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}
