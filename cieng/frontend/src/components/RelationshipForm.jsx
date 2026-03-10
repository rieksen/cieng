import { useState } from "react";

const REL_TYPES = [
  { value: "parent", label: "Parent → Child" },
  { value: "spouse", label: "Spouse (standard marriage)" },
  { value: "sibling", label: "Sibling" },
  { value: "ghost_marriage", label: "Ghost Marriage" },
  { value: "levirate_marriage", label: "Levirate Marriage" },
];
const HELP = {
  parent: "Person A is the parent of Person B.",
  spouse: "Standard marriage.",
  sibling: "Person A and B share a parent.",
  ghost_marriage: "Person A is the deceased ghost father. Person B is the wife. Set Social Father to the living man who married her on behalf of the ghost.",
  levirate_marriage: "Person A is the brother who inherited widow Person B. Optionally set Social Father to record whose name children carry.",
};

export default function RelationshipForm({ people, onSave, onCancel }) {
  const [form, setForm] = useState({ person_a_id: "", person_b_id: "", relation_type: "parent", social_father_id: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));
  const needsSocialFather = ["ghost_marriage", "levirate_marriage"].includes(form.relation_type);

  const submit = async () => {
    if (!form.person_a_id || !form.person_b_id) { setError("Select both people."); return; }
    if (form.person_a_id === form.person_b_id) { setError("Cannot relate a person to themselves."); return; }
    setSaving(true); setError("");
    try {
      await onSave({ ...form, person_a_id: +form.person_a_id, person_b_id: +form.person_b_id, social_father_id: form.social_father_id ? +form.social_father_id : null });
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  };

  const label = p => `${p.first_name} ${p.last_name}${p.clan ? ` [${p.clan}]` : ""}${p.is_ghost ? " 👻" : ""}`;

  return (
    <div className="overlay">
      <div className="sheet">
        <div className="sheet-header">
          <h2>Add Relationship</h2>
          <button className="close-btn" onClick={onCancel}>✕</button>
        </div>
        {error && <p className="error-msg">{error}</p>}

        <div className="field">
          <label>Relationship Type</label>
          <select value={form.relation_type} onChange={set("relation_type")}>
            {REL_TYPES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <span className="field-hint">{HELP[form.relation_type]}</span>
        </div>

        <div className="field-row">
          <div className="field">
            <label>Person A</label>
            <select value={form.person_a_id} onChange={set("person_a_id")}>
              <option value="">— select —</option>
              {people.map(p => <option key={p.id} value={p.id}>{label(p)}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Person B</label>
            <select value={form.person_b_id} onChange={set("person_b_id")}>
              <option value="">— select —</option>
              {people.map(p => <option key={p.id} value={p.id}>{label(p)}</option>)}
            </select>
          </div>
        </div>

        {needsSocialFather && (
          <div className="field">
            <label>Social / Legal Father (optional)</label>
            <select value={form.social_father_id} onChange={set("social_father_id")}>
              <option value="">— none —</option>
              {people.filter(p => p.gender === "male").map(p => <option key={p.id} value={p.id}>{label(p)}</option>)}
            </select>
          </div>
        )}

        <div className="field">
          <label>Notes</label>
          <input value={form.notes} onChange={set("notes")} />
        </div>

        <div className="sheet-actions">
          <button className="btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={saving}>{saving ? "Saving…" : "Add"}</button>
        </div>
      </div>
    </div>
  );
}
