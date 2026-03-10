import { useState, useEffect, useCallback } from "react";
import { api } from "./api/client";
import FamilyTree from "./components/FamilyTree";
import PersonForm from "./components/PersonForm";
import RelationshipForm from "./components/RelationshipForm";
import KiekSearch from "./components/KiekSearch";
import MarriageChecker from "./components/MarriageChecker";
import "./App.css";

const VERIFY_BADGE = {
  elder: { label: "Elder verified", cls: "badge-elder" },
  community: { label: "Community", cls: "badge-community" },
  unverified: { label: "Unverified", cls: "badge-unverified" },
};

export default function App() {
  const [people, setPeople] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState("");
  const [treeData, setTreeData] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [modal, setModal] = useState(null);
  const [tab, setTab] = useState("tree");
  const [loading, setLoading] = useState(false);

  const loadPeople = useCallback(async (q = "") => {
    const data = await api.listPeople(q ? { search: q, limit: 200 } : { limit: 200 });
    setPeople(data);
  }, []);

  const loadStats = useCallback(async () => {
    const s = await api.getStats();
    setStats(s);
  }, []);

  useEffect(() => { loadPeople(); loadStats(); }, []);

  const loadTree = async (person) => {
    setLoading(true);
    try {
      const tree = await api.getTree(person.id, 5);
      setTreeData(tree);
      setSelectedPerson(person);
      setTab("tree");
    } finally { setLoading(false); }
  };

  const handleAddPerson = async (data) => {
    await api.createPerson(data);
    await loadPeople(search); await loadStats(); setModal(null);
  };

  const handleEditPerson = async (data) => {
    await api.updatePerson(selectedPerson.id, data);
    await loadPeople(search);
    if (treeData) await loadTree(selectedPerson);
    setModal(null);
  };

  const handleDeletePerson = async (person) => {
    if (!confirm(`Delete ${person.first_name} ${person.last_name}?`)) return;
    await api.deletePerson(person.id);
    await loadPeople(search); await loadStats();
    if (selectedPerson?.id === person.id) { setTreeData(null); setSelectedPerson(null); }
  };

  const handleAddRel = async (data) => {
    await api.createRelationship(data);
    await loadStats();
    if (selectedPerson) await loadTree(selectedPerson);
    setModal(null);
  };

  const handleNodeClick = (node) => {
    const person = people.find(p => p.id === node.id);
    if (person) { setSelectedPerson(person); setModal("detail"); }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="brand">
            <div className="brand-mark">⊕</div>
            <div>
              <div className="brand-name">Cieng</div>
              <div className="brand-tagline">Nuer Lineage Records</div>
            </div>
          </div>

          <div className="stat-row">
            <div className="stat"><div className="stat-num">{stats.total_people ?? "–"}</div><div className="stat-label">People</div></div>
            <div className="stat"><div className="stat-num">{stats.total_clans ?? "–"}</div><div className="stat-label">Clans</div></div>
            <div className="stat"><div className="stat-num">{stats.elder_verified ?? "–"}</div><div className="stat-label">Verified</div></div>
          </div>
        </div>

        <div className="sidebar-tools">
          <button className="tool-btn primary" onClick={() => setModal("kiek")}>
            <span>⊞</span> Find My Lineage
          </button>
          <button className="tool-btn" onClick={() => setModal("compat")}>
            <span>⚭</span> Marriage Check
          </button>
        </div>

        <div className="sidebar-search">
          <input
            placeholder="Search by name, clan, section…"
            value={search}
            onChange={e => { setSearch(e.target.value); loadPeople(e.target.value); }}
          />
        </div>

        <div className="sidebar-actions">
          <button className="btn-primary sm" onClick={() => setModal("addPerson")}>+ Add Person</button>
          <button className="btn-ghost sm" onClick={() => setModal("addRel")}>+ Link</button>
          <button className="btn-ghost sm" onClick={api.exportGedcom}>↓ GEDCOM</button>
        </div>

        <ul className="people-list">
          {people.map(p => {
            const badge = VERIFY_BADGE[p.verification_status] || VERIFY_BADGE.unverified;
            return (
              <li
                key={p.id}
                className={`person-item ${selectedPerson?.id === p.id ? "active" : ""}`}
                onClick={() => loadTree(p)}
              >
                <div className="person-item-top">
                  <span className="person-item-name">
                    {p.is_ghost && "👻 "}{p.first_name} {p.last_name}
                  </span>
                  <span className={`verify-dot ${badge.cls}`} title={badge.label} />
                </div>
                {(p.clan || p.cieng) && (
                  <div className="person-item-meta">{[p.clan, p.cieng].filter(Boolean).join(" · ")}</div>
                )}
                {p.birth_date && <div className="person-item-date">b. {p.birth_date}</div>}
              </li>
            );
          })}
          {people.length === 0 && (
            <li className="empty-state">No records yet.<br />Add the first person to begin.</li>
          )}
        </ul>
      </aside>

      <main className="main">
        <div className="tab-bar">
          <button className={`tab ${tab === "tree" ? "active" : ""}`} onClick={() => setTab("tree")}>Tree</button>
          <button className={`tab ${tab === "list" ? "active" : ""}`} onClick={() => setTab("list")}>Records</button>
          {selectedPerson && (
            <div className="tab-context">
              <span>{selectedPerson.first_name} {selectedPerson.last_name}</span>
              {selectedPerson.clan && <span className="ctx-clan">{selectedPerson.clan}</span>}
              <button className="btn-ghost sm" onClick={() => setModal("editPerson")}>Edit</button>
              <button className="btn-danger sm" onClick={() => handleDeletePerson(selectedPerson)}>Delete</button>
            </div>
          )}
        </div>

        {tab === "tree" && (
          <div className="tree-container">
            {loading && <div className="tree-loading">Loading lineage…</div>}
            {!treeData && !loading && (
              <div className="tree-empty">
                <div className="tree-empty-mark">⊕</div>
                <p>Select a person to view their family tree</p>
                <p className="tree-empty-sub">Or use "Find My Lineage" to search by kiek</p>
              </div>
            )}
            {treeData && !loading && <FamilyTree data={treeData} onNodeClick={handleNodeClick} />}
            {treeData && (
              <div className="tree-legend">
                <span style={{ color: "#c8965a" }}>— parent</span>
                <span style={{ color: "#e07b6a" }}>— spouse</span>
                <span style={{ color: "#7ab8a0" }}>- - sibling</span>
                <span style={{ color: "#8a9ab5" }}>· · ghost</span>
                <span style={{ color: "#c4a862" }}>— levirate</span>
                <span className="legend-verify">✓ Elder verified</span>
              </div>
            )}
          </div>
        )}

        {tab === "list" && (
          <div className="list-container">
            <table className="records-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Section</th>
                  <th>Clan</th>
                  <th>Cieng</th>
                  <th>Thok Dwiel</th>
                  <th>Born</th>
                  <th>Verified</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {people.map(p => {
                  const badge = VERIFY_BADGE[p.verification_status] || VERIFY_BADGE.unverified;
                  return (
                    <tr key={p.id} className="record-row" onClick={() => loadTree(p)}>
                      <td><strong>{p.is_ghost && "👻 "}{p.first_name} {p.last_name}</strong></td>
                      <td>{p.section || "—"}</td>
                      <td>{p.clan || "—"}</td>
                      <td>{p.cieng || "—"}</td>
                      <td>{p.thok_dwiel || "—"}</td>
                      <td>{p.birth_date || "—"}</td>
                      <td><span className={`verify-label ${badge.cls}`}>{badge.label}</span></td>
                      <td>
                        <button className="btn-ghost sm" onClick={e => { e.stopPropagation(); setSelectedPerson(p); setModal("editPerson"); }}>Edit</button>
                        <button className="btn-danger sm" onClick={e => { e.stopPropagation(); handleDeletePerson(p); }}>Del</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {modal === "addPerson" && <PersonForm onSave={handleAddPerson} onCancel={() => setModal(null)} />}
      {modal === "editPerson" && selectedPerson && <PersonForm initial={selectedPerson} onSave={handleEditPerson} onCancel={() => setModal(null)} />}
      {modal === "addRel" && <RelationshipForm people={people} onSave={handleAddRel} onCancel={() => setModal(null)} />}
      {modal === "kiek" && <KiekSearch onClose={() => setModal(null)} />}
      {modal === "compat" && <MarriageChecker onClose={() => setModal(null)} />}

      {modal === "detail" && selectedPerson && (
        <div className="overlay" onClick={() => setModal(null)}>
          <div className="sheet detail-sheet" onClick={e => e.stopPropagation()}>
            <div className="sheet-header">
              <h2>{selectedPerson.is_ghost && "👻 "}{selectedPerson.first_name} {selectedPerson.last_name}</h2>
              <button className="close-btn" onClick={() => setModal(null)}>✕</button>
            </div>
            {selectedPerson.photo_url && <img src={selectedPerson.photo_url} alt="" className="detail-photo" />}
            <table className="detail-table">
              <tbody>
                {selectedPerson.section && <tr><th>Section</th><td>{selectedPerson.section}</td></tr>}
                {selectedPerson.clan && <tr><th>Clan</th><td>{selectedPerson.clan}</td></tr>}
                {selectedPerson.cieng && <tr><th>Cieng</th><td>{selectedPerson.cieng}</td></tr>}
                {selectedPerson.thok_dwiel && <tr><th>Thok Dwiel</th><td>{selectedPerson.thok_dwiel}</td></tr>}
                {selectedPerson.kiek?.length > 0 && (
                  <tr><th>Kiek</th><td className="kiek-chain">{selectedPerson.kiek.join(" → ")}</td></tr>
                )}
                {selectedPerson.verification_status && (
                  <tr><th>Verified</th><td>
                    <span className={`verify-label ${VERIFY_BADGE[selectedPerson.verification_status]?.cls}`}>
                      {VERIFY_BADGE[selectedPerson.verification_status]?.label}
                    </span>
                    {selectedPerson.verified_by && <span className="verified-by"> by {selectedPerson.verified_by}</span>}
                  </td></tr>
                )}
                <tr><th>Gender</th><td>{selectedPerson.gender}</td></tr>
                {selectedPerson.birth_date && <tr><th>Born</th><td>{selectedPerson.birth_date}{selectedPerson.birth_place ? `, ${selectedPerson.birth_place}` : ""}</td></tr>}
                {selectedPerson.death_date && <tr><th>Died</th><td>{selectedPerson.death_date}{selectedPerson.death_place ? `, ${selectedPerson.death_place}` : ""}</td></tr>}
                {selectedPerson.notes && <tr><th>Notes</th><td>{selectedPerson.notes}</td></tr>}
              </tbody>
            </table>
            <div className="sheet-actions">
              <button className="btn-ghost" onClick={() => setModal(null)}>Close</button>
              <button className="btn-primary" onClick={() => { loadTree(selectedPerson); setModal(null); }}>View Tree</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
