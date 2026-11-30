import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

// TODO(Phase 6): Dashboard — today's arrivals, occupancy, revenue. See .claude/skills/yolmo-admin-dashboard.
export default function Page() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Dashboard</h1>
      <p className="mt-2 opacity-70">Coming in Phase 6.</p>
    </section>
  );
}
