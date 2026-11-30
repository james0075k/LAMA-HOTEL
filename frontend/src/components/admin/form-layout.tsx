import type { FormHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Admin form: titled sections with a short description column on wide screens, sticky action bar. */
export function FormLayout({
  title,
  description,
  actions,
  children,
  className,
  ...form
}: FormHTMLAttributes<HTMLFormElement> & {
  title: string;
  description?: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <form className={cn("flex flex-col gap-8", className)} noValidate {...form}>
      <header>
        <h1 className="text-h3">{title}</h1>
        {description && <p className="text-cloud-slate mt-1">{description}</p>}
      </header>
      <div className="flex flex-col gap-8">{children}</div>
      <div className="border-hairline bg-mist sticky bottom-0 -mx-6 flex justify-end gap-3 border-t px-6 py-4">
        {actions}
      </div>
    </form>
  );
}

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="border-hairline grid gap-6 border-t pt-6 md:grid-cols-[16rem_1fr]">
      <div>
        <legend className="text-tea-shade font-medium">{title}</legend>
        {description && <p className="text-cloud-slate mt-1 text-sm">{description}</p>}
      </div>
      <div className="flex flex-col gap-5">{children}</div>
    </fieldset>
  );
}
