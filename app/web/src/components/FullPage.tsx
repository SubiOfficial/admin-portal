import { Card, Text, makeStyles, tokens } from "@fluentui/react-components";
import type { ReactNode } from "react";
import { Logo } from "./Logo";

const useStyles = makeStyles({
  page: {
    minHeight: "100dvh",
    display: "grid",
    placeItems: "center",
    padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalL}`,
    boxSizing: "border-box",
    backgroundColor: tokens.colorNeutralBackground2,
  },
  column: { width: "100%", maxWidth: "440px", display: "flex", flexDirection: "column", gap: tokens.spacingVerticalXL },
  logo: { display: "flex", justifyContent: "center" },
  card: { padding: tokens.spacingHorizontalXXL, gap: tokens.spacingVerticalM },
  body: {
    color: tokens.colorNeutralForeground2,
    overflowWrap: "anywhere",
    fontFamily: tokens.fontFamilyBase,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
  },
  actions: { display: "flex", flexWrap: "wrap", gap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalS },
});

export function FullPage({
  title,
  children,
  actions,
  icon,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
}) {
  const s = useStyles();
  return (
    <main className={s.page}>
      <div className={s.column}>
        <div className={s.logo}>
          <Logo size={180} withWord={false} />
        </div>
        <Card className={s.card}>
          {icon}
          <Text as="h1" size={500} weight="semibold">
            {title}
          </Text>
          {children && <div className={s.body}>{children}</div>}
          {actions && <div className={s.actions}>{actions}</div>}
        </Card>
      </div>
    </main>
  );
}

export function FullPageSpinner({ label = "Loading AiQMate…" }: { label?: string }) {
  return (
    <div style={{
      minHeight: "100dvh", display: "grid", placeItems: "center",
      backgroundColor: "#FFFFFF",
    }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "20px" }}>
        <style>{`
          .ld{width:260px;height:auto;overflow:visible;display:block}
          .ld .g{fill:#3f9a1f}.ld .c,.ld .t{fill:#00b4bc}.ld .i{fill:#0c1a1d}
          .ld .g,.ld .c,.ld .t,.ld .i{transform-box:fill-box;transform-origin:center}
          .ld.wm{width:260px}
          .wm .lt{fill:#00b4bc;font:300 74px Montserrat,'Segoe UI',sans-serif;transform-box:fill-box;transform-origin:center}
          .w7{--speed:5s}
          .w7 .g,.w7 .c,.w7 .t,.w7 .i,.w7 .lt{animation:w7 var(--speed) cubic-bezier(.45,0,.25,1) infinite}
          .w7 .lt{animation-delay:calc(var(--k)*.12s);animation-fill-mode:backwards}
          .w7 .g{--x:-120px;--y:-60px;--r:-40deg}
          .w7 .c{--x:60px;--y:120px;--r:35deg}
          .w7 .t{--x:140px;--y:100px;--r:90deg}
          .w7 .i{--x:0px;--y:-160px;--r:180deg}
          @keyframes w7{0%,100%{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}40%,75%{transform:none;opacity:1}}
        `}</style>
        <svg className="ld wm w7" viewBox="120 0 770 560" role="img" aria-label={label}>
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
        {label && <span style={{ fontSize: "14px", color: "#6B7280", fontFamily: "'IBM Plex Sans', -apple-system, sans-serif" }}>{label}</span>}
      </div>
    </div>
  );
}
