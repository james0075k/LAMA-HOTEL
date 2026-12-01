"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { dateTime } from "@/lib/admin/format";
import { cn } from "@/lib/utils";
import { AdminPage, Card, ConfirmButton, ErrorBox, LocalizedFields, Loading, Toggle, useUrlParams, idOf } from "../kit";
import { Journal } from "./journal";

/** Every text block the website reads (src/app/[locale]/…: block(content, key)). Add here when a page gains one. */
const PAGES: { page: string; label: string; path: string; blocks: { key: string; label: string; long?: boolean }[] }[] =
  [
    {
      page: "home",
      label: "Home",
      path: "/",
      blocks: [
        { key: "hero.title", label: "Headline over the photo" },
        { key: "hero.lead", label: "Line under the headline", long: true },
        { key: "unique.body", label: "What makes Yolmo unique", long: true },
      ],
    },
    {
      page: "tea-lounge",
      label: "Tea lounge",
      path: "/tea-lounge",
      blocks: [
        { key: "intro.title", label: "Headline" },
        { key: "intro.body", label: "Introduction", long: true },
        { key: "season.body", label: "Tea seasons", long: true },
      ],
    },
    {
      page: "dining",
      label: "Dining",
      path: "/dining",
      blocks: [
        { key: "intro.body", label: "Introduction", long: true },
        { key: "vegetarian.body", label: "Vegetarian & dietary needs", long: true },
      ],
    },
    {
      page: "private-dining-events",
      label: "Private dining & events",
      path: "/private-dining-events",
      blocks: [
        { key: "intro.body", label: "Introduction", long: true },
        { key: "capacity.body", label: "Spaces and capacity", long: true },
      ],
    },
    {
      page: "magic-of-ilam",
      label: "Magic of Ilam",
      path: "/magic-of-ilam",
      blocks: [
        { key: "intro.title", label: "Headline" },
        { key: "intro.body", label: "Introduction", long: true },
      ],
    },
    {
      page: "about",
      label: "About",
      path: "/about",
      blocks: [
        { key: "intro.body", label: "Introduction", long: true },
        { key: "story.body", label: "Our story", long: true },
        { key: "name.body", label: "Why “Yolmo”", long: true },
      ],
    },
    {
      page: "getting-here",
      label: "Getting here",
      path: "/getting-here",
      blocks: [
        { key: "intro.body", label: "Introduction", long: true },
        { key: "fly.body", label: "By air", long: true },
        { key: "road.body", label: "By road", long: true },
        { key: "transfer.body", label: "Transfers", long: true },
      ],
    },
    {
      page: "legal-privacy",
      label: "Privacy policy",
      path: "/legal/privacy",
      blocks: [{ key: "body", label: "Full text", long: true }],
    },
    {
      page: "legal-terms",
      label: "Booking terms",
      path: "/legal/terms",
      blocks: [{ key: "body", label: "Full text", long: true }],
    },
    {
      page: "legal-cancellation",
      label: "Cancellation policy",
      path: "/legal/cancellation",
      blocks: [{ key: "body", label: "Full text", long: true }],
    },
  ];

const TABS = [
  { value: "pages", label: "Page text" },
  { value: "faq", label: "FAQ" },
  { value: "journal", label: "Journal" },
] as const;

export function Content() {
  const url = useUrlParams();
  const tab = url.get("tab") || "pages";
  return (
    <AdminPage title="Website content" description="Changes go live on the website within about a minute of saving.">
      <div role="tablist" aria-label="Content" className="border-hairline flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => {
              url.set({ tab: t.value === "pages" ? null : t.value });
            }}
            className={cn(
              "min-h-11 px-4 text-sm",
              tab === t.value ? "border-first-flush text-tea-shade border-b-2 font-medium" : "text-cloud-slate",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel">{tab === "faq" ? <Faqs /> : tab === "journal" ? <Journal /> : <PageText />}</div>
    </AdminPage>
  );
}

