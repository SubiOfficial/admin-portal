import { useState } from "react";
import { Text, Spinner } from "@fluentui/react-components";
import { useCreateInvitation } from "@/lib/api/invitations";

const T = {
  text: "#1A1D23", textSec: "#3A3F4A", textMuted: "#6B6F78",
  teal: "#1A5C57", tealLight: "#E9F5F4",
  green: "#2D7A3E", greenTint: "#EAF5EC",
  red: "#B42335", redTint: "#FCEDEE",
  border: "#E6E5E1", divider: "#EFEEEA", warmBg: "#F9F8F5",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const MENU_SECTIONS = [
  {
    title: "Main",
    items: [
      { key: "dashboard", label: "Dashboard" },
    ],
  },
  {
    title: "Work",
    items: [
      { key: "work-procedures", label: "Procedures" },
      { key: "work-routines", label: "Routines" },
      { key: "work-inspections", label: "Inspections" },
      { key: "work-audits", label: "Audits" },
      { key: "work-bdas", label: "BDAs" },
      { key: "work-guides", label: "Guides" },
    ],
  },
  {
    title: "Insights",
    items: [
      { key: "trail", label: "Activity Trail" },
    ],
  },
  {
    title: "Administration",
    items: [
      { key: "users", label: "Users" },
      { key: "billing", label: "Billing" },
      { key: "approvals", label: "Approvals" },
      { key: "configuration", label: "Configuration" },
      { key: "settings", label: "Settings" },
    ],
  },
];

const ALL_MENU_KEYS = MENU_SECTIONS.flatMap((s) => s.items.map((i) => i.key));

const EXPIRY_OPTIONS = [
  { value: "1d", label: "1 day" },
  { value: "3d", label: "3 days" },
  { value: "7d", label: "7 days" },
  { value: "14d", label: "14 days" },
  { value: "30d", label: "30 days" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function InviteUserModal({ open, onClose, onSuccess }: Props) {
  const [email, setEmail] = useState("");
  const [role] = useState("SUPERVISOR");
  const [menuPerms, setMenuPerms] = useState<string[]>(["dashboard"]);
  const [expiryDays, setExpiryDays] = useState("7d");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const createInvitation = useCreateInvitation();

  if (!open) return null;

  const toggleMenu = (key: string) => {
    setMenuPerms((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);
  };
  const selectAll = () => setMenuPerms([...ALL_MENU_KEYS]);
  const clearAll = () => setMenuPerms([]);

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);
    if (!email || !email.includes("@")) { setError("Enter a valid email address."); return; }
    if (menuPerms.length === 0) { setError("Select at least one menu."); return; }

    try {
      const result = await createInvitation.mutateAsync({ email, role, menuPermissions: menuPerms, expiryDays, message: message || undefined });
      if (result.emailSent) {
        setSuccess(`Invitation sent to ${email}`);
        setTimeout(() => { onSuccess(); handleClose(); }, 1500);
      } else {
        setSuccess(`Invitation created for ${email} (email delivery: ${result.emailError || "SMTP not configured"})`);
        setTimeout(() => { onSuccess(); handleClose(); }, 2500);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to create invitation.");
    }
  };

  const handleClose = () => {
    setEmail("");
    setMenuPerms(["dashboard"]);
    setExpiryDays("7d");
    setMessage("");
    setError(null);
    setSuccess(null);
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      <div onClick={handleClose} style={{
        position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.4)", zIndex: 1000,
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "20px",
      }}>
        {/* Modal */}
        <div onClick={(e) => e.stopPropagation()} style={{
          backgroundColor: "#fff", borderRadius: "14px", width: "540px", maxHeight: "90vh",
          overflow: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)", fontFamily: T.font,
          position: "relative",
        }}>
          {/* Header */}
          <div style={{ padding: "24px 28px 16px", borderBottom: `1px solid ${T.divider}` }}>
            <Text style={{ fontSize: "20px", fontWeight: 700, color: T.text, fontFamily: T.font }}>Invite User</Text>
            <div style={{ fontSize: "13px", color: T.textMuted, marginTop: "4px" }}>
              Send an invitation to join your organisation
            </div>
          </div>

          <div style={{ padding: "20px 28px" }}>
            {/* Email */}
            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: T.textSec, marginBottom: "6px", fontFamily: T.font }}>
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@company.com"
                style={{
                  width: "100%", padding: "10px 14px", border: `1px solid ${T.border}`, borderRadius: "8px",
                  fontSize: "14px", fontFamily: T.font, outline: "none", boxSizing: "border-box",
                }}
              />
            </div>

            {/* Role */}
            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: T.textSec, marginBottom: "6px", fontFamily: T.font }}>
                Role
              </label>
              <div style={{
                padding: "10px 14px", border: `1px solid ${T.border}`, borderRadius: "8px",
                backgroundColor: T.warmBg, fontSize: "14px", color: T.text, fontFamily: T.font,
              }}>
                Supervisor
              </div>
            </div>

            {/* Menu Access */}
            <div style={{ marginBottom: "18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: T.textSec, fontFamily: T.font }}>
                  Menu Access *
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={selectAll} style={{ fontSize: "12px", color: T.teal, background: "none", border: "none", cursor: "pointer", fontWeight: 600, fontFamily: T.font }}>
                    Select All
                  </button>
                  <span style={{ color: T.border }}>|</span>
                  <button onClick={clearAll} style={{ fontSize: "12px", color: T.textMuted, background: "none", border: "none", cursor: "pointer", fontWeight: 600, fontFamily: T.font }}>
                    Clear All
                  </button>
                </div>
              </div>
              <div style={{ border: `1px solid ${T.border}`, borderRadius: "8px", maxHeight: "260px", overflow: "auto" }}>
                {MENU_SECTIONS.map((section, si) => (
                  <div key={section.title}>
                    {/* Section header */}
                    <div style={{
                      padding: "8px 14px 4px", fontSize: "11px", fontWeight: 700,
                      color: T.textMuted, textTransform: "uppercase", letterSpacing: "0.06em",
                      backgroundColor: "#FAFAF8", borderTop: si > 0 ? `1px solid ${T.divider}` : "none",
                      position: "sticky", top: 0, zIndex: 1,
                    }}>
                      {section.title}
                    </div>
                    {section.items.map((m) => {
                      const checked = menuPerms.includes(m.key);
                      return (
                        <label key={m.key} style={{
                          display: "flex", alignItems: "center", gap: "10px", padding: "7px 14px 7px 20px",
                          cursor: "pointer", fontSize: "14px", color: T.text, fontFamily: T.font,
                          backgroundColor: checked ? T.tealLight : "transparent",
                          transition: "background-color 100ms",
                        }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMenu(m.key)}
                            style={{ width: "16px", height: "16px", accentColor: T.teal, cursor: "pointer" }}
                          />
                          {m.label}
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div style={{ fontSize: "12px", color: T.textMuted, marginTop: "4px" }}>
                {menuPerms.length} of {ALL_MENU_KEYS.length} menus selected
              </div>
            </div>

            {/* Expiry */}
            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: T.textSec, marginBottom: "6px", fontFamily: T.font }}>
                Invitation Expiry
              </label>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {EXPIRY_OPTIONS.map((opt) => (
                  <button key={opt.value} onClick={() => setExpiryDays(opt.value)} style={{
                    padding: "7px 14px", border: `1px solid ${expiryDays === opt.value ? T.teal : T.border}`,
                    borderRadius: "6px", backgroundColor: expiryDays === opt.value ? T.tealLight : "#fff",
                    color: expiryDays === opt.value ? T.teal : T.textSec, fontSize: "13px", fontWeight: 500,
                    cursor: "pointer", fontFamily: T.font, transition: "all 150ms",
                  }}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Message */}
            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "13px", fontWeight: 600, color: T.textSec, marginBottom: "6px", fontFamily: T.font }}>
                Personal Message <span style={{ fontWeight: 400, color: T.textMuted }}>(optional)</span>
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Welcome to the team! We're excited to have you on board."
                rows={3}
                style={{
                  width: "100%", padding: "10px 14px", border: `1px solid ${T.border}`, borderRadius: "8px",
                  fontSize: "14px", fontFamily: T.font, outline: "none", resize: "vertical", boxSizing: "border-box",
                }}
              />
            </div>

            {/* Error */}
            {error && (
              <div style={{ padding: "10px 14px", backgroundColor: T.redTint, borderRadius: "8px", marginBottom: "16px", fontSize: "13px", color: T.red, fontFamily: T.font }}>
                {error}
              </div>
            )}

            {/* Success */}
            {success && (
              <div style={{ padding: "10px 14px", backgroundColor: T.greenTint, borderRadius: "8px", marginBottom: "16px", fontSize: "13px", color: T.green, fontFamily: T.font }}>
                {success}
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={{ padding: "16px 28px 24px", borderTop: `1px solid ${T.divider}`, display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button onClick={handleClose} style={{
              padding: "10px 20px", border: `1px solid ${T.border}`, borderRadius: "8px",
              backgroundColor: "#fff", color: T.textSec, fontSize: "14px", fontWeight: 600,
              cursor: "pointer", fontFamily: T.font,
            }}>
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={createInvitation.isPending} style={{
              padding: "10px 24px", border: "none", borderRadius: "8px",
              backgroundColor: T.teal, color: "#fff", fontSize: "14px", fontWeight: 600,
              cursor: createInvitation.isPending ? "not-allowed" : "pointer", fontFamily: T.font,
              opacity: createInvitation.isPending ? 0.7 : 1, display: "flex", alignItems: "center", gap: "8px",
            }}>
              {createInvitation.isPending && <Spinner size="tiny" />}
              Send Invitation
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
