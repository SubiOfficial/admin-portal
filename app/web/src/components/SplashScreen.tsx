import { useEffect, useState, type ReactNode } from "react";

const ANIMATION_DURATION = 5000;
const FADE_DURATION = 600;
const SPLASH_DONE_KEY = "aiq_splash_v2";

let splashDoneGlobal = false;

export function SplashScreen({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<"playing" | "fading" | "done">(() => {
    if (splashDoneGlobal) return "done";
    if (window.sessionStorage.getItem(SPLASH_DONE_KEY) === "1") { splashDoneGlobal = true; return "done"; }
    return "playing";
  });

  useEffect(() => {
    if (phase === "done") return;
    if (phase === "playing") {
      const t = setTimeout(() => setPhase("fading"), ANIMATION_DURATION);
      return () => clearTimeout(t);
    }
    if (phase === "fading") {
      const t = setTimeout(() => {
        splashDoneGlobal = true;
        window.sessionStorage.setItem(SPLASH_DONE_KEY, "1");
        setPhase("done");
      }, FADE_DURATION);
      return () => clearTimeout(t);
    }
  }, [phase]);

  if (phase === "done") return <>{children}</>;

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      display: "grid", placeItems: "center",
      backgroundColor: "#FFFFFF",
      opacity: phase === "fading" ? 0 : 1,
      transition: `opacity ${FADE_DURATION}ms ease-out`,
    }}>
      <AiQMateScatterLoader />
    </div>
  );
}

function AiQMateScatterLoader() {
  return (
    <>
      <style>{`
        .ld{width:280px;height:auto;overflow:visible;display:block}
        .ld .g{fill:#3f9a1f}.ld .c,.ld .t{fill:#00b4bc}.ld .i{fill:#0c1a1d}
        .ld .g,.ld .c,.ld .t,.ld .i{transform-box:fill-box;transform-origin:center}
        .ld.wm{width:280px}
        .wm .lt{fill:#00b4bc;font:300 74px Montserrat,'Segoe UI',sans-serif;transform-box:fill-box;transform-origin:center}
        .w7{--speed:5s}
        .w7 .g,.w7 .c,.w7 .t,.w7 .i,.w7 .lt{animation:w7 var(--speed) cubic-bezier(.45,0,.25,1) forwards}
        .w7 .lt{animation-delay:calc(var(--k)*.12s);animation-fill-mode:both}
        .w7 .g{--x:-120px;--y:-60px;--r:-40deg}
        .w7 .c{--x:60px;--y:120px;--r:35deg}
        .w7 .t{--x:140px;--y:100px;--r:90deg}
        .w7 .i{--x:0px;--y:-160px;--r:180deg}
        @keyframes w7{0%{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}40%,100%{transform:none;opacity:1}}
      `}</style>
      <svg className="ld wm w7" viewBox="120 0 770 560" role="img" aria-label="Loading AiQMate">
        <polygon className="g" points="347,13 135,135 135,383 347,505 347,381 242,321 242,197 347,137" />
        <polygon className="c" points="365,58 572,178 572,425 365,545 365,421 466,363 466,239 365,181" />
        <polygon className="t" points="585,330 665,376 665,467 585,421" />
        <g className="i">
          <circle cx="350" cy="243" r="15" />
          <path d="M332 268h31v47q0 6 7 7v5h-44v-5q7-1 7-7v-37q0-4-5-5z" />
        </g>
        <text className="lt" style={{ "--k": 0, "--x": "-40px", "--y": "-140px", "--r": "-60deg" } as React.CSSProperties} x="597" y="320">M</text>
        <text className="lt" style={{ "--k": 1, "--x": "60px", "--y": "150px", "--r": "45deg" } as React.CSSProperties} x="683" y="320">A</text>
        <text className="lt" style={{ "--k": 2, "--x": "-30px", "--y": "160px", "--r": "-90deg" } as React.CSSProperties} x="748" y="320">T</text>
        <text className="lt" style={{ "--k": 3, "--x": "120px", "--y": "-120px", "--r": "70deg" } as React.CSSProperties} x="815" y="320">E</text>
      </svg>
    </>
  );
}
