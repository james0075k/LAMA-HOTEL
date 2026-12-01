"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JSONContent } from "@tiptap/react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { dateTime } from "@/lib/admin/format";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  ConfirmButton,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LoadMore,
  LocalizedFields,
  Loading,
  idOf,
} from "../kit";
import { TiptapEditor } from "../tiptap-editor";

type Post = S["AdminPost"];
interface Localized {
  en: string;
  ne?: string;
}
interface Form {
  slug: string;
  title: Localized;
  excerpt: Localized;
  body: { en: JSONContent; ne?: JSONContent };
  coverMediaId: string | null;
  authorName: string;
  /** datetime-local value in Nepal time; "" = draft. */
  publishAt: string;
}

const blank: Form = {
  slug: "",
  title: { en: "" },
  excerpt: { en: "" },
  body: { en: { type: "doc", content: [{ type: "paragraph" }] } },
  coverMediaId: null,
  authorName: "Yolmo Hotel",
  publishAt: "",
};

/** ISO ↔ <input type="datetime-local"> in Nepal time (UTC+5:45, no DST). */
const toLocalInput = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + 345 * 60_000).toISOString().slice(0, 16) : "";
const fromLocalInput = (v: string) => (v ? new Date(`${v}:00+05:45`).toISOString() : null);
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
const hasText = (doc: JSONContent | undefined): boolean => JSON.stringify(doc ?? {}).includes('"text"');

export function Journal() {
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ["posts"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/posts", {
          params: { query: { limit: 20, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const media = useQuery({
    queryKey: ["media-all"],
    queryFn: () => call(adminApi().GET("/v1/admin/media", { params: { query: { limit: 50 } } })),
  });
  const [edit, setEdit] = useState<Post | "new" | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () => {
      const body = {
        slug: form.slug,
        title: form.title,
        excerpt: form.excerpt,
        body: hasText(form.body.ne) ? form.body : { en: form.body.en },
        coverMediaId: form.coverMediaId,
        authorName: form.authorName,
        publishedAt: fromLocalInput(form.publishAt),
      };
      return edit === "new"
        ? call(adminApi().POST("/v1/admin/posts", { body: body }))
        : call(
            adminApi().PATCH("/v1/admin/posts/{id}", {
              params: { path: { id: idOf(edit) } },
              body: body,
            }),
          );
    },
    onSuccess: (p) => {
      toast.success(
        p.publishedAt
          ? `“${p.title.en}” saved — ${Date.parse(p.publishedAt) > Date.now() ? `goes live ${dateTime(p.publishedAt)}` : "live within a minute"}`
          : `Draft “${p.title.en}” saved`,
      );
      setEdit(null);
      void qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(adminApi().DELETE("/v1/admin/posts/{id}", { params: { path: { id } } })),
    onSuccess: () => {
      toast.success("Post deleted");
      void qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const open = (p: Post | "new") => {
    setErrors({});
    setForm(
      p === "new"
        ? blank
        : {
            slug: p.slug,
            title: p.title,
            excerpt: p.excerpt,
            body: { en: p.body.en, ...(p.body.ne ? { ne: p.body.ne } : {}) },
            coverMediaId: p.coverMediaId,
            authorName: p.authorName,
            publishAt: toLocalInput(p.publishedAt),
          },
    );
    setEdit(p);
  };

  const posts = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <Card
      title="Journal"
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            open("new");
          }}
        >
          New post
        </Button>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts yet."
          action={
            <Button
              size="sm"
              onClick={() => {
                open("new");
              }}
            >
              Write the first post
            </Button>
          }
        />
      ) : (
        <ul className="divide-hairline flex flex-col divide-y">
          {posts.map((p) => {
            const state = !p.publishedAt
              ? "Draft"
              : Date.parse(p.publishedAt) > Date.now()
                ? `Scheduled ${dateTime(p.publishedAt)}`
                : `Live since ${dateTime(p.publishedAt)}`;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  {p.title.en}
                  <span className="text-cloud-slate block text-xs">/journal/{p.slug}</span>
                </span>
                <Badge tone={p.publishedAt ? "gold" : "neutral"}>{state}</Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    open(p);
                  }}
                >
                  Edit
                </Button>
                <ConfirmButton
                  variant="ghost"
                  label="Delete"
                  title={`Delete “${p.title.en}”?`}
                  consequence="The post and its web address disappear from the website. To hide it, clear the publish date instead."
                  confirmLabel="Delete post"
                  busy={remove.isPending}
                  onConfirm={() => {
                    remove.mutate(p.id);
                  }}
                />
              </li>
            );
          })}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />

      <Dialog
        open={edit !== null}
        onOpenChange={(o) => {
          if (!o) setEdit(null);
        }}
        title={edit === "new" ? "New journal post" : "Edit post"}
        className="w-[min(96vw,60rem)]"
        footer={
          <Button
            variant="solid"
            loading={save.isPending}
            disabled={save.isPending || !form.title.en || !form.slug}
            onClick={() => {
              save.mutate();
            }}
          >
            {form.publishAt ? "Save and publish" : "Save draft"}
          </Button>
        }
      >
        <div className="flex flex-col gap-5">
          <LocalizedFields
            label="Title"
            value={form.title}
            error={errors["title.en"]}
            onChange={(title) => {
              setForm({
                ...form,
                title,
                slug:
                  edit === "new" && (!form.slug || form.slug === slugify(form.title.en))
                    ? slugify(title.en)
                    : form.slug,
              });
            }}
          />
          <Field label="Web address" hint={`yolmohotel.com/journal/${form.slug || "…"}`} required error={errors.slug}>
            {(p) => (
              <Input
                {...p}
                value={form.slug}
                onChange={(e) => {
                  setForm({ ...form, slug: slugify(e.target.value) });
                }}
              />
            )}
          </Field>
          <LocalizedFields
            label="Summary (shown in lists and search results)"
            value={form.excerpt}
            multiline
            error={errors["excerpt.en"]}
            onChange={(excerpt) => {
              setForm({ ...form, excerpt });
            }}
          />
          <div className="flex flex-col gap-2">
            <span className="text-tea-shade text-sm font-medium">Article (English)</span>
            <TiptapEditor
              label="Article in English"
              lang="en"
              value={form.body.en}
              onChange={(doc) => {
                setForm((f) => ({ ...f, body: { ...f.body, en: doc } }));
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-tea-shade text-sm font-medium">
              Article (नेपाली — optional, English shows if empty)
            </span>
            <TiptapEditor
              label="Article in Nepali"
              lang="ne"
              value={form.body.ne ?? null}
              onChange={(doc) => {
                setForm((f) => ({ ...f, body: { ...f.body, ne: doc } }));
              }}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Author">
              {(p) => (
                <Input
                  {...p}
                  value={form.authorName}
                  onChange={(e) => {
                    setForm({ ...form, authorName: e.target.value });
                  }}
                />
              )}
            </Field>
            <Field label="Publish at (Nepal time)" hint="Empty = draft. A future time schedules it.">
              {(p) => (
                <Input
                  {...p}
                  type="datetime-local"
                  value={form.publishAt}
                  onChange={(e) => {
                    setForm({ ...form, publishAt: e.target.value });
                  }}
                />
              )}
            </Field>
            <FilterSelect
              label="Cover photo"
              value={form.coverMediaId ?? ""}
              onChange={(v) => {
                setForm({ ...form, coverMediaId: v || null });
              }}
              options={[
                { value: "", label: "No cover photo" },
                ...(media.data?.data ?? []).map((m) => ({ value: m.id, label: m.alt.en || m.publicId })),
              ]}
            />
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
