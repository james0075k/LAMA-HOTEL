"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { npr } from "@/lib/admin/format";
import {
  AdminPage,
  Card,
  EmptyState,
  ErrorBox,
  FilterSelect,
  LocalizedFields,
  Loading,
  MoneyField,
  StatusBadge,
  Toggle,
} from "../kit";
import { MediaPicker } from "./media-picker";

type RoomType = S["AdminRoomType"];
interface Localized {
  en: string;
  ne?: string;
}
const ROOM_STATUSES = [
  { value: "ACTIVE", label: "In use" },
  { value: "OUT_OF_ORDER", label: "Out of order (not sold)" },
  { value: "RETIRED", label: "Retired" },
] as const;

const blankType = {
  slug: "",
  name: { en: "" } as Localized,
  summary: { en: "" } as Localized,
  description: { en: "" } as Localized,
  sizeM2: 25,
  maxAdults: 2,
  maxChildren: 1,
  bedType: "king",
  view: "garden",
  amenities: [] as string[],
  baseRatePaisa: 1_000_000,
  sortOrder: 0,
  isActive: true,
};

export function Rooms() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["room-types"], queryFn: () => call(adminApi().GET("/v1/admin/room-types")) });
  const [edit, setEdit] = useState<RoomType | "new" | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["room-types"] });

  return (
    <AdminPage
      title="Rooms"
      description="Room types guests book, their base price, photos and the individual room numbers. Prices per date are under Rates."
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setEdit("new");
          }}
        >
          New room type
        </Button>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState
          title="No room types yet."
          action={
            <Button
              size="sm"
              onClick={() => {
                setEdit("new");
              }}
            >
              Add the first room type
            </Button>
          }
        />
      ) : (
        q.data.data.map((t) => (
          <Card
            key={t.id}
            title={
              <span>
                {t.name.en}{" "}
                <span className="text-cloud-slate text-sm font-normal">
                  · from {npr(t.baseRatePaisa)} · sleeps {t.maxAdults}+{t.maxChildren}
                  {t.isActive ? "" : " · hidden"}
                </span>
              </span>
            }
            actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEdit(t);
                }}
              >
                Edit details
              </Button>
            }
          >
            <MediaPicker
              label={`Photos of ${t.name.en}`}
              selected={t.images.map((i) => i.mediaId)}
              onSave={async (mediaIds) => {
                await call(
                  adminApi().PUT("/v1/admin/room-types/{id}/images", {
                    params: { path: { id: t.id } },
                    body: { mediaIds },
                  }),
                );
                toast.success(`Photos of ${t.name.en} saved`);
                refresh();
              }}
            />
            <RoomList type={t} onChange={refresh} />
          </Card>
        ))
      )}
      {edit !== null && (
        <TypeEditor
          type={edit}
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

function TypeEditor({ type, onClose, onSaved }: { type: RoomType | "new"; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(
    type === "new"
      ? blankType
      : {
          slug: type.slug,
          name: type.name,
          summary: type.summary,
          description: type.description,
          sizeM2: type.sizeM2,
          maxAdults: type.maxAdults,
          maxChildren: type.maxChildren,
          bedType: type.bedType,
          view: type.view,
          amenities: type.amenities,
          baseRatePaisa: type.baseRatePaisa,
          sortOrder: type.sortOrder,
          isActive: type.isActive,
        },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () =>
      type === "new"
        ? call(adminApi().POST("/v1/admin/room-types", { body: form }))
        : call(
            adminApi().PATCH("/v1/admin/room-types/{id}", {
              params: { path: { id: type.id } },
              body: form,
            }),
          ),
    onSuccess: (t) => {
      toast.success(`${t.name.en} saved — the website updates within a minute`);
      onSaved();
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  const num = (k: "sizeM2" | "maxAdults" | "maxChildren" | "sortOrder") => (v: string) => {
    setForm({ ...form, [k]: Number(v) });
  };
  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={type === "new" ? "New room type" : `Edit ${type.name.en}`}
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
          Save room type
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
        <Field label="Web address" hint={`yolmohotel.com/rooms/${form.slug || "…"}`} required error={errors.slug}>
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
          error={errors["summary.en"]}
          onChange={(summary) => {
            setForm({ ...form, summary });
          }}
        />
        <LocalizedFields
          label="Description"
          value={form.description}
          multiline
          error={errors["description.en"]}
          onChange={(description) => {
            setForm({ ...form, description });
          }}
        />
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Size (m²)" error={errors.sizeM2}>
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.sizeM2}
                onChange={(e) => {
                  num("sizeM2")(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label="Adults" error={errors.maxAdults}>
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.maxAdults}
                onChange={(e) => {
                  num("maxAdults")(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label="Children" error={errors.maxChildren}>
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.maxChildren}
                onChange={(e) => {
                  num("maxChildren")(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label="Order on site" error={errors.sortOrder}>
            {(p) => (
              <Input
                {...p}
                type="number"
                value={form.sortOrder}
                onChange={(e) => {
                  num("sortOrder")(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label="Bed" error={errors.bedType}>
            {(p) => (
              <Input
                {...p}
                value={form.bedType}
                onChange={(e) => {
                  setForm({ ...form, bedType: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="View" error={errors.view}>
            {(p) => (
              <Input
                {...p}
                value={form.view}
                onChange={(e) => {
                  setForm({ ...form, view: e.target.value });
                }}
              />
            )}
          </Field>
          <Field
            label="Amenities (comma separated keys)"
            className="sm:col-span-2"
            hint="e.g. wifi, kettle, heater, balcony"
          >
            {(p) => (
              <Input
                {...p}
                value={form.amenities.join(", ")}
                onChange={(e) => {
                  setForm({
                    ...form,
                    amenities: e.target.value
                      .split(",")
                      .map((a) => a.trim())
                      .filter(Boolean),
                  });
                }}
              />
            )}
          </Field>
        </div>
        <MoneyField
          label="Base price per night (before service charge and VAT)"
          value={form.baseRatePaisa}
          onChange={(v) => {
            setForm({ ...form, baseRatePaisa: v ?? 0 });
          }}
          error={errors.baseRatePaisa}
        />
        <div className="flex items-center justify-between text-sm">
          <span>Shown on the website and bookable</span>
          <Toggle
            label="Shown on the website"
            checked={form.isActive}
            onChange={(isActive) => {
              setForm({ ...form, isActive });
            }}
          />
        </div>
      </div>
    </Dialog>
  );
}

function RoomList({ type, onChange }: { type: RoomType; onChange: () => void }) {
  const [number, setNumber] = useState("");
  const add = useMutation({
    mutationFn: () =>
      call(adminApi().POST("/v1/admin/rooms", { body: { number, roomTypeId: type.id, status: "ACTIVE" } })),
    onSuccess: () => {
      toast.success(`Room ${number} added`);
      setNumber("");
      onChange();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const update = useMutation({
    mutationFn: (v: { id: string; body: S["RoomUpdate"] }) =>
      call(adminApi().PATCH("/v1/admin/rooms/{id}", { params: { path: { id: v.id } }, body: v.body })),
    onSuccess: () => {
      toast.success("Room updated");
      onChange();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-tea-shade text-sm font-medium">Rooms</h3>
      <ul className="divide-hairline flex flex-col divide-y text-sm">
        {type.rooms.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
            <span className="w-16 font-medium">{r.number}</span>
            <StatusBadge status={r.status} />
            <span className="flex-1">
              <FilterSelect
                label={`Status of room ${r.number}`}
                value={r.status}
                onChange={(status) => {
                  update.mutate({ id: r.id, body: { status: status as "ACTIVE" } });
                }}
                options={[...ROOM_STATUSES]}
              />
            </span>
          </li>
        ))}
      </ul>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (number) add.mutate();
        }}
      >
        <Field label="Add room number">
          {(p) => (
            <Input
              {...p}
              className="w-32"
              value={number}
              onChange={(e) => {
                setNumber(e.target.value);
              }}
            />
          )}
        </Field>
        <Button type="submit" size="sm" variant="secondary" disabled={!number || add.isPending} loading={add.isPending}>
          Add room
        </Button>
      </form>
    </div>
  );
}
