"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { addDays, dateTime, npr, todayNepal } from "@/lib/admin/format";
import {
  AdminPage,
  Card,
  ConfirmButton,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LocalizedFields,
  Loading,
  MoneyField,
  Toggle,
} from "../kit";
import { useMe } from "../shell";
import { MediaPicker } from "./media-picker";

type Exp = S["AdminExperience"];
interface Localized {
  en: string;
  ne?: string;
}
const CATEGORIES = [
  { value: "TEA", label: "Tea" },
  { value: "CHEESE", label: "Cheese" },
  { value: "NATURE", label: "Nature & walks" },
  { value: "CULTURE", label: "Culture" },
] as const;

export function Experiences() {
  const me = useMe();
  const qc = useQueryClient();
  const canEdit = me.can("experiences:manage");
  const q = useQuery({
    queryKey: ["experiences-admin"],
    queryFn: () => call(adminApi().GET("/v1/admin/experiences")),
    enabled: canEdit,
  });
  const [edit, setEdit] = useState<Exp | "new" | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["experiences-admin"] });

  const list = canEdit ? q.data?.data : undefined;
  return (
    <AdminPage
      title="Experiences"
      description="Tastings, walks and visits: what guests read, the price per person, and the bookable sessions."
      actions={
        canEdit && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setEdit("new");
            }}
          >
            New experience
          </Button>
        )
      }
    >
      {canEdit && q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : !list ? (
        <EmptyState title="Your role can't edit experiences. Ask the owner if you need access." />
      ) : (
        list.map((e) => (
          <Card
            key={e.id}
            title={
              <span>
                {e.name.en}{" "}
                <span className="text-cloud-slate text-sm font-normal">
                  · {npr(e.pricePaisa)} per person · up to {e.maxGuests} · {e.durationMin} min
                  {e.isActive ? "" : " · hidden"}
                </span>
              </span>
            }
            actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEdit(e);
                }}
              >
                Edit details
              </Button>
            }
          >
            <MediaPicker
              label={`Photos of ${e.name.en}`}
              selected={e.images.map((i) => i.mediaId)}
              onSave={async (mediaIds) => {
                await call(
                  adminApi().PUT("/v1/admin/experiences/{id}/images", {
                    params: { path: { id: e.id } },
                    body: { mediaIds },
                  }),
                );
                toast.success(`Photos of ${e.name.en} saved`);
                refresh();
              }}
            />
            {me.can("rates:manage") && <Sessions exp={e} />}
          </Card>
        ))
      )}
      {edit !== null && (
        <ExperienceEditor
          exp={edit}
          onClose={() => {
            setEdit(null);
          }}
          onSaved={() => {
            setEdit(null);
            refresh();
          }}
        />
      )}
    </AdminPage>
  );
}

function ExperienceEditor({ exp, onClose, onSaved }: { exp: Exp | "new"; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(
    exp === "new"
      ? {
          slug: "",
          name: { en: "" } as Localized,
          summary: { en: "" },
          body: { en: "" },
          durationMin: 90,
          pricePaisa: 150_000,
          maxGuests: 8,
          category: "TEA" as Exp["category"],
          isHotelRun: true,
          isActive: true,
          sortOrder: 0,
        }
      : {
          slug: exp.slug,
          name: exp.name,
          summary: exp.summary,
          body: exp.body,
          durationMin: exp.durationMin,
          pricePaisa: exp.pricePaisa,
          maxGuests: exp.maxGuests,
          category: exp.category,
          isHotelRun: exp.isHotelRun,
          isActive: exp.isActive,
          sortOrder: exp.sortOrder,
        },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () =>
      exp === "new"
        ? call(adminApi().POST("/v1/admin/experiences", { body: form }))
        : call(
            adminApi().PATCH("/v1/admin/experiences/{id}", {
              params: { path: { id: exp.id } },
              body: form,
            }),
          ),
    onSuccess: (e) => {
      toast.success(`${e.name.en} saved — the website updates within a minute`);
      onSaved();
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={exp === "new" ? "New experience" : `Edit ${exp.name.en}`}
      className="w-[min(96vw,52rem)]"
      footer={
        <Button
          variant="solid"
          loading={save.isPending}
          disabled={save.isPending}
          onClick={() => {
            save.mutate();
          }}
        >
          Save experience
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <LocalizedFields
          label="Name"
          value={form.name}
          error={errors["name.en"]}
          onChange={(name) => {
            setForm({ ...form, name });
          }}
        />
        <Field label="Web address" hint={`yolmohotel.com/experiences/${form.slug || "…"}`} required error={errors.slug}>
          {(p) => (
            <Input
              {...p}
              value={form.slug}
              onChange={(e) => {
                setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
              }}
            />
          )}
        </Field>
        <LocalizedFields
          label="One-line summary"
          value={form.summary}
          multiline
          onChange={(summary) => {
            setForm({ ...form, summary });
          }}
        />
        <LocalizedFields
          label="Full description (times, what's included, what to bring)"
          value={form.body}
          multiline
          onChange={(body) => {
            setForm({ ...form, body });
          }}
        />
        <div className="grid gap-3 sm:grid-cols-4">
          <MoneyField
            label="Price per person"
            value={form.pricePaisa}
            onChange={(v) => {
              setForm({ ...form, pricePaisa: v ?? 0 });
            }}
            error={errors.pricePaisa}
            className="sm:col-span-2"
          />
          <Field label="Minutes" error={errors.durationMin}>
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.durationMin}
                onChange={(e) => {
                  setForm({ ...form, durationMin: Number(e.target.value) });
                }}
              />
            )}
          </Field>
          <Field label="Max guests per booking" error={errors.maxGuests}>
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.maxGuests}
                onChange={(e) => {
                  setForm({ ...form, maxGuests: Number(e.target.value) });
                }}
              />
            )}
          </Field>
          <FilterSelect
            label="Category"
            value={form.category}
            onChange={(category) => {
              setForm({ ...form, category: category as Exp["category"] });
            }}
            options={[...CATEGORIES]}
          />
          <Field label="Order on site">
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.sortOrder}
                onChange={(e) => {
                  setForm({ ...form, sortOrder: Number(e.target.value) });
                }}
              />
            )}
          </Field>
        </div>
        {(
          [
            ["isHotelRun", "Run by the hotel (off = with a partner)"],
            ["isActive", "Shown on the website"],
          ] as const
        ).map(([k, label]) => (
          <div key={k} className="flex items-center justify-between text-sm">
            <span>{label}</span>
            <Toggle
              label={label}
              checked={form[k]}
              onChange={(v) => {
                setForm({ ...form, [k]: v });
              }}
            />
          </div>
        ))}
      </div>
    </Dialog>
  );
}

