"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, call, errorText, type S } from "@/lib/admin/api";
import { day } from "@/lib/admin/format";
import {
  AdminPage,
  Card,
  ConfirmButton,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LoadMore,
  Loading,
  Toggle,
  idOf,
} from "../kit";

type Review = S["AdminReview"];
const SOURCES = ["DIRECT", "GOOGLE", "TRIPADVISOR", "BOOKING", "OTHER"] as const;
const blank = {
  author: "",
  country: "",
  rating: 5,
  title: "",
  body: "",
  source: "DIRECT" as Review["source"],
  published: false,
  stayedAt: "",
};

export function Reviews() {
  const qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: ["reviews-admin"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/reviews", {
          params: { query: { limit: 30, ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const [edit, setEdit] = useState<Review | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["reviews-admin"] });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        author: form.author,
        country: form.country || null,
        rating: form.rating,
        title: form.title || null,
        body: form.body,
        source: form.source,
        published: form.published,
        stayedAt: form.stayedAt || null,
      };
      return edit === "new"
        ? call(adminApi().POST("/v1/admin/reviews", { body }))
        : call(adminApi().PATCH("/v1/admin/reviews/{id}", { params: { path: { id: idOf(edit) } }, body }));
    },
    onSuccess: () => {
      toast.success("Review saved");
      setEdit(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const publish = useMutation({
    mutationFn: (v: { id: string; published: boolean }) =>
      call(
        adminApi().PATCH("/v1/admin/reviews/{id}", {
          params: { path: { id: v.id } },
          body: { published: v.published },
        }),
      ),
    onSuccess: (r) => {
      toast.success(r.published ? `Review by ${r.author} is now on the website` : `Review by ${r.author} hidden`);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(adminApi().DELETE("/v1/admin/reviews/{id}", { params: { path: { id } } })),
    onSuccess: () => {
      toast.success("Review deleted");
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <AdminPage
      title="Reviews"
      description="Only published reviews appear on the website (and count towards the rating search engines see). Never edit what a guest wrote — hide it instead."
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setForm(blank);
            setEdit("new");
          }}
        >
          Add review
        </Button>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No reviews yet." />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Card
                title={
                  <span className="flex items-center gap-1" aria-label={`${String(r.rating)} out of 5`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        aria-hidden
                        className={
                          i < r.rating ? "fill-first-flush text-first-flush size-4" : "text-hairline-strong size-4"
                        }
                      />
                    ))}
                  </span>
                }
                actions={
                  <Toggle
                    label={`Show review by ${r.author} on the website`}
                    checked={r.published}
                    onChange={(v) => {
                      publish.mutate({ id: r.id, published: v });
                    }}
                  />
                }
              >
                {r.title && <p className="font-medium">{r.title}</p>}
                <p className="text-sm whitespace-pre-line">{r.body}</p>
                <p className="text-cloud-slate text-xs">
                  {r.author}
                  {r.country ? `, ${r.country}` : ""} · {r.source.toLowerCase()}
                  {r.stayedAt ? ` · stayed ${day(r.stayedAt)}` : ""}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setForm({
                        author: r.author,
                        country: r.country ?? "",
                        rating: r.rating,
                        title: r.title ?? "",
                        body: r.body,
                        source: r.source,
                        published: r.published,
                        stayedAt: r.stayedAt ?? "",
                      });
                      setEdit(r);
                    }}
                  >
                    Edit
                  </Button>
                  <ConfirmButton
                    variant="ghost"
                    label="Delete"
                    title="Delete this review?"
                    consequence="It's removed for good. To take it off the website, switch it off instead."
                    confirmLabel="Delete review"
                    onConfirm={() => {
                      remove.mutate(r.id);
                    }}
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
      <Dialog
        open={edit !== null}
        onOpenChange={(o) => {
          if (!o) setEdit(null);
        }}
        title={edit === "new" ? "Add a review" : "Edit review"}
        description="Copy reviews word for word from where the guest wrote them."
        footer={
          <Button
            variant="solid"
            loading={save.isPending}
            disabled={save.isPending || !form.author || !form.body}
            onClick={() => {
              save.mutate();
            }}
          >
            Save review
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Guest name" required>
            {(p) => (
              <Input
                {...p}
                value={form.author}
                onChange={(e) => {
                  setForm({ ...form, author: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Country">
            {(p) => (
              <Input
                {...p}
                value={form.country}
                onChange={(e) => {
                  setForm({ ...form, country: e.target.value });
                }}
              />
            )}
          </Field>
          <FilterSelect
            label="Rating"
            value={String(form.rating)}
            onChange={(v) => {
              setForm({ ...form, rating: Number(v) });
            }}
            options={[5, 4, 3, 2, 1].map((n) => ({
              value: String(n),
              label: `${String(n)} star${n === 1 ? "" : "s"}`,
            }))}
          />
          <FilterSelect
            label="Where it was written"
            value={form.source}
            onChange={(v) => {
              setForm({ ...form, source: v as Review["source"] });
            }}
            options={SOURCES.map((s) => ({ value: s, label: s.toLowerCase() }))}
          />
          <Field label="Title" className="sm:col-span-2">
            {(p) => (
              <Input
                {...p}
                value={form.title}
                onChange={(e) => {
                  setForm({ ...form, title: e.target.value });
                }}
              />
            )}
          </Field>
          <label className="text-tea-shade text-sm font-medium sm:col-span-2">
            Review
            <textarea
              rows={5}
              value={form.body}
              onChange={(e) => {
                setForm({ ...form, body: e.target.value });
              }}
              className="rounded-input border-hairline-strong bg-surface text-ink mt-1.5 block w-full border px-4 py-3 font-normal"
            />
          </label>
          <Field label="Stayed on">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.stayedAt}
                onChange={(e) => {
                  setForm({ ...form, stayedAt: e.target.value });
                }}
              />
            )}
          </Field>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span>Show on the website</span>
            <Toggle
              label="Show on the website"
              checked={form.published}
              onChange={(published) => {
                setForm({ ...form, published });
              }}
            />
          </div>
        </div>
      </Dialog>
    </AdminPage>
  );
}
