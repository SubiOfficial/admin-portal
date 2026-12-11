import { useEffect, useRef, useState, type ReactNode } from "react";
import AppLoader from "./AppLoader";

const E_COMPLETE_AT = 3350;
const SPLASH_DONE_KEY = "aiq_splash_done";

let splashDoneGlobal = false;

export function SplashScreen({ children }: { children: ReactNode }) {
  const [done, setDone] = useState(() => {
    if (splashDoneGlobal) return true;
    if (window.sessionStorage.getItem(SPLASH_DONE_KEY) === "1") { splashDoneGlobal = true; return true; }
    return false;
  });
  const [fadeOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => {
      if (containerRef.current) {
        containerRef.current.querySelectorAll(".aq-trace, .aq-fill, .aq-ai, .aq-letter, .aq-msg").forEach((el) => {
          (el as HTMLElement).style.animationPlayState = "paused";
        });
      }
      splashDoneGlobal = true;
      window.sessionStorage.setItem(SPLASH_DONE_KEY, "1");
      setDone(true);
    }, E_COMPLETE_AT);
    return () => clearTimeout(timer);
  }, [done]);

  if (done) return <>{children}</>;

  return (
    <div ref={containerRef} style={{
      position: "fixed", inset: 0, zIndex: 9999,
      display: "grid", placeItems: "center",
      backgroundColor: "#FFFFFF",
      opacity: fadeOut ? 0 : 1,
      transition: "opacity 600ms ease-out",
    }}>
      <AppLoader theme="light" message="" fullScreen={false} size={360} />
    </div>
  );
}
