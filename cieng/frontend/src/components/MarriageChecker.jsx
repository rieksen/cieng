import { useState } from "react";
import { api } from "../api/client";

const VERDICT_STYLE = {
  permitted: { color: "#4ade80", icon: "✓", label: "Compatible" },
  not_permitted: { color: "#f87171", icon: "✗", label: "Not Permitted" },
  uncertain: { color: "#fbbf24", icon: "?", label: "Uncertain" },
};

function KiekInput({ label, value, onChange, clan, onClanChange, cieng, onCiengChange }) {
  return (
    <div className="compat-person">
      <div className="compat-person-label">{label}</div>
      <div className="field">
        <label>Kiek (comma-separated)</label>
        <input value={value} onChange={onChange} placeholder="Father, Grandfather, Great-grandfather..." />
      </div>
      <div className="field-row">
        <div className="field">
          <label>Clan (if known)</label>
          <input value={clan} onChange={onClanChange} placeholder="e.g. Lou" />
        </div>
        <div className="field">
          <label>Cieng (if known)</label>
          <input value={cieng} onChange={onCiengChange} placeholder="Lineage segment" />
        </div>
      </div>
    </div>
  );
}

export default function MarriageChecker({ onClose }) {
  const [a, setA] = useState({ kiek: "", clan: "", cieng: "" });
  const [b, setB] = useState({ kiek: "", clan: "", cieng: "" });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const setField = (person, setter) => (field) => (e) =>
    setter(prev => ({ ...prev, [field]: e.target.value }));

  const check = async () => {
    const parseKiek = (str) => str.split(",").map(s => s.trim()).filter(Boolean);
    const aKiek = parseKiek(a.kiek);
    const bKiek = parseKiek(b.kiek);
    if (aKiek.length < 1 || bKiek.length < 1) {
      setError("Enter at least one ancestor name for each person.");
      return;
    }
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await api.checkCompatibility({
        person_a_kiek: aKiek,
        person_b_kiek: bKiek,
        person_a_clan: a.clan || null,
        person_b_clan: b.clan || null,
        person_a_cieng: a.cieng || null,
        person_b_cieng: b.cieng || null,
      });
      setResult(res);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const style = result ? VERDICT_STYLE[result.verdict] : null;

  return (
    <div className="overlay">
      <div className="sheet compat-sheet">
        <div className="sheet-header">
          <h2>Marriage Compatibility</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <p className="kiek-intro">
          Enter the kiek of both people to check whether a marriage is compatible
          under Nuer custom. Include clan and cieng if known for a more accurate result.
        </p>

        <div className="compat-grid">
          <KiekInput
            label="Person A"
            value={a.kiek} onChange={e => setA(p => ({ ...p, kiek: e.target.value }))}
            clan={a.clan} onClanChange={e => setA(p => ({ ...p, clan: e.target.value }))}
            cieng={a.cieng} onCiengChange={e => setA(p => ({ ...p, cieng: e.target.value }))}
          />
          <div className="compat-divider">and</div>
          <KiekInput
            label="Person B"
            value={b.kiek} onChange={e => setB(p => ({ ...p, kiek: e.target.value }))}
            clan={b.clan} onClanChange={e => setB(p => ({ ...p, clan: e.target.value }))}
            cieng={b.cieng} onCiengChange={e => setB(p => ({ ...p, cieng: e.target.value }))}
          />
        </div>

        {error && <p className="error-msg">{error}</p>}

        <button className="btn-primary full-width" onClick={check} disabled={loading}>
          {loading ? "Checking…" : "Check Compatibility"}
        </button>

        {result && (
          <div className="compat-result">
            <div className="verdict-banner" style={{ borderColor: style.color }}>
              <span className="verdict-icon" style={{ color: style.color }}>{style.icon}</span>
              <div>
                <div className="verdict-label" style={{ color: style.color }}>{style.label}</div>
                <div className="verdict-reason">{result.reason}</div>
              </div>
            </div>

            {result.divergence_point && (
              <div className="divergence-info">
                Lineages diverge at: <strong>{result.divergence_point}</strong>
                {result.generations_apart != null && (
                  <span> · {result.generations_apart} generations apart</span>
                )}
              </div>
            )}

            <div className="reasoning-steps">
              <div className="steps-label">Reasoning</div>
              {result.reasoning_steps.map((step, i) => (
                <div key={i} className="step">{step}</div>
              ))}
            </div>

            <div className="recommendation-box">
              <strong>Recommendation:</strong> {result.recommendation}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
