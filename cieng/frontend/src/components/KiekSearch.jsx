import { useState } from "react";
import { api } from "../api/client";

const CONFIDENCE_COLOR = { high: "#4ade80", medium: "#fbbf24", low: "#fb923c", none: "#6b7280" };
const CONFIDENCE_LABEL = { high: "High confidence", medium: "Moderate confidence", low: "Low confidence", none: "No match found" };
const VERIFY_BADGE = { elder: "✓ Elder verified", community: "◎ Community verified", unverified: "○ Unverified" };

export default function KiekSearch({ onClose }) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const search = async () => {
    const names = input.split(",").map(s => s.trim()).filter(Boolean);
    if (names.length < 2) { setError("Enter at least 2 ancestor names."); return; }
    setLoading(true); setError(""); setResult(null);
    try {
      const res = await api.searchKiek(names);
      setResult(res);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="overlay">
      <div className="sheet kiek-sheet">
        <div className="sheet-header">
          <h2>Find Your Lineage</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <p className="kiek-intro">
          Enter your kiek — your patrilineal name chain — and Cieng will search the database
          for matching lineages to identify your clan, cieng, and thok dwiel.
        </p>

        <div className="field">
          <label>Your Kiek (comma-separated, your father first)</label>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="e.g. Taban, Riak, Mathiang, Panyuan, Manytuil, Thiep..."
            onKeyDown={e => e.key === "Enter" && search()}
          />
          <span className="field-hint">List names from your father going back as far as you know.</span>
        </div>

        {error && <p className="error-msg">{error}</p>}

        <button className="btn-primary full-width" onClick={search} disabled={loading}>
          {loading ? "Searching…" : "Search Lineage"}
        </button>

        {result && (
          <div className="kiek-results">
            {/* Inference summary */}
            <div className="inference-card" style={{ borderColor: CONFIDENCE_COLOR[result.confidence] }}>
              <div className="inference-confidence" style={{ color: CONFIDENCE_COLOR[result.confidence] }}>
                {CONFIDENCE_LABEL[result.confidence]}
              </div>
              {result.inferred_clan || result.inferred_cieng ? (
                <div className="inference-grid">
                  {result.inferred_section && <div><span>Section</span><strong>{result.inferred_section}</strong></div>}
                  {result.inferred_clan && <div><span>Clan</span><strong>{result.inferred_clan}</strong></div>}
                  {result.inferred_cieng && <div><span>Cieng</span><strong>{result.inferred_cieng}</strong></div>}
                  {result.inferred_thok_dwiel && <div><span>Thok Dwiel</span><strong>{result.inferred_thok_dwiel}</strong></div>}
                </div>
              ) : (
                <p className="no-match-msg">
                  No matching lineage found in the database yet. As more records are added by community members and elders, this search will become more powerful.
                </p>
              )}
              <p className="inference-note">
                Always verify with a knowledgeable elder before relying on these results.
              </p>
            </div>

            {/* Matching records */}
            {result.matches.length > 0 && (
              <div className="matches-section">
                <div className="matches-label">Matching records ({result.matches.length})</div>
                {result.matches.map((m, i) => (
                  <div key={i} className="match-row">
                    <div className="match-main">
                      <span className="match-name">{m.person_name}</span>
                      <span className={`verify-badge ${m.verification_status}`}>
                        {VERIFY_BADGE[m.verification_status]}
                      </span>
                    </div>
                    <div className="match-meta">
                      {m.clan && <span>{m.clan}</span>}
                      {m.cieng && <span>{m.cieng}</span>}
                      {m.thok_dwiel && <span>{m.thok_dwiel}</span>}
                    </div>
                    <div className="match-sequence">
                      Shared: <strong>{m.matched_sequence.join(" → ")}</strong>
                      <span className="match-length">({m.match_length} names)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
