"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { adminApi, call, errorText } from "@/lib/admin/api";
import { cn } from "@/lib/utils";

/** Choose and order photos from the library (upload new ones under "Photos"). Order = order on the website. */
export function MediaPicker({
  label,
  selected,
  onSave,
}: {
  label: string;
  selected: string[];
  onSave: (ids: string[]) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState(selected);
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["media-all"],
    queryFn: () => call(adminApi().GET("/v1/admin/media", { params: { query: { limit: 50 } } })),
    enabled: open,
  });
  const byId = new Map((q.data?.data ?? []).map((m) => [m.id, m]));
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-cloud-slate text-sm">
        {selected.length} photo{selected.length === 1 ? "" : "s"}
      </span>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) setIds(selected);
        }}
        trigger={
          <Button size="sm" variant="ghost">
            Choose photos
          </Button>
        }
        title={label}
        description="Select in the order they should appear. The first photo is the main one."
        className="w-[min(96vw,56rem)]"
        footer={
          <Button
            variant="solid"
            loading={busy}
            disabled={busy}
            onClick={() => {
              setBusy(true);
              onSave(ids)
                .then(() => {
                  setOpen(false);
                })
                .catch((e: unknown) => toast.error(errorText(e)))
                .finally(() => {
                  setBusy(false);
                });
            }}
          >
            Save photos
          </Button>
        }
      >
        {q.data?.data.length === 0 ? (
          <p className="text-sm">
            No photos uploaded yet.{" "}
            <Link href="/admin/media" className="underline">
              Upload photos
            </Link>{" "}
            first.
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {(q.data?.data ?? []).map((m) => {
              const pos = ids.indexOf(m.id);
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={pos >= 0}
                    aria-label={`${m.alt.en || "Photo"}${pos >= 0 ? `, position ${String(pos + 1)}` : ""}`}
                    onClick={() => {
                      setIds(pos >= 0 ? ids.filter((x) => x !== m.id) : [...ids, m.id]);
                    }}
                    className={cn(
                      "relative block aspect-square w-full overflow-hidden rounded border-2",
                      pos >= 0 ? "border-tea-shade" : "border-transparent",
                    )}
                  >
                    <Image src={m.url} alt="" fill sizes="160px" className="object-cover" />
                    {pos >= 0 && (
                      <span className="bg-tea-shade text-mist absolute top-1 left-1 rounded-full px-2 text-xs">
                        {pos + 1}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {ids.some((id) => !byId.has(id)) && q.data && (
          <p className="text-cloud-slate mt-2 text-xs">Some selected photos are further down the library.</p>
        )}
      </Dialog>
    </div>
  );
}
