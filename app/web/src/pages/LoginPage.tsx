import {
  Button,
  Divider,
  Dropdown,
  Option,
  Label,
  Text,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { Shield24Regular } from "@fluentui/react-icons";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { API_PREFIX, getAuthMode, writeDevRole } from "@/lib/api/client";
import { PORTAL_ROLES, ROLE_LABEL, type Role } from "@/lib/auth/roles";

const MS_LOGO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='21' height='21'%3E%3Crect width='10' height='10' fill='%23f25022'/%3E%3Crect x='11' width='10' height='10' fill='%237fba00'/%3E%3Crect y='11' width='10' height='10' fill='%2300a4ef'/%3E%3Crect x='11' y='11' width='10' height='10' fill='%23ffb900'/%3E%3C/svg%3E";

const useStyles = makeStyles({
  page: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100dvh",
    background: "linear-gradient(135deg, #F0F4F8 0%, #E8ECF4 30%, #F5F3FF 60%, #EEF2FF 100%)",
    position: "relative",
    overflow: "hidden",
  },
  backdrop: {
    position: "absolute",
    top: "-20%",
    right: "-10%",
    width: "600px",
    height: "600px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(79,70,229,0.06) 0%, transparent 70%)",
    pointerEvents: "none",
  },
  backdrop2: {
    position: "absolute",
    bottom: "-15%",
    left: "-5%",
    width: "500px",
    height: "500px",
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(16,185,129,0.05) 0%, transparent 70%)",
    pointerEvents: "none",
  },
  card: {
    width: "100%",
    maxWidth: "440px",
    backgroundColor: "rgba(255,255,255,0.95)",
    backdropFilter: "blur(20px)",
    borderRadius: "16px",
    boxShadow: "0 4px 6px -1px rgba(0,0,0,.04), 0 10px 30px -6px rgba(0,0,0,.08), 0 0 0 1px rgba(0,0,0,.03)",
    padding: "44px 40px 36px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "16px",
    boxSizing: "border-box",
    position: "relative",
    zIndex: 1,
  },
  logoSection: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
    marginBottom: "4px",
  },
  title: { textAlign: "center" as const, fontSize: "22px", fontWeight: 700, letterSpacing: "-0.02em", color: "#111827" },
  subtitle: { textAlign: "center" as const, color: "#6B7280", fontSize: "14px", lineHeight: 1.5 },
  msButton: {
    width: "100%",
    height: "48px",
    borderRadius: "10px",
    fontSize: "15px",
    fontWeight: 600,
    boxShadow: "0 1px 3px rgba(0,0,0,.08)",
  },
  msIcon: { width: "20px", height: "20px" },
  security: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    color: "#9CA3AF",
    fontSize: "12px",
  },
  dividerFull: { width: "100%" },
  devSection: {
    width: "100%",
    padding: "16px 18px",
    backgroundColor: "#F9FAFB",
    border: "1px solid #F3F4F6",
    borderRadius: "10px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    boxSizing: "border-box",
  },
  devRow: {
    display: "flex",
    alignItems: "end",
    gap: tokens.spacingHorizontalS,
  },
  devField: { flex: 1 },
  footer: { color: "#9CA3AF", textAlign: "center" as const, fontSize: "12px" },
});

export function LoginPage() {
  const s = useStyles();
  const isDev = getAuthMode() === "dev";
  const [devRole, setDevRole] = useState<Role>("ORG_ADMIN");

  const handleMicrosoftLogin = () => {
    const returnTo = encodeURIComponent("/dashboard");
    window.location.assign(`${API_PREFIX}/web-auth/login?returnTo=${returnTo}`);
  };

  const handleDevLogin = () => {
    writeDevRole(devRole);
    window.location.assign("/dashboard");
  };

  return (
    <div className={s.page}>
      <div className={s.backdrop} />
      <div className={s.backdrop2} />
      <div className={s.card}>
        <div className={s.logoSection}>
          <Logo size={44} />
          <Text className={s.title}>Sign in to AiQMate</Text>
          <Text className={s.subtitle}>
            Manage your organisation's procedures, routines, and operations
          </Text>
        </div>

        <div className={s.dividerFull}><Divider /></div>

        {isDev ? (
          <div className={s.devSection}>
            <Text size={200} weight="semibold">Development sign-in</Text>
            <div className={s.devRow}>
              <div className={s.devField}>
                <Label htmlFor="dev-role" size="small">Role</Label>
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
              <Button appearance="primary" onClick={handleDevLogin}>
                Sign in
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              appearance="primary"
              size="large"
              className={s.msButton}
              icon={<img src={MS_LOGO} alt="" className={s.msIcon} />}
              onClick={handleMicrosoftLogin}
            >
              Continue with Microsoft
            </Button>

            <Text size={200} className={s.security}>
              <Shield24Regular style={{ width: 14, height: 14 }} />
              Protected by Microsoft Entra ID
            </Text>
          </>
        )}

        <Text className={s.footer}>
          For managers, supervisors, and administrators
        </Text>
      </div>
    </div>
  );
}
