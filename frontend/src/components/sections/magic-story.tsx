"use client";

import Image from "next/image";
import { GsapSection, type GsapSceneContext } from "@/components/motion/gsap-section";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Img } from "@/lib/placeholder-images";
import { cn } from "@/lib/utils";

export interface MagicStep {
  title: string;
  body: string;
  image: Img;
}

/**
 * "The Magic of Ilam" — pinned 3-step story on desktop: the photo crossfades as each step scrolls past.
 * Phones and reduced motion get the same content stacked in reading order (no pinning).
 */
const STORY_MEDIA = "(min-width: 1024px)";

function storyScene({ gsap, root, mm }: GsapSceneContext) {
  mm.add(STORY_MEDIA, () => {
    const q = gsap.utils.selector(root);
    const photos = q("[data-step-photo]");
    const steps = q("[data-step]");
    gsap.set(photos.slice(1), { opacity: 0 });
    // The active step is marked with a gold border (data-active), never by dimming text: dimmed text fails contrast.
    const mark = (active: number) => {
      steps.forEach((el, i) => {
        el.toggleAttribute("data-active", i === active);
      });
    };
    mark(0);
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: q("[data-pin]")[0],
        start: "top top",
        end: `+=${String(steps.length * 70)}%`,
        scrub: true,
        pin: true,
        onUpdate: (self) => {
          mark(Math.min(steps.length - 1, Math.floor(self.progress * steps.length)));
        },
      },
    });
    steps.forEach((_, i) => {
      if (i === 0) return;
      tl.to(photos[i - 1] ?? [], { opacity: 0, duration: 1 }, i).to(photos[i] ?? [], { opacity: 1, duration: 1 }, i);
    });
  });
}

export function MagicStory({
  title,
  intro,
  steps,
  cta,
}: {
  title: string;
  intro: string;
  steps: MagicStep[];
  cta?: { href: string; label: string };
}) {
  return (
    <GsapSection
      scene={storyScene}
      media={STORY_MEDIA}
      className="bg-band text-on-band"
      aria-labelledby="magic-title"
    >
      <div data-pin className="container-site section-y grid gap-10 lg:min-h-svh lg:grid-cols-2 lg:items-center">
        <div className="rounded-glass relative aspect-[4/5] overflow-hidden lg:order-2">
          {steps.map((s, i) => (
            <Image
              key={s.title}
              data-step-photo
              src={s.image.url}
              alt={s.image.alt}
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className={cn("object-cover", i > 0 && "max-lg:hidden")}
            />
          ))}
        </div>
        <div className="flex flex-col gap-8">
          <div>
            <h2 id="magic-title" className="text-h2 text-on-band">
              {title}
            </h2>
            <p className="text-lead text-on-band/85 mt-3">{intro}</p>
          </div>
          <ol className="flex flex-col gap-6">
            {steps.map((s) => (
              <li
                key={s.title}
                data-step
                className="border-on-band/25 data-active:border-first-flush border-s-2 ps-5 transition-colors duration-450"
              >
                <h3 className="text-h4 text-on-band">{s.title}</h3>
                <p className="text-on-band/85 mt-2">{s.body}</p>
              </li>
            ))}
          </ol>
          {cta && (
            <Link href={cta.href} className={cn(buttonVariants({ variant: "primary" }), "w-fit")}>
              {cta.label}
            </Link>
          )}
        </div>
      </div>
    </GsapSection>
  );
}
