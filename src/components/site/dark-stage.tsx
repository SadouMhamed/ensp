"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

/**
 * A section whose background fades to black, with soft orange glows (ENSP logo colours),
 * while it sits in the middle of the screen, then back to white when you scroll past it.
 * The colours and glows are in globals.css (.dark-stage).
 */
export function DarkStage({
  className,
  children,
  ...props
}: React.ComponentProps<"section">) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: "top 55%",
      end: "bottom 45%",
      onToggle: (self) => section.toggleAttribute("data-dark", self.isActive),
    });
    return () => {
      trigger.kill();
      section.removeAttribute("data-dark");
    };
  }, []);

  return (
    <section
      ref={ref}
      className={cn("dark-stage relative isolate overflow-hidden", className)}
      {...props}
    >
      <div aria-hidden className="dark-stage-glows">
        <span />
        <span />
        <span />
      </div>
      {children}
    </section>
  );
}
