import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError, ErrorCode, errorBody, requestIdOf } from "../lib/errors";

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json(errorBody(ErrorCode.NOT_FOUND, "No such endpoint.", requestIdOf(req)));
};

function httpStatusOf(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "status" in err && typeof err.status === "number") return err.status;
  return undefined;
}

/** Single place that turns any thrown value into the API error contract (ARCHITECTURE §3). */
export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  const requestId = requestIdOf(req);

  if (err instanceof AppError) {
    if (err.status >= 500) req.log.error({ err }, err.message);
    res.status(err.status).json(errorBody(err.code, err.message, requestId, err.details));
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json(errorBody(ErrorCode.VALIDATION_FAILED, "Some fields are not valid.", requestId, err.issues));
    return;
  }

  // body-parser errors carry a 4xx status (malformed JSON, payload too large)
  const status = httpStatusOf(err);
  if (status === 413) {
    res.status(413).json(errorBody(ErrorCode.PAYLOAD_TOO_LARGE, "Request body is too large.", requestId));
    return;
  }
  if (status !== undefined && status >= 400 && status < 500) {
    res.status(400).json(errorBody(ErrorCode.BAD_REQUEST, "The request could not be read.", requestId));
    return;
  }

  req.log.error({ err }, "Unhandled error");
  res.status(500).json(errorBody(ErrorCode.INTERNAL, "Something went wrong on our side.", requestId));
};
