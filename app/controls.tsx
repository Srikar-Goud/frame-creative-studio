import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { remaining } from "./ux";
export function Grow(props: React.ComponentPropsWithoutRef<"textarea">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    function size() {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + 2 + "px";
    }
    size();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width !== el.clientWidth) {
        width = el.clientWidth;
        size();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [props.value]);
  return <textarea {...props} ref={ref} rows={3} />;
}
export function Retry({ until }: { until: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    tick(Date.now());
    const timer = setInterval(() => {
      tick(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [until]);
  const seconds = remaining(until, now);
  return until ? (
    <span role="timer">
      {seconds ? " Retry in " + seconds + "s." : " Ready to retry."}
    </span>
  ) : null;
}
