import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getMockScenario, setMockScenario, type MockScenario } from "../adapters/MockBillingAdapter";

const T = {
  text: "#1A1D23", textMuted: "#6B6F78", amber: "#D97A2B",
  font: "'IBM Plex Sans', -apple-system, sans-serif",
} as const;

const SCENARIOS: { key: MockScenario; label: string; description: string }[] = [
  { key: "enterprise", label: "Enterprise", description: "Full Coca-Cola tenant" },
  { key: "trialing", label: "Trialing", description: "10-day trial, no cards" },
  { key: "past_due", label: "Past Due", description: "Failed payment" },
  { key: "canceled", label: "Canceled", description: "Canceled, ending soon" },
  { key: "empty", label: "Empty", description: "New org, no data" },
];

export function ScenarioSwitcher() {
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState<MockScenario>(getMockScenario);
  const [collapsed, setCollapsed] = useState(true);

  useEffect(() => {
    setCurrent(getMockScenario());
  }, []);

  const handleChange = (scenario: MockScenario) => {
    setCurrent(scenario);
    setMockScenario(scenario);
    void queryClient.invalidateQueries({ queryKey: ["billing"] });
  };

  return (
    <div
      style={{
        position: "fixed", bottom: 16, right: 16, zIndex: 9999,
        backgroundColor: "#FFFBEB", border: "2px solid #F59E0B", borderRadius: "12px",
        fontFamily: T.font, fontSize: "12px", boxShadow: "0 4px 12px rgba(0,0,0,.1)",
        maxWidth: 240, overflow: "hidden", transition: "all 200ms ease",
      }}
    >
      <button
        onClick={() => setCollapsed(!collapsed)}
        style={{
          display: "flex", alignItems: "center", gap: "6px", width: "100%",
          padding: "8px 12px", border: "none", backgroundColor: "transparent",
          cursor: "pointer", fontFamily: T.font, fontSize: "11px", fontWeight: 600,
          color: "#92400E",
        }}
      >
        <span style={{ fontSize: "14px" }}>🧪</span>
        <span>Scenario Switcher (Dev)</span>
        <span style={{ marginLeft: "auto", fontSize: "10px" }}>{collapsed ? "▲" : "▼"}</span>
      </button>

      {!collapsed && (
        <div style={{ padding: "0 10px 10px", display: "flex", flexDirection: "column", gap: "2px" }}>
          {SCENARIOS.map((s) => (
            <label
              key={s.key}
              style={{
                display: "flex", alignItems: "center", gap: "8px",
                padding: "6px 8px", borderRadius: "6px", cursor: "pointer",
                backgroundColor: current === s.key ? "#FEF3C7" : "transparent",
                transition: "background-color 100ms",
              }}
            >
              <input
                type="radio"
                name="billing-scenario"
                checked={current === s.key}
                onChange={() => handleChange(s.key)}
                style={{ accentColor: "#F59E0B", margin: 0 }}
              />
              <div>
                <div style={{ fontWeight: 600, color: "#92400E", fontSize: "11px" }}>{s.label}</div>
                <div style={{ color: "#B45309", fontSize: "10px" }}>{s.description}</div>
              </div>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
