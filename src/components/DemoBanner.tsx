import { useLayoutEffect, useRef, useState } from 'react';

// The app shell (header, search, stats, panels) is position: fixed and offset
// from --st. The banner is pinned above it, and while it is shown we publish its
// measured height as --demo-h, which components.css adds into --st — so
// everything below shifts down by exactly the banner's height (including when the
// text wraps on narrow screens) and snaps back when it is dismissed.
export function DemoBanner() {
  const [dismissed, setDismissed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (dismissed || !el) return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--demo-h', `${el.offsetHeight}px`);
    publish();
    root.classList.add('has-demo-banner');
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.classList.remove('has-demo-banner');
      root.style.removeProperty('--demo-h');
    };
  }, [dismissed]);

  if (dismissed) return null;

  return (
    <div className="demo-banner" ref={ref}>
      <span>You're exploring a live demo of <strong>INSPECTR</strong> — create inspections, log failures, and try all features freely.</span>
      <button className="demo-banner-close" onClick={() => setDismissed(true)} title="Dismiss">
        <svg width="12" height="12" viewBox="0 0 12 12"><line x1="1" y1="1" x2="11" y2="11" stroke="currentColor" strokeWidth="1.8"/><line x1="11" y1="1" x2="1" y2="11" stroke="currentColor" strokeWidth="1.8"/></svg>
      </button>
    </div>
  );
}
