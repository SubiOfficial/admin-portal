import { useEffect, useState } from "react";
import AppLoader from "./AppLoader";
import "./InlineLoader.css";

export function InlineLoader({ message = "Loading…", timeout = 15000 }: { message?: string; timeout?: number }) {
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), timeout);
    return () => clearTimeout(timer);
  }, [timeout]);

  if (timedOut) {
    return (
      <div style={{
        position: "fixed", inset: 0, zIndex: 100,
        display: "flex", alignItems: "center", justifyContent: "center",
        backgroundColor: "#F7F7F5", fontFamily: "'IBM Plex Sans', -apple-system, sans-serif",
      }}>
        <div style={{ textAlign: "center", maxWidth: "360px" }}>
          <div style={{ width: "48px", height: "48px", borderRadius: "12px", backgroundColor: "#FCEDEE", display: "grid", placeItems: "center", margin: "0 auto 16px" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#B42335" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <div style={{ fontSize: "16px", fontWeight: 600, color: "#1A1D23", marginBottom: "6px" }}>Taking too long</div>
          <div style={{ fontSize: "13px", color: "#6B6F78", lineHeight: 1.5, marginBottom: "16px" }}>
            The data couldn't be loaded. Check your connection and try again.
          </div>
          <button onClick={() => window.location.reload()} style={{
            height: "38px", padding: "0 20px", border: "none", borderRadius: "8px",
            backgroundColor: "#1F4FC4", color: "#fff", fontSize: "13px", fontWeight: 600,
            cursor: "pointer", fontFamily: "'IBM Plex Sans', sans-serif",
          }}>Reload page</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "center",
      backgroundColor: "#F7F7F5",
    }}>
      <AppLoader theme="light" fullScreen={false} size={280} message={message} className="aq-inline" />
    </div>
  );
}
