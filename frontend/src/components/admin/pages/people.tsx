"use client";

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { adminApi, AdminApiError, call, errorText, type S } from "@/lib/admin/api";
import { dateTime } from "@/lib/admin/format";
import {
  AdminPage,
  Card,
  ConfirmButton,
  ErrorBox,
  FilterSelect,
  LoadMore,
  Loading,
  LocalizedFields,
  Toggle,
  useUrlParams,
} from "../kit";
import { useMe } from "../shell";
import { LocationFields, SocialForm } from "./settings-contact";

/* Staff accounts, settings, activity log and "my account" — the owner's corner. */

const ROLES = [
  { value: "FRONT_DESK", label: "Front desk — bookings, guests, dining & events" },
  { value: "CONTENT_EDITOR", label: "Content editor — website text, photos, reviews, experiences" },
  { value: "MANAGER", label: "Manager — everything except staff accounts" },
  { value: "OWNER", label: "Owner — everything" },
] as const;
type Role = (typeof ROLES)[number]["value"];

export function Users() {
  const me = useMe();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["users"], queryFn: () => call(adminApi().GET("/v1/admin/users")) });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", role: "FRONT_DESK" as Role, password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const refresh = () => void qc.invalidateQueries({ queryKey: ["users"] });
  const create = useMutation({
    mutationFn: () => call(adminApi().POST("/v1/admin/users", { body: form })),
    onSuccess: (u) => {
      toast.success(`Account for ${u.name} created — share the temporary password in person`);
      setOpen(false);
      refresh();
    },
    onError: (e) => {
      if (e instanceof AdminApiError) setErrors(e.failure.fields);
      toast.error(errorText(e));
    },
  });
  const update = useMutation({
    mutationFn: (v: { id: string; body: S["UpdateStaffUser"] }) =>
      call(adminApi().PATCH("/v1/admin/users/{id}", { params: { path: { id: v.id } }, body: v.body })),
    onSuccess: (u) => {
      toast.success(`${u.name} updated (signed out everywhere if their access changed)`);
      refresh();
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <AdminPage
      title="Staff accounts"
      description="Give each person their own account. Turning an account off signs them out immediately."
      actions={
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setErrors({});
            setOpen(true);
          }}
        >
          Add staff member
        </Button>
      }
    >
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : (
        <Card>
          <ul className="divide-hairline flex flex-col divide-y text-sm">
            {q.data.data.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="min-w-48 flex-1">
                  <span className="font-medium">{u.name}</span>
                  {u.id === me.id ? " (you)" : ""}
                  <span className="text-cloud-slate block text-xs">
                    {u.email} · {u.twoFactorEnabled ? "two-step on" : "two-step off"} ·{" "}
                    {u.lastLoginAt ? `last in ${dateTime(u.lastLoginAt)}` : "never signed in"}
                  </span>
                </span>
                <FilterSelect
                  label={`Role of ${u.name}`}
                  value={u.role}
                  onChange={(role) => {
                    update.mutate({ id: u.id, body: { role: role as Role } });
                  }}
                  options={ROLES.map((r) => ({ value: r.value, label: r.label.split(" — ")[0] ?? r.value }))}
                />
                <span className="flex items-center gap-2">
                  <span className="text-cloud-slate text-xs">{u.isActive ? "Active" : "Off"}</span>
                  <Toggle
                    label={`${u.name} can sign in`}
                    checked={u.isActive}
                    disabled={u.id === me.id}
                    onChange={(isActive) => {
                      update.mutate({ id: u.id, body: { isActive } });
                    }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Add a staff member"
        description="They sign in with this temporary password and should change it straight away (My account)."
        footer={
          <Button
            variant="solid"
            loading={create.isPending}
            disabled={create.isPending}
            onClick={() => {
              create.mutate();
            }}
          >
            Create account
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Field label="Name" required error={errors.name}>
            {(p) => (
              <Input
                {...p}
                value={form.name}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="Email" required error={errors.email}>
            {(p) => (
              <Input
                {...p}
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                }}
              />
            )}
          </Field>
          <FilterSelect
            label="Role"
            value={form.role}
            onChange={(v) => {
              setForm({ ...form, role: v as Role });
            }}
            options={[...ROLES]}
          />
          <Field
            label="Temporary password"
            hint="At least 12 characters — a short sentence is easiest."
            required
            error={errors.password}
          >
            {(p) => (
              <Input
                {...p}
                type="text"
                autoComplete="off"
                value={form.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                }}
              />
            )}
          </Field>
        </div>
      </Dialog>
    </AdminPage>
  );
}

type Settings = S["Settings"];
type SettingChange =
  | { key: "hotel"; value: Settings["hotel"] }
  | { key: "tax"; value: Settings["tax"] }
  | { key: "booking"; value: Settings["booking"] }
  | { key: "social"; value: Settings["social"] };

export function SettingsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => call(adminApi().GET("/v1/admin/settings")) });
  const save = useMutation({
    mutationFn: (v: SettingChange) =>
      call(adminApi().PUT("/v1/admin/settings/{key}", { params: { path: { key: v.key } }, body: { value: v.value } })),
    onSuccess: (_r, v) => {
      toast.success(
        `${{ hotel: "Hotel details", tax: "Taxes", booking: "Booking rules", social: "Social links" }[v.key]} saved`,
      );
      void qc.invalidateQueries({ queryKey: ["settings"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorBox error={q.error} retry={() => void q.refetch()} />;
  return (
    <AdminPage
      title="Settings"
      description="These change the website and every new booking straight away. Existing bookings keep the prices they were made with."
    >
      <HotelForm
        value={q.data.hotel}
        busy={save.isPending}
        onSave={(value) => {
          save.mutate({ key: "hotel", value });
        }}
      />
      <SocialForm
        value={q.data.social}
        busy={save.isPending}
        onSave={(value) => {
          save.mutate({ key: "social", value });
        }}
      />
      <TaxForm
        value={q.data.tax}
        busy={save.isPending}
        onSave={(value) => {
          save.mutate({ key: "tax", value });
        }}
      />
      <BookingForm
        value={q.data.booking}
        busy={save.isPending}
        onSave={(value) => {
          save.mutate({ key: "booking", value });
        }}
      />
    </AdminPage>
  );
}

function HotelForm({
  value,
  onSave,
  busy,
}: {
  value: Settings["hotel"];
  onSave: (v: Settings["hotel"]) => void;
  busy: boolean;
}) {
  const [v, setV] = useState(value);
  const text = (
    k: "name" | "phone" | "phone2" | "whatsapp" | "email" | "checkInTime" | "checkOutTime",
    label: string,
    hint?: string,
  ) => (
    <Field label={label} hint={hint}>
      {(p) => (
        <Input
          {...p}
          value={v[k]}
          onChange={(e) => {
            setV({ ...v, [k]: e.target.value });
          }}
        />
      )}
    </Field>
  );
  return (
    <Card title="Hotel details, phones and location (shown on the website)">
      <div className="grid gap-3 sm:grid-cols-2">
        {text("name", "Hotel name")}
        {text("email", "Reservations email")}
        {text("phone", "Phone", "With country code, e.g. +977 27 …")}
        {text("phone2", "Second phone (optional)", "Landline or reception mobile")}
        {text("whatsapp", "WhatsApp / Viber number", "With country code")}
        {text("checkInTime", "Check-in from (24h)", "e.g. 14:00 — also the time free cancellation ends")}
        {text("checkOutTime", "Check-out by (24h)")}
      </div>
      <LocalizedFields
        label="Address"
        value={v.address}
        multiline
        onChange={(address) => {
          setV({ ...v, address });
        }}
      />
      <LocationFields
        value={v}
        name={v.name}
        address={v.address.en}
        onChange={(patch) => {
          setV({ ...v, ...patch });
        }}
      />
      <Button
        size="sm"
        variant="solid"
        className="w-fit"
        loading={busy}
        disabled={busy}
        onClick={() => {
          onSave(v);
        }}
      >
        Save hotel details
      </Button>
    </Card>
  );
}

function TaxForm({
  value,
  onSave,
  busy,
}: {
  value: Settings["tax"];
  onSave: (v: Settings["tax"]) => void;
  busy: boolean;
}) {
  const [v, setV] = useState(value);
  return (
    <Card title="Taxes">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="VAT %" hint="Nepal: 13">
          {(p) => (
            <Input
              {...p}
              type="number"
              step="0.5"
              value={v.vatPercent}
              onChange={(e) => {
                setV({ ...v, vatPercent: Number(e.target.value) });
              }}
            />
          )}
        </Field>
        <Field label="Service charge %" hint="Charged before VAT">
          {(p) => (
            <Input
              {...p}
              type="number"
              step="0.5"
              value={v.serviceChargePercent}
              onChange={(e) => {
                setV({ ...v, serviceChargePercent: Number(e.target.value) });
              }}
            />
          )}
        </Field>
      </div>
      <ConfirmButton
        variant="solid"
        label="Save taxes"
        title="Change taxes for all new bookings?"
        consequence={`New bookings will use ${String(v.serviceChargePercent)}% service charge and ${String(v.vatPercent)}% VAT. Existing bookings don't change.`}
        confirmLabel="Save taxes"
        busy={busy}
        onConfirm={() => {
          onSave(v);
        }}
      />
    </Card>
  );
}

function BookingForm({
  value,
  onSave,
  busy,
}: {
  value: Settings["booking"];
  onSave: (v: Settings["booking"]) => void;
  busy: boolean;
}) {
  const [v, setV] = useState(value);
  return (
    <Card title="Online booking rules">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Hold a room while the guest pays (minutes)" hint="5–60">
          {(p) => (
            <Input
              {...p}
              type="number"
              value={v.holdMinutes}
              onChange={(e) => {
                setV({ ...v, holdMinutes: Number(e.target.value) });
              }}
            />
          )}
        </Field>
        <Field label="Most rooms per online booking">
          {(p) => (
            <Input
              {...p}
              type="number"
              value={v.maxRoomsPerBooking}
              onChange={(e) => {
                setV({ ...v, maxRoomsPerBooking: Number(e.target.value) });
              }}
            />
          )}
        </Field>
        <Field label="Children up to age">
          {(p) => (
            <Input
              {...p}
              type="number"
              value={v.childMaxAge}
              onChange={(e) => {
                setV({ ...v, childMaxAge: Number(e.target.value) });
              }}
            />
          )}
        </Field>
      </div>
      <Button
        size="sm"
        variant="solid"
        className="w-fit"
        loading={busy}
        disabled={busy}
        onClick={() => {
          onSave(v);
        }}
      >
        Save booking rules
      </Button>
    </Card>
  );
}

export function Audit() {
  const url = useUrlParams();
  const entity = url.get("entity") || undefined;
  const q = useInfiniteQuery({
    queryKey: ["audit", entity],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      call(
        adminApi().GET("/v1/admin/audit", {
          params: { query: { limit: 50, ...(entity ? { entity } : {}), ...(pageParam ? { cursor: pageParam } : {}) } },
        }),
      ),
    getNextPageParam: (l) => l.nextCursor ?? undefined,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];
  const ENTITIES = [
    "Booking",
    "RatePlan",
    "RoomType",
    "Room",
    "Experience",
    "ExperienceSlot",
    "PromoCode",
    "GiftVoucher",
    "Faq",
    "ContentBlock",
    "Post",
    "Review",
    "Media",
    "User",
    "Setting",
  ];
  return (
    <AdminPage title="Activity log" description="Who changed what, and when. Kept for every change made in admin.">
      <FilterSelect
        label="Show"
        value={url.get("entity")}
        onChange={(v) => {
          url.set({ entity: v });
        }}
        options={[{ value: "", label: "Everything" }, ...ENTITIES.map((e) => ({ value: e, label: e }))]}
      />
      {q.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorBox error={q.error} retry={() => void q.refetch()} />
      ) : (
        <Card>
          <ul className="divide-hairline flex flex-col divide-y text-sm">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-3 py-2">
                <span className="text-cloud-slate w-40 tabular-nums">{dateTime(r.createdAt)}</span>
                <span className="w-40">{r.user?.name ?? "System"}</span>
                <span className="flex-1">
                  {r.action} · {r.entity}{" "}
                  <span className="text-cloud-slate font-mono text-xs">{r.entityId.slice(0, 10)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <LoadMore hasMore={q.hasNextPage} loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()} />
    </AdminPage>
  );
}

export function Account() {
  const me = useMe();
  const qc = useQueryClient();
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [setup, setSetup] = useState<S["TotpSetup"] | null>(null);
  const [code, setCode] = useState("");
  const [disable, setDisable] = useState({ password: "", code: "" });
  const change = useMutation({
    mutationFn: () => call(adminApi().POST("/v1/auth/password", { body: pw })),
    onSuccess: () => {
      toast.success("Password changed — other devices are signed out");
      setPw({ currentPassword: "", newPassword: "" });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const start = useMutation({
    mutationFn: () => call(adminApi().POST("/v1/auth/2fa/setup")),
    onSuccess: setSetup,
    onError: (e) => toast.error(errorText(e)),
  });
  const enable = useMutation({
    mutationFn: () => call(adminApi().POST("/v1/auth/2fa/enable", { body: { code } })),
    onSuccess: () => {
      toast.success("Two-step sign-in is on");
      setSetup(null);
      setCode("");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  const off = useMutation({
    mutationFn: () => call(adminApi().POST("/v1/auth/2fa/disable", { body: disable })),
    onSuccess: () => {
      toast.success("Two-step sign-in is off");
      setDisable({ password: "", code: "" });
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(errorText(e)),
  });
  return (
    <AdminPage title="My account" description={`${me.name} · ${me.email}`}>
      <Card title="Change password">
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            change.mutate();
          }}
        >
          <Field label="Current password">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="current-password"
                value={pw.currentPassword}
                onChange={(e) => {
                  setPw({ ...pw, currentPassword: e.target.value });
                }}
              />
            )}
          </Field>
          <Field label="New password" hint="At least 12 characters — a short sentence is easiest to remember.">
            {(p) => (
              <Input
                {...p}
                type="password"
                autoComplete="new-password"
                value={pw.newPassword}
                onChange={(e) => {
                  setPw({ ...pw, newPassword: e.target.value });
                }}
              />
            )}
          </Field>
          <Button
            type="submit"
            size="sm"
            variant="solid"
            className="w-fit"
            loading={change.isPending}
            disabled={change.isPending || pw.newPassword.length < 12}
          >
            Change password
          </Button>
        </form>
      </Card>
      <Card title="Two-step sign-in">
        {me.twoFactorEnabled ? (
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              off.mutate();
            }}
          >
            <p className="text-sm sm:col-span-3">On. Signing in asks for a code from your authenticator app.</p>
            <Field label="Password">
              {(p) => (
                <Input
                  {...p}
                  type="password"
                  value={disable.password}
                  onChange={(e) => {
                    setDisable({ ...disable, password: e.target.value });
                  }}
                />
              )}
            </Field>
            <Field label="Current 6-digit code">
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  maxLength={6}
                  value={disable.code}
                  onChange={(e) => {
                    setDisable({ ...disable, code: e.target.value.replace(/\D/g, "") });
                  }}
                />
              )}
            </Field>
            <Button type="submit" size="sm" variant="secondary" className="w-fit self-end" loading={off.isPending}>
              Turn off
            </Button>
          </form>
        ) : setup ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              enable.mutate();
            }}
          >
            <ol className="list-decimal ps-5 text-sm">
              <li>Open Google Authenticator, Authy or Microsoft Authenticator and add an account.</li>
              <li>
                Choose “Enter a setup key” and type this key:{" "}
                <code className="bg-wash rounded px-2 py-1 font-mono tracking-wider break-all">{setup.secret}</code>
              </li>
              <li>Type the 6-digit code it shows below.</li>
            </ol>
            <a href={setup.otpauthUrl} className="text-tea-shade w-fit text-sm underline">
              On this device? Open in your authenticator app
            </a>
            <Field label="6-digit code">
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="w-40"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, ""));
                  }}
                />
              )}
            </Field>
            <Button
              type="submit"
              size="sm"
              variant="solid"
              className="w-fit"
              loading={enable.isPending}
              disabled={code.length !== 6 || enable.isPending}
            >
              Turn on
            </Button>
          </form>
        ) : (
          <>
            <p className="text-sm">
              Protect your account with a code from your phone as well as your password. Owners and managers should
              always use it.
            </p>
            <Button
              size="sm"
              variant="solid"
              className="w-fit"
              loading={start.isPending}
              onClick={() => {
                start.mutate();
              }}
            >
              Set up two-step sign-in
            </Button>
          </>
        )}
      </Card>
    </AdminPage>
  );
}