function Sessions({ exp }: { exp: Exp }) {
  const qc = useQueryClient();
  const from = todayNepal();
  const key = ["slots", exp.id, from];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      call(
        adminApi().GET("/v1/admin/experiences/{id}/slots", {
          params: { path: { id: exp.id }, query: { from, days: 31 } },
        }),
      ),
  });
  const [form, setForm] = useState({
    start: from,
    end: addDays(from, 13),
    times: "10:00, 15:00",
    capacity: exp.maxGuests,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: key });

  const create = useMutation({
    mutationFn: () => {
      const dates: string[] = [];
      for (let d = form.start; d <= form.end && dates.length < 120; d = addDays(d, 1)) {
        if (form.weekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay())) dates.push(d);
      }
      const times = form.times
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      return call(
        adminApi().POST("/v1/admin/experiences/{id}/slots", {
          params: { path: { id: exp.id } },
          body: { dates, times, capacity: form.capacity },
        }),
      );
    },
    onSuccess: (r) => {
      toast.success(`${String(r.created)} sessions added for ${exp.name.en}`);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const update = useMutation({
    mutationFn: (v: { id: string; capacity: number }) =>
      call(
        adminApi().PATCH("/v1/admin/slots/{id}", { params: { path: { id: v.id } }, body: { capacity: v.capacity } }),
      ),
    onSuccess: () => {
      toast.success("Session updated");
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(adminApi().DELETE("/v1/admin/slots/{id}", { params: { path: { id } } })),
    onSuccess: () => {
      toast.success("Session removed");
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <details className="border-hairline rounded border">
      <summary className="min-h-11 cursor-pointer content-center px-3 text-sm font-medium">
        Bookable sessions (next 31 days: {q.data?.length ?? "…"})
      </summary>
      <div className="flex flex-col gap-4 p-3">
        <form
          className="grid items-end gap-3 sm:grid-cols-5"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate();
          }}
        >
          <Field label="From">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.start}
                onChange={(e) => {
                  setForm({ ...form, start: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Until">
            {(p) => (
              <Input
                {...p}
                type="date"
                value={form.end}
                onChange={(e) => {
                  setForm({ ...form, end: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Times (Nepal time)" hint="e.g. 10:00, 15:00">
            {(p) => (
              <Input
                {...p}
                value={form.times}
                onChange={(e) => {
                  setForm({ ...form, times: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Places per session">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={1}
                value={form.capacity}
                onChange={(e) => {
                  setForm({ ...form, capacity: Number(e.target.value) });
                }}
              />
            )}
          </Field>
          <Button type="submit" size="sm" variant="solid" loading={create.isPending} disabled={create.isPending}>
            Add sessions
          </Button>
          <fieldset className="flex flex-wrap gap-3 text-sm sm:col-span-5">
            <legend className="sr-only">Days of the week</legend>
            {DAYS.map((d, i) => (
              <label key={d} className="flex min-h-11 items-center gap-1.5">
                <input
                  type="checkbox"
                  className="accent-tea-shade size-4"
                  checked={form.weekdays.includes(i)}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      weekdays: e.target.checked ? [...form.weekdays, i] : form.weekdays.filter((x) => x !== i),
                    });
                  }}
                />
                {d}
              </label>
            ))}
          </fieldset>
        </form>
        {q.isPending ? (
          <Loading rows={2} />
        ) : (q.data ?? []).length === 0 ? (
          <p className="text-cloud-slate text-sm">
            No sessions in the next 31 days — guests can&apos;t book this online.
          </p>
        ) : (
          <ul className="divide-hairline flex flex-col divide-y text-sm">
            {(q.data ?? []).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-1.5">
                <span className="w-44 tabular-nums">{dateTime(s.startsAt)}</span>
                <span className="text-cloud-slate">{s.booked} booked of</span>
                <Input
                  aria-label={`Places for the session on ${dateTime(s.startsAt)}`}
                  type="number"
                  min={s.booked}
                  defaultValue={s.capacity}
                  className="h-10 w-20"
                  onBlur={(e) => {
                    const v = Number(e.target.value);
                    if (v !== s.capacity) update.mutate({ id: s.id, capacity: v });
                  }}
                />
                {s.booked === 0 && (
                  <ConfirmButton
                    variant="ghost"
                    label="Remove"
                    title="Remove this session?"
                    consequence="Guests won't be able to book it."
                    confirmLabel="Remove session"
                    onConfirm={() => {
                      remove.mutate(s.id);
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}
