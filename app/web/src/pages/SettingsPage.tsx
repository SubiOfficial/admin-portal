import { Text, makeStyles } from "@fluentui/react-components";
import { useState, useMemo } from "react";
import { getTimezone, setTimezone, getTimezoneOptions } from "@/lib/timezone";

const T = {
  bg: "#F7F7F5", cardBg: "#FFFFFF", border: "#E6E5E1", divider: "#EFEEEA",
  text: "#1A1D23", textSec: "#3A3F4A", muted: "#6B6F78", faint: "#8A8E96",
  blue: "#1F4FC4", blueTint: "#EEF2FC", inputBorder: "#DAD9D4",
  green: "#2D7A3E", greenTint: "#EAF5EC", greyTint: "#F4F3F0",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const useStyles = makeStyles({
  page: { display: "flex", flexDirection: "column", gap: "20px", fontFamily: T.font },
  h1: { fontSize: "28px", fontWeight: 600, color: T.text, letterSpacing: "-0.02em", margin: 0 },
  breadcrumb: { fontSize: "13px", color: T.muted },
  tabs: { display: "flex", gap: "0", borderBottom: `1px solid ${T.divider}` },
  tab: {
    display: "flex", alignItems: "center", gap: "6px", padding: "10px 18px", cursor: "pointer",
    fontSize: "13px", color: T.muted, fontWeight: 400, borderBottom: "2px solid transparent",
    whiteSpace: "nowrap", fontFamily: T.font, backgroundColor: "transparent", border: "none",
    ":hover": { color: T.textSec } as Record<string, string>,
  },
  tabActive: { color: T.text, fontWeight: 600, borderBottomColor: T.blue },
  card: {
    border: `1px solid ${T.border}`, borderRadius: "12px", backgroundColor: T.cardBg,
    padding: "24px 28px", display: "flex", flexDirection: "column", gap: "20px",
  },
  cardTitle: { fontSize: "16px", fontWeight: 600, color: T.text, fontFamily: T.font },
  cardDesc: { fontSize: "13px", color: T.muted, fontFamily: T.font, marginTop: "4px" },
  label: { fontSize: "13px", fontWeight: 600, color: T.text, display: "block", marginBottom: "7px", fontFamily: T.font },
  currentTz: {
    display: "inline-flex", alignItems: "center", gap: "8px", padding: "8px 14px",
    backgroundColor: T.blueTint, borderRadius: "8px", fontSize: "13px", fontWeight: 500,
    color: T.blue, fontFamily: T.font,
  },
  searchWrap: { position: "relative" as const },
  searchInput: {
    width: "100%", height: "42px", border: `1px solid ${T.inputBorder}`, borderRadius: "8px",
    padding: "0 12px 0 36px", fontSize: "14px", color: T.text, fontFamily: T.font,
    boxSizing: "border-box" as const, outline: "none",
  },
  list: {
    border: `1px solid ${T.border}`, borderRadius: "10px", maxHeight: "320px",
    overflowY: "auto" as const, marginTop: "8px",
  },
  row: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "11px 14px", cursor: "pointer", fontSize: "13px", color: T.text, fontFamily: T.font,
    borderTop: `1px solid ${T.divider}`,
    ":hover": { backgroundColor: T.greyTint } as Record<string, string>,
  },
  rowFirst: { borderTop: "none" },
  rowSelected: { backgroundColor: T.blueTint },
  rowOffset: { fontSize: "12px", color: T.muted, fontFamily: T.font, whiteSpace: "nowrap" as const },
  rowRegion: { fontSize: "11px", color: T.faint, fontFamily: T.font },
  actions: { display: "flex", gap: "12px", alignItems: "center", paddingTop: "8px" },
  saveBtn: {
    height: "40px", padding: "0 24px", border: "none", borderRadius: "8px",
    backgroundColor: T.blue, color: "#fff", fontSize: "14px", fontWeight: 600,
    cursor: "pointer", fontFamily: T.font,
  },
  toast: {
    display: "inline-flex", alignItems: "center", gap: "8px", padding: "10px 18px",
    backgroundColor: T.greenTint, borderRadius: "8px", fontSize: "13px", fontWeight: 500,
    color: T.green, fontFamily: T.font,
  },
});

export function SettingsPage() {
  const s = useStyles();
  const [activeTab] = useState("timezones");
  const [selected, setSelected] = useState(() => getTimezone());
  const [search, setSearch] = useState("");
  const [saved, setSaved] = useState(false);

  const options = useMemo(() => {
    const all = getTimezoneOptions();
    if (!search) return all;
    const q = search.toLowerCase();
    return all.filter((o) => o.id.toLowerCase().includes(q) || o.label.toLowerCase().includes(q) || o.region.toLowerCase().includes(q));
  }, [search]);

  function handleSave() {
    setTimezone(selected);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  const currentLabel = getTimezoneOptions().find((o) => o.id === selected);

  return (
    <div className={s.page}>
      <div>
        <Text className={s.breadcrumb}>Settings</Text>
        <h1 className={s.h1} style={{ fontFamily: T.font }}>Settings</h1>
      </div>

      <div className={s.tabs}>
        <button className={`${s.tab} ${activeTab === "timezones" ? s.tabActive : ""}`}>Time Zones</button>
      </div>

      <div className={s.card}>
        <div>
          <div className={s.cardTitle}>Time Zone</div>
          <div className={s.cardDesc}>Set your preferred time zone. All dates and times in the portal will be displayed in this time zone.</div>
        </div>

        <div>
          <label className={s.label}>Current Time Zone</label>
          <div className={s.currentTz}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
            {currentLabel ? `${currentLabel.id} (${currentLabel.offset})` : selected}
          </div>
        </div>

        <div>
          <label className={s.label}>Select Time Zone</label>
          <div className={s.searchWrap}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.faint} strokeWidth="1.6" strokeLinecap="round" style={{ position: "absolute", left: "12px", top: "13px", zIndex: 1 }}>
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              className={s.searchInput}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by timezone name or region"
              style={search ? { borderColor: T.blue } : undefined}
            />
          </div>
          <div className={s.list}>
            {options.length === 0 && (
              <div style={{ padding: "20px", fontSize: "13px", color: T.faint, textAlign: "center" }}>No timezones match your search.</div>
            )}
            {options.map((o, i) => (
              <div
                key={o.id}
                className={`${s.row} ${i === 0 ? s.rowFirst : ""} ${selected === o.id ? s.rowSelected : ""}`}
                onClick={() => { setSelected(o.id); setSaved(false); }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {selected === o.id && (
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                      <circle cx="8" cy="8" r="7" fill={T.blue} />
                      <path d="M5 8l2 2 4-4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  <div>
                    <div style={{ fontWeight: selected === o.id ? 600 : 400 }}>{o.id.replace(/_/g, " ")}</div>
                    <div className={s.rowRegion}>{o.region}</div>
                  </div>
                </div>
                <span className={s.rowOffset}>{o.offset}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={s.actions}>
          <button className={s.saveBtn} onClick={handleSave}>Save</button>
          {saved && (
            <div className={s.toast}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              Time zone saved successfully
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
