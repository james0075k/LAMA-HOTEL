import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { AdminProviders } from "@/components/admin/shell";

export const metadata: Metadata = { title: "Staff sign-in" };

export default function LoginPage() {
  return (
    <AdminProviders withShell={false}>
      <main id="main" className="bg-mist flex min-h-dvh items-center justify-center p-4">
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
    </AdminProviders>
  );
}