function PageText() {
  const url = useUrlParams();
  const current = PAGES.find((p) => p.page === url.get("page")) ?? PAGES[0];
  if (!current) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-[14rem_1fr]">
      <nav aria-label="Pages" className="flex flex-row flex-wrap gap-1 lg:flex-col">
        {PAGES.map((p) => (
          <button
            key={p.page}
            type="button"
            aria-current={p.page === current.page ? "page" : undefined}
            onClick={() => {
              url.set({ page: p.page });
            }}
            className={cn(
              "min-h-11 rounded-[var(--radius-input)] px-3 text-start text-sm",
              p.page === current.page ? "bg-tea-shade text-mist" : "hover:bg-wash",
            )}
          >
            {p.label}
          </button>
        ))}
      </nav>
      <PageBlocks key={current.page} page={current} />
    </div>
  );
}

interface Localized {
  en: string;
  ne?: string;
}
const asLocalized = (v: unknown): Localized => {
  const o = (v ?? {}) as { en?: unknown; ne?: unknown };
  return { en: typeof o.en === "string" ? o.en : "", ...(typeof o.ne === "string" && o.ne ? { ne: o.ne } : {}) };
};

function PageBlocks({ page }: { page: (typeof PAGES)[number] }) {
  const q = useQuery({
    queryKey: ["content", page.page],
    queryFn: () => call(adminApi().GET("/v1/admin/content/{page}", { params: { path: { page: page.page } } })),
  });
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  const existing = new Map(q.data.blocks.map((b) => [b.key, b]));
  return (
    <div className="flex flex-col gap-4">
      <Link href={page.path} target="_blank" className={buttonVariants({ variant: "ghost", size: "sm" }) + " w-fit"}>
        View {page.label} on the website ↗
      </Link>
      {page.blocks.map((b) => (
        <BlockEditor
          key={b.key}
          page={page.page}
          block={b}
          initial={asLocalized(existing.get(b.key)?.value)}
          updatedAt={existing.get(b.key)?.updatedAt ?? null}
        />
      ))}
    </div>
  );
}

function BlockEditor({
  page,
  block,
  initial,
  updatedAt,
}: {
  page: string;
  block: { key: string; label: string; long?: boolean };
  initial: Localized;
  updatedAt: string | null;
}) {
  const qc = useQueryClient();
  const [value, setValue] = useState<Localized>(initial);
  const [error, setError] = useState<string | undefined>();
  const dirty = JSON.stringify(value) !== JSON.stringify(initial);
  const save = useMutation({
    mutationFn: () =>
      call(
        adminApi().PUT("/v1/admin/content/{page}/{key}", {
          params: { path: { page, key: block.key } },
          body: { value },
        }),
      ),
    onSuccess: () => {
      toast.success(`“${block.label}” saved — live within a minute`);
      void qc.invalidateQueries({ queryKey: ["content", page] });
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setError(Object.values(e.failure.fields)[0]);
      toast.error(errorText(e));
    },
  });
  return (
    <Card
      title={block.label}
      actions={
        updatedAt ? (
          <span className="text-cloud-slate text-xs">Last saved {dateTime(updatedAt)}</span>
        ) : (
          <span className="text-cloud-slate text-xs">Not written yet — the site shows a placeholder</span>
        )
      }
    >
      <LocalizedFields
        label={block.label}
        value={value}
        onChange={(v) => {
          setValue(v);
          setError(undefined);
        }}
        multiline={block.long ?? false}
        error={error}
      />
      <Button
        size="sm"
        variant="solid"
        className="w-fit"
        loading={save.isPending}
        disabled={!dirty || save.isPending || !value.en.trim()}
        onClick={() => {
          save.mutate();
        }}
      >
        Save and publish
      </Button>
    </Card>
  );
}

/* ── FAQ ── */

type Faq = S["AdminFaq"];
const emptyFaq = {
  question: { en: "" } as Localized,
  answer: { en: "" } as Localized,
  category: "stay",
  published: true,
};

