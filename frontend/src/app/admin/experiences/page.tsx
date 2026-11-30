import type { Metadata } from "next";

export const metadata: Metadata = { title: "Experiences & slots" };

// TODO(Phase 6): Experiences & slots. See .claude/skills/yolmo-admin-dashboard.
export default function Page() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Experiences & slots</h1>
      <p className="mt-2 opacity-70">Coming in Phase 6.</p>
    </section>
  );
}
