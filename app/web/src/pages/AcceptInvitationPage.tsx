import { useState } from "react";
import { Spinner } from "@fluentui/react-components";
import { useValidateInvitation, useAcceptInvitation } from "@/lib/api/invitations";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78",
  teal: "#1A5C57", tealLight: "#E9F5F4",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  border: "#E6E5E1", divider: "#EFEEEA", warmBg: "#F9F8F5",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

export function AcceptInvitationPage() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const validation = useValidateInvitation(token);
  const accept = useAcceptInvitation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    if (!token) return;
    if (!firstName.trim()) { setError("First name is required."); return; }
    setError(null);
    try {
      await accept.mutateAsync({ token, firstName: firstName.trim(), lastName: lastName.trim() });
      setAccepted(true);
    } catch (e: any) {
      setError(e?.message ?? "Failed to accept invitation.");
    }
  };

  if (!token) {
    return <CenterCard><ErrorState message="Invalid invitation link. No token provided." /></CenterCard>;
  }

  if (validation.isLoading) {
    return <CenterCard><Spinner size="large" label="Validating invitation..." /></CenterCard>;
  }

  if (validation.isError) {
    const msg = (validation.error as any)?.message ?? "This invitation is invalid or has expired.";
    return <CenterCard><ErrorState message={msg} /></CenterCard>;
  }

  if (accepted) {
    return (
      <CenterCard>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: "64px", height: "64px", borderRadius: "50%", backgroundColor: T.greenTint, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={T.green} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
          </div>
          <h2 style={{ margin: "0 0 8px", fontSize: "22px", fontWeight: 700, color: T.text, fontFamily: T.font }}>Welcome aboard!</h2>
          <p style={{ margin: "0 0 24px", fontSize: "15px", color: T.textMuted, fontFamily: T.font }}>
            Your account has been activated as a {validation.data?.role} at {validation.data?.orgName}.
          </p>
          <a href="/api/v1/web-auth/login" style={{
            display: "inline-block", padding: "12px 32px", backgroundColor: T.teal, color: "#fff",
            borderRadius: "8px", fontSize: "15px", fontWeight: 600, textDecoration: "none", fontFamily: T.font,
          }}>
            Sign in now
          </a>
        </div>
      </CenterCard>
    );
  }

  const data = validation.data!;

  return (
    <CenterCard>
      {/* Logo */}
      <div style={{ textAlign: "center", marginBottom: "24px" }}>
        <svg width="48" height="48" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
          <polygon points="30,2 55,17 55,43 30,58 5,43 5,17" fill="none" stroke="#5BB517" strokeWidth="3"/>
          <polygon points="30,10 48,20 48,40 30,50 12,40 12,20" fill="none" stroke="#00D4D4" strokeWidth="2"/>
          <text x="30" y="38" textAnchor="middle" fill={T.teal} fontSize="18" fontWeight="700" fontFamily="Arial">A</text>
        </svg>
      </div>

      <h2 style={{ margin: "0 0 4px", fontSize: "22px", fontWeight: 700, color: T.text, fontFamily: T.font, textAlign: "center" }}>
        You're invited!
      </h2>
      <p style={{ margin: "0 0 24px", fontSize: "14px", color: T.textMuted, fontFamily: T.font, textAlign: "center" }}>
        {data.invitedByName ?? "An administrator"} invited you to join <strong>{data.orgName}</strong> as a <strong>{data.role}</strong>.
      </p>

      {/* Assigned permissions */}
      {data.menuPermissions.length > 0 && (
        <div style={{ marginBottom: "20px", padding: "12px 16px", backgroundColor: T.tealLight, borderRadius: "8px", borderLeft: `3px solid ${T.teal}` }}>
          <div style={{ fontSize: "12px", fontWeight: 600, color: T.teal, marginBottom: "6px", fontFamily: T.font }}>Your assigned access</div>
          <div style={{ fontSize: "13px", color: T.textSec, fontFamily: T.font }}>{data.menuPermissions.join(" · ")}</div>
        </div>
      )}

      {/* Name fields */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: T.textSec, marginBottom: "6px", fontFamily: T.font }}>First Name *</label>
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="John"
            style={{ width: "100%", padding: "10px 14px", border: `1px solid ${T.border}`, borderRadius: "8px", fontSize: "14px", fontFamily: T.font, outline: "none", boxSizing: "border-box" }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: T.textSec, marginBottom: "6px", fontFamily: T.font }}>Last Name</label>
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Doe"
            style={{ width: "100%", padding: "10px 14px", border: `1px solid ${T.border}`, borderRadius: "8px", fontSize: "14px", fontFamily: T.font, outline: "none", boxSizing: "border-box" }}
          />
        </div>
      </div>

      {error && (
        <div style={{ padding: "10px 14px", backgroundColor: T.redTint, borderRadius: "8px", marginBottom: "16px", fontSize: "13px", color: T.red, fontFamily: T.font }}>{error}</div>
      )}

      {/* Expiry notice */}
      <div style={{ fontSize: "12px", color: T.textMuted, marginBottom: "20px", fontFamily: T.font }}>
        This invitation expires on {new Date(data.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
      </div>

      <button onClick={handleAccept} disabled={accept.isPending} style={{
        width: "100%", padding: "12px", border: "none", borderRadius: "8px",
        backgroundColor: T.teal, color: "#fff", fontSize: "15px", fontWeight: 600,
        cursor: accept.isPending ? "not-allowed" : "pointer", fontFamily: T.font,
        opacity: accept.isPending ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
      }}>
        {accept.isPending && <Spinner size="tiny" />}
        Accept Invitation
      </button>
    </CenterCard>
  );
}

function CenterCard({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#F4F3F0", padding: "20px", fontFamily: T.font }}>
      <div style={{ width: "460px", maxWidth: "100%", backgroundColor: "#fff", borderRadius: "14px", padding: "36px", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
        {children}
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ width: "64px", height: "64px", borderRadius: "50%", backgroundColor: T.redTint, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={T.red} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
      </div>
      <h2 style={{ margin: "0 0 8px", fontSize: "20px", fontWeight: 700, color: T.text, fontFamily: T.font }}>Invitation unavailable</h2>
      <p style={{ margin: "0 0 24px", fontSize: "14px", color: T.textMuted, fontFamily: T.font }}>{message}</p>
      <a href="/login" style={{ display: "inline-block", padding: "10px 24px", backgroundColor: T.teal, color: "#fff", borderRadius: "8px", fontSize: "14px", fontWeight: 600, textDecoration: "none", fontFamily: T.font }}>
        Go to sign in
      </a>
    </div>
  );
}
