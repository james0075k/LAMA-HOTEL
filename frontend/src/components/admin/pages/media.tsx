"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { cn } from "@/lib/utils";
import { AdminPage, ConfirmButton, EmptyState, ErrorBox, LocalizedFields, LoadMore, Loading } from "../kit";

type Media = S["Media"];
interface Localized {
  en: string;
  ne?: string;
}

/**
 * Upload goes straight from the browser to Cloudinary with a short-lived signature from our API (the secret never
 * leaves the server), then the photo is registered with its alt text. Alt text in English is required.
 */
async function uploadOne(file: File, alt: Localized): Promise<Media> {
  const sig = await call(adminApi().POST("/v1/admin/media/sign"));
  if (file.size > sig.maxBytes)
    throw new AdminApiError({
      status: 400,
      code: "TOO_LARGE",
      message: `${file.name} is larger than ${String(Math.round(sig.maxBytes / 1_000_000))} MB.`,
      fields: {},
    });
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("folder", sig.folder);
  form.append("signature", sig.signature);
  form.append("allowed_formats", sig.allowedFormats.join(","));
  const res = await fetch(sig.uploadUrl, { method: "POST", body: form });
  const up = (await res.json().catch(() => null)) as {
    public_id?: string;
    secure_url?: string;
    width?: number;
    height?: number;
    bytes?: number;
    format?: string;
    error?: { message?: string };
  } | null;
  if (!res.ok || !up?.public_id || !up.secure_url)
    throw new AdminApiError({
      status: res.status,
      code: "UPLOAD_FAILED",
      message: up?.error?.message ?? "The upload didn't finish. Check the connection and try again.",
      fields: {},
    });
  return call(
    adminApi().POST("/v1/admin/media", {
      body: {
        publicId: up.public_id,
        url: up.secure_url,
        alt,
        width: up.width ?? 0,
        height: up.height ?? 0,
        bytes: up.bytes ?? file.size,
        format: (up.format ?? "jpg") as S["RegisterMedia"]["format"],
      },
    }),
  );
}

