import { useState } from "react";
import { Dropdown, Option, Label, tokens } from "@fluentui/react-components";
import { API_PREFIX, getAuthMode, writeDevRole } from "@/lib/api/client";
import { PORTAL_ROLES, ROLE_LABEL, type Role } from "@/lib/auth/roles";

export function LoginPage() {
  const isDev = getAuthMode() === "dev";
  const [devRole, setDevRole] = useState<Role>("ORG_ADMIN");
  const [signing, setSigning] = useState(false);

  const handleMicrosoftLogin = () => {
    setSigning(true);
    const returnTo = encodeURIComponent("/dashboard");
    window.location.assign(`${API_PREFIX}/web-auth/login?returnTo=${returnTo}`);
  };

  const handleDevLogin = () => {
    writeDevRole(devRole);
    window.location.assign("/dashboard");
  };

  return (
    <div style={styles.page}>
      <main style={styles.screen}>
        {/* Hero: logo + tagline */}
        <section style={styles.hero}>
          <img
            src="/splash-lockup.png"
            alt="AiQMate - Intelligent Quality Management"
            style={styles.logo}
            draggable={false}
          />
        </section>

        {/* Actions: bottom block */}
        <section style={styles.actions}>
          {isDev ? (
            <div style={styles.devSection}>
              <div style={styles.devRow}>
                <div style={{ flex: 1 }}>
                  <Label htmlFor="dev-role" size="small" style={{ color: "#B4BCC4" }}>Role</Label>
                  <Dropdown
                    id="dev-role"
                    value={ROLE_LABEL[devRole]}
                    selectedOptions={[devRole]}
                    onOptionSelect={(_, data) => {
                      if (data.optionValue) setDevRole(data.optionValue as Role);
                    }}
                  >
                    {PORTAL_ROLES.map((r) => (
                      <Option key={r} value={r}>{ROLE_LABEL[r]}</Option>
                    ))}
                  </Dropdown>
                </div>
                <button
                  type="button"
                  style={styles.msButton}
                  onClick={handleDevLogin}
                >
                  Sign in as Dev
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                style={styles.msButton}
                onClick={handleMicrosoftLogin}
                disabled={signing}
                onMouseEnter={(e) => { if (!signing) (e.currentTarget.style.backgroundColor = "#F1F3F5"); }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "#FFFFFF"; }}
                onMouseDown={(e) => { e.currentTarget.style.transform = "scale(0.99)"; }}
                onMouseUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
              >
                <svg viewBox="0 0 21 21" aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0 }}>
                  <rect x="0" y="0" width="10" height="10" fill="#F25022" />
                  <rect x="11" y="0" width="10" height="10" fill="#7FBA00" />
                  <rect x="0" y="11" width="10" height="10" fill="#00A4EF" />
                  <rect x="11" y="11" width="10" height="10" fill="#FFB900" />
                </svg>
                {signing ? "Signing in…" : "Sign in with Microsoft"}
              </button>

              <p style={styles.helper}>Use your organization's Microsoft account</p>

              <div style={styles.infoCard}>
                <div style={styles.iconBox}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
                  </svg>
                </div>
                <div>
                  <p style={styles.infoTitle}>First time here?</p>
                  <p style={styles.infoBody}>
                    Sign in with the work account your administrator invited. The invitation is in your email.
                  </p>
                </div>
              </div>
            </>
          )}
        </section>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        @media (max-width: 440px) {
          .login-screen {
            max-width: none !important;
            height: 100vh !important;
            min-height: 0 !important;
            border-radius: 0 !important;
            border: none !important;
          }
          .login-page { padding: 0 !important; }
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "100vh",
    padding: 24,
    background: "radial-gradient(ellipse at center, #031C1C 0%, #000B0B 70%)",
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    WebkitFontSmoothing: "antialiased",
    boxSizing: "border-box",
  },
  screen: {
    width: "100%",
    maxWidth: 440,
    height: "min(680px, calc(100vh - 48px))",
    minHeight: 560,
    background: "#001515",
    border: "1px solid #12302F",
    borderRadius: 32,
    boxShadow: "0 30px 80px rgba(0,0,0,0.55), 0 0 0 6px rgba(255,255,255,0.02)",
    display: "flex",
    flexDirection: "column",
    padding: "0 24px 28px",
    overflow: "hidden",
    boxSizing: "border-box",
  },
  hero: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 40,
  },
  logo: {
    width: 420,
    height: "auto",
    userSelect: "none",
  },
  tagline: {
    marginTop: 20,
    marginBottom: 0,
    fontSize: 14,
    fontWeight: 400,
    color: "#B4BCC4",
    letterSpacing: "0.1px",
    textAlign: "center",
  },
  actions: {
    display: "flex",
    flexDirection: "column",
  },
  msButton: {
    width: "100%",
    height: 52,
    backgroundColor: "#FFFFFF",
    color: "#111827",
    border: "none",
    borderRadius: 12,
    fontSize: 16,
    fontWeight: 600,
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    transition: "background 0.15s ease, transform 0.1s ease",
  },
  helper: {
    marginTop: 14,
    marginBottom: 0,
    fontSize: 13.5,
    fontWeight: 400,
    color: "#8B939E",
    textAlign: "center",
  },
  infoCard: {
    marginTop: 20,
    marginBottom: 6,
    display: "flex",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#151C22",
    border: "1px solid #2A323A",
    borderRadius: 12,
    padding: "14px 14px",
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#1E252C",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 2,
  },
  infoTitle: {
    margin: "0 0 4px 0",
    fontSize: 15,
    fontWeight: 700,
    color: "#FFFFFF",
  },
  infoBody: {
    margin: 0,
    fontSize: 13.5,
    fontWeight: 400,
    color: "#9AA2AD",
    lineHeight: 1.4,
  },
  devSection: {
    padding: "16px 0",
  },
  devRow: {
    display: "flex",
    alignItems: "flex-end",
    gap: 8,
  },
};
