import { useState } from "react";

const NUER_SECTIONS = ["Lou", "Jagei", "Jikany", "Gaajak", "Gaajok", "Bul", "Leek", "Gaawar", "Dok", "Nyuong", "Other"];

const EMPTY = {
  first_name: "", last_name: "", maiden_name: "", gender: "unknown",
  clan: "", cieng: "", thok_dwiel: "", section: "", is_ghost: false,
  kiek: "", verification_status: "unverified", verified_by: "", verification_notes: "",
  birth_date: "", birth_place: "", death_date: "", death_place: "",
  notes: "", photo_url: "",
};

export default function PersonForm({ initial = {}, onSave, onCancel }) {
  const initData = { ...EMPTY, ...initial, kiek: (initial.kiek || []).join(", ") };
  const [form, setForm] = useState(initData);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setCheck = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.checked }));

  const submit = async () => {
    if (!form.first_name || !form.last_name) { setError("First and last name are required."); return; }
    setSaving(true); setError("");
    try {
      const kiek = form.kiek
        ? form.kiek.split(",").map(s => s.trim()).filter(Boolean)
        : [];
      await onSave({ ...form, kiek });
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="overlay">
      <div className="sheet">
        <div className="sheet-header">
          <h2>{initial.id ? "Edit Person" : "Add Person"}</h2>
          <button className="close-btn" onClick={onCancel}>✕</button>
        </div>
        {error && <p className="error-msg">{error}</p>}

        <div className="field-group">
          <div className="group-label">Identity</div>
          <div className="field-row">
            <div className="field">
              <label>First Name *</label>
              <input value={form.first_name} onChange={set("first_name")} />
            </div>
            <div className="field">
              <label>Last Name *</label>
              <input value={form.last_name} onChange={set("last_name")} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label>Maiden Name</label>
              <input value={form.maiden_name} onChange={set("maiden_name")} />
            </div>
            <div className="field">
              <label>Gender</label>
              <select value={form.gender} onChange={set("gender")}>
                <option value="unknown">Unknown</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label className="check-label">
              <input type="checkbox" checked={form.is_ghost} onChange={setCheck("is_ghost")} />
              Ghost father — deceased man whose name is carried forward
            </label>
          </div>
        </div>

        <div className="field-group">
          <div className="group-label">Nuer Lineage</div>
          <div className="field-row">
            <div className="field">
              <label>Section</label>
              <select value={form.section} onChange={set("section")}>
                <option value="">— select —</option>
                {NUER_SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Clan</label>
              <input value={form.clan} onChange={set("clan")} placeholder="e.g. Jagei, Lou Nuer" />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label>Cieng</label>
              <input value={form.cieng} onChange={set("cieng")} placeholder="Lineage segment" />
            </div>
            <div className="field">
              <label>Thok Dwiel</label>
              <input value={form.thok_dwiel} onChange={set("thok_dwiel")} placeholder="Sub-lineage" />
            </div>
          </div>
          <div className="field">
            <label>Kiek (ancestor names, comma-separated, oldest last)</label>
            <input
              value={form.kiek}
              onChange={set("kiek")}
              placeholder="e.g. Taban, Riak, Mathiang, Panyuan, Manytuil..."
            />
            <span className="field-hint">Enter the full patrilineal name chain, separated by commas.</span>
          </div>
        </div>

        <div className="field-group">
          <div className="group-label">Verification</div>
          <div className="field-row">
            <div className="field">
              <label>Verification Status</label>
              <select value={form.verification_status} onChange={set("verification_status")}>
                <option value="unverified">Unverified</option>
                <option value="community">Community verified</option>
                <option value="elder">Elder verified ✓</option>
              </select>
            </div>
            <div className="field">
              <label>Verified By</label>
              <input value={form.verified_by} onChange={set("verified_by")} placeholder="Elder's name or description" />
            </div>
          </div>
          <div className="field">
            <label>Verification Notes</label>
            <textarea rows={2} value={form.verification_notes} onChange={set("verification_notes")} />
          </div>
        </div>

        <div className="field-group">
          <div className="group-label">Life Details</div>
          <div className="field-row">
            <div className="field">
              <label>Birth Date</label>
              <input type="date" value={form.birth_date} onChange={set("birth_date")} />
            </div>
            <div className="field">
              <label>Birth Place</label>
              <input value={form.birth_place} onChange={set("birth_place")} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label>Death Date</label>
              <input type="date" value={form.death_date} onChange={set("death_date")} />
            </div>
            <div className="field">
              <label>Death Place</label>
              <input value={form.death_place} onChange={set("death_place")} />
            </div>
          </div>
          <div className="field">
            <label>Notes</label>
            <textarea rows={2} value={form.notes} onChange={set("notes")} />
          </div>
        </div>

        <div className="sheet-actions">
          <button className="btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Save Person"}
          </button>
        </div>
      </div>
    </div>
  );
}
