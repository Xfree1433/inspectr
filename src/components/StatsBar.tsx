import { useLayoutEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';

// The panels below are position: fixed at a top offset that includes --sh. The
// fixed --sh values in the stylesheets never matched the rendered row (it was
// 9–14px taller at every width, so the list's top edge slid under it). While the
// row is shown we publish its measured height as --sh; the stylesheet values
// remain only as the placeholder height before stats have loaded.
export function StatsBar() {
  const { stats } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const loaded = !!stats;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!loaded || !el) return;
    const root = document.documentElement;
    // Exact (fractional) height: offsetHeight rounds, which left a sub-pixel overlap.
    const publish = () => root.style.setProperty('--sh', `${el.getBoundingClientRect().height}px`);
    publish();
    const ro = new ResizeObserver(publish);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--sh');
    };
  }, [loaded]);

  if (!stats) return <div className="stats" />;

  return (
    <div className="stats" ref={ref}>
      <div className="sc pass" title="Total inspections that passed all checklist items">
        <div className="sl">Passed</div>
        <div className="sv">{stats.passed}</div>
        <div className="sd up">↑ {stats.passedToday} today</div>
      </div>
      <div className="sc fail" title="Inspections with one or more failed checklist items">
        <div className="sl">Failures</div>
        <div className="sv">{stats.failures}</div>
        <div className="sd dn">↑ {stats.failuresToday} today</div>
      </div>
      <div className="sc pend" title="Inspections currently in progress or awaiting review">
        <div className="sl">Pending</div>
        <div className="sv">{stats.pending}</div>
        <div className="sd">Active now</div>
      </div>
      <div className="sc rate" title="Overall pass rate across all completed inspections">
        <div className="sl">Rate</div>
        <div className="sv">{stats.rate}%</div>
        <div className="sd up">↑ 2.1% wk</div>
      </div>
    </div>
  );
}
