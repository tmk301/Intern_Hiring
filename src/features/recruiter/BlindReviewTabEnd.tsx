import { useEffect, useRef } from "react";

export function BlindReviewTabEnd({ tab, onVisible }: { tab: number; onVisible: (tab: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onVisible);
  callbackRef.current = onVisible;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) callbackRef.current(tab);
    }, { root: element.closest("[data-review-scroll]") });
    observer.observe(element);
    return () => observer.disconnect();
  }, [tab]);

  return <div ref={ref} className="h-px" aria-hidden="true" />;
}
