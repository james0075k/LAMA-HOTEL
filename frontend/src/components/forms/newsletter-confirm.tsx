"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { SuccessIcon } from "@/components/icons/animated";
import { browserApi } from "@/lib/api/client";

/** Confirms on mount with POST, so link-preview bots that only GET the page can't confirm on someone's behalf. */
export function NewsletterConfirm() {
  const t = useTranslations("newsletter");
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<"pending" | "ok" | "failed">("pending");

  useEffect(() => {
    if (token.length < 20) {
      setState("failed");
      return;
    }
    void browserApi()
      .POST("/v1/newsletter/confirm", { body: { token } })
      .then(({ response }) => {
        setState(response.ok ? "ok" : "failed");
      })
      .catch(() => {
        setState("failed");
      });
  }, [token]);

  return (
    <div role="status" aria-busy={state === "pending"} className="flex flex-col gap-4">
      <h1 className="text-h2 flex items-center gap-3">
        {state === "ok" && <SuccessIcon size={32} className="text-terrace" />}
        {t("confirmTitle")}
      </h1>
      {state === "ok" && <p className="text-lead">{t("confirmBody")}</p>}
      {state === "failed" && <p className="text-lead">{t("confirmFailed")}</p>}
    </div>
  );
}
