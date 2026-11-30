import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

const SAFE_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** Reuse an upstream X-Request-Id (Nginx) when it looks safe, otherwise mint one. Echoed back in the response. */
export function genRequestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers["x-request-id"];
  const id =
    typeof incoming === "string" && SAFE_ID.test(incoming) ? incoming : `req_${randomUUID().replaceAll("-", "")}`;
  res.setHeader("X-Request-Id", id);
  return id;
}