export function MediaLibrary() {
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ["media"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/media", {
          params: { query: { limit: 40, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["media"] });
    void qc.invalidateQueries({ queryKey: ["media-all"] });
  };
  const [pending, setPending] = useState<File[]>([]);
  const [alt, setAlt] = useState<Localized>({ en: "" });
  const [over, setOver] = useState(false);
  const [edit, setEdit] = useState<Media | null>(null);
  const input = useRef<HTMLInputElement>(null);
  // Drag-and-drop is a mouse shortcut; the "Choose photos" button is the accessible control. Native listeners keep
  // the drop zone a plain (non-interactive) element.
  const drop = useRef<HTMLDivElement>(null);
  const pickRef = useRef<(files: FileList | null) => void>(() => undefined);
  useEffect(() => {
    const el = drop.current;
    if (!el) return;
    const over = (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    };
    const leave = () => {
      setOver(false);
    };
    const dropped = (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      pickRef.current(e.dataTransfer?.files ?? null);
    };
    el.addEventListener("dragover", over);
    el.addEventListener("dragleave", leave);
    el.addEventListener("drop", dropped);
    return () => {
      el.removeEventListener("dragover", over);
      el.removeEventListener("dragleave", leave);
      el.removeEventListener("drop", dropped);
    };
  }, []);

  const upload = useMutation({
    mutationFn: async () => {
      for (const f of pending) await uploadOne(f, alt);
      return pending.length;
    },
    onSuccess: (n) => {
      toast.success(`${String(n)} photo${n === 1 ? "" : "s"} uploaded`);
      setPending([]);
      setAlt({ en: "" });
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const saveAlt = useMutation({
    mutationFn: (v: { id: string; alt: Localized }) =>
      call(adminApi().PATCH("/v1/admin/media/{id}", { params: { path: { id: v.id } }, body: { alt: v.alt } })),
    onSuccess: () => {
      toast.success("Description saved");
      setEdit(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(adminApi().DELETE("/v1/admin/media/{id}", { params: { path: { id } } })),
    onSuccess: () => {
      toast.success("Photo deleted");
      setEdit(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const pick = (files: FileList | null) => {
    const ok = [...(files ?? [])].filter((f) => /^image\/(jpeg|png|webp|avif)$/.test(f.type));
    if (files && ok.length < files.length) toast.error("Only JPG, PNG, WebP or AVIF photos.");
    setPending(ok);
  };
  pickRef.current = pick;

  const items = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <AdminPage
      title="Photos"
      description="Upload large, sharp photos (at least 2000 px wide). Describe what's in each one — it's read aloud to blind visitors and helps search engines."
    >
      <div
        ref={drop}
        className={cn(
          "rounded-card flex flex-col items-center gap-3 border-2 border-dashed p-8 text-center",
          over ? "border-tea-shade bg-wash" : "border-hairline-strong bg-surface",
        )}
      >
        <Upload aria-hidden className="text-terrace size-8" strokeWidth={1.5} />
        <p className="text-sm">Drag photos here, or</p>
        <Button size="sm" variant="secondary" onClick={() => input.current?.click()}>
          Choose photos
        </Button>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          className="sr-only"
          aria-label="Choose photos to upload"
          onChange={(e) => {
            pick(e.target.files);
          }}
        />
      </div>
      {pending.length > 0 && (
        <div className="rounded-card border-hairline bg-surface flex flex-col gap-3 border p-5">
          <p className="text-sm">
            {pending.length} photo{pending.length === 1 ? "" : "s"} ready: {pending.map((f) => f.name).join(", ")}
          </p>
          <LocalizedFields
            label="What's in the photo? (e.g. “Garden Room at dawn, mist over the tea rows”)"
            value={alt}
            onChange={setAlt}
          />
          <div className="flex gap-2">
            <Button
              variant="solid"
              size="sm"
              loading={upload.isPending}
              disabled={!alt.en.trim() || upload.isPending}
              onClick={() => {
                upload.mutate();
              }}
            >
              Upload
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPending([]);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No photos yet. The website shows placeholders until you upload some." />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => {
                  setEdit(m);
                }}
                className="group flex w-full flex-col gap-1 text-start"
                aria-label={`Edit ${m.alt.en || "photo"}`}
              >
                <span className="relative block aspect-square w-full overflow-hidden rounded">
                  <Image
                    src={m.url}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 16vw, 50vw"
                    className="object-cover transition-transform group-hover:scale-105"
                  />
                </span>
                <span className="text-cloud-slate line-clamp-2 text-xs">
                  {m.alt.en || "No description"}
                  {m.usedBy > 0 ? ` · used ${String(m.usedBy)}×` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
      {edit && (
        <AltEditor
          media={edit}
          onClose={() => {
            setEdit(null);
          }}
          onSave={(a) => {
            saveAlt.mutate({ id: edit.id, alt: a });
          }}
          onDelete={() => {
            remove.mutate(edit.id);
          }}
          busy={saveAlt.isPending || remove.isPending}
        />
      )}
    </AdminPage>
  );
}

function AltEditor({
  media,
  onClose,
  onSave,
  onDelete,
  busy,
}: {
  media: Media;
  onClose: () => void;
  onSave: (a: Localized) => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const [alt, setAlt] = useState<Localized>(media.alt);
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="Photo"
      description={`${String(media.width)} × ${String(media.height)} px${media.usedBy > 0 ? ` · used on ${String(media.usedBy)} page${media.usedBy === 1 ? "" : "s"}` : ""}`}
      footer={
        <>
          {media.usedBy === 0 && (
            <ConfirmButton
              variant="ghost"
              label="Delete photo"
              title="Delete this photo?"
              consequence="It's removed from the library for good."
              confirmLabel="Delete"
              onConfirm={onDelete}
            />
          )}
          <Button
            variant="solid"
            loading={busy}
            disabled={busy || !alt.en.trim()}
            onClick={() => {
              onSave(alt);
            }}
          >
            Save description
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <span className="relative block aspect-video w-full overflow-hidden rounded">
          <Image src={media.url} alt={alt.en} fill sizes="34rem" className="object-contain" />
        </span>
        <LocalizedFields label="Description" value={alt} onChange={setAlt} />
        {media.usedBy > 0 && (
          <p className="text-cloud-slate text-xs">
            Photos in use can&apos;t be deleted. Remove them from rooms, experiences or posts first.
          </p>
        )}
      </div>
    </Dialog>
  );
}