function Faqs() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["faqs"], queryFn: () => call(adminApi().GET("/v1/admin/faqs")) });
  const [edit, setEdit] = useState<Faq | "new" | null>(null);
  const [form, setForm] = useState(emptyFaq);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["faqs"] });

  const save = useMutation({
    mutationFn: () =>
      edit === "new"
        ? call(adminApi().POST("/v1/admin/faqs", { body: { ...form, sortOrder: (q.data?.data.length ?? 0) * 10 } }))
        : call(adminApi().PATCH("/v1/admin/faqs/{id}", { params: { path: { id: idOf(edit) } }, body: form })),
    onSuccess: () => {
      toast.success("Question saved");
      setEdit(null);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const patch = useMutation({
    mutationFn: (v: { id: string; body: S["FaqUpdate"] }) =>
      call(adminApi().PATCH("/v1/admin/faqs/{id}", { params: { path: { id: v.id } }, body: v.body })),
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(adminApi().DELETE("/v1/admin/faqs/{id}", { params: { path: { id } } })),
    onSuccess: () => {
      toast.success("Question deleted");
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });

  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  const faqs = [...q.data.data].sort((a, b) => a.sortOrder - b.sortOrder);
  // Moving swaps sort orders with the neighbour (renumbered 10, 20, 30… so gaps never run out).
  const move = (i: number, dir: -1 | 1) => {
    const order = faqs.map((f) => f.id);
    const j = i + dir;
    [order[i], order[j]] = [order[j] ?? "", order[i] ?? ""];
    order.forEach((id, k) => {
      const f = faqs.find((x) => x.id === id);
      if (f && f.sortOrder !== (k + 1) * 10) patch.mutate({ id, body: { sortOrder: (k + 1) * 10 } });
    });
  };

  return (
    <Card
      title="Frequently asked questions"
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setForm(emptyFaq);
            setEdit("new");
          }}
        >
          Add question
        </Button>
      }
    >
      <ol className="divide-hairline flex flex-col divide-y">
        {faqs.map((f, i) => (
          <li key={f.id} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Move “${f.question.en}” up`}
                disabled={i === 0 || patch.isPending}
                onClick={() => {
                  move(i, -1);
                }}
              >
                <ArrowUp aria-hidden className="size-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Move “${f.question.en}” down`}
                disabled={i === faqs.length - 1 || patch.isPending}
                onClick={() => {
                  move(i, 1);
                }}
              >
                <ArrowDown aria-hidden className="size-4" />
              </Button>
            </span>
            <span className="min-w-0 flex-1 text-sm">
              {f.question.en}
              <span className="text-cloud-slate block text-xs">
                {f.category}
                {f.answer.en.includes("[[TODO") ? " · answer still a placeholder" : ""}
                {f.question.ne ? "" : " · no Nepali yet"}
              </span>
            </span>
            <Toggle
              label={`Show “${f.question.en}” on the website`}
              checked={f.published}
              onChange={(v) => {
                patch.mutate({ id: f.id, body: { published: v } });
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setForm({ question: f.question, answer: f.answer, category: f.category, published: f.published });
                setEdit(f);
              }}
            >
              Edit
            </Button>
            <ConfirmButton
              variant="ghost"
              label="Delete"
              title="Delete this question?"
              consequence="It disappears from the FAQ page. You can hide it instead (switch it off) to keep the text."
              confirmLabel="Delete question"
              busy={remove.isPending}
              onConfirm={() => {
                remove.mutate(f.id);
              }}
            />
          </li>
        ))}
      </ol>
      <Dialog
        open={edit !== null}
        onOpenChange={(o) => {
          if (!o) setEdit(null);
        }}
        title={edit === "new" ? "Add question" : "Edit question"}
        footer={
          <Button
            variant="solid"
            loading={save.isPending}
            disabled={save.isPending || !form.question.en || !form.answer.en}
            onClick={() => {
              save.mutate();
            }}
          >
            Save question
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <LocalizedFields
            label="Question"
            value={form.question}
            onChange={(question) => {
              setForm({ ...form, question });
            }}
          />
          <LocalizedFields
            label="Answer (start with the direct answer)"
            value={form.answer}
            multiline
            onChange={(answer) => {
              setForm({ ...form, answer });
            }}
          />
          <Field label="Category" hint="e.g. stay, dining, getting-here, experiences">
            {(p) => (
              <Input
                {...p}
                value={form.category}
                onChange={(e) => {
                  setForm({ ...form, category: e.target.value });
                }}
              />
            )}
          </Field>
        </div>
      </Dialog>
    </Card>
  );
}
