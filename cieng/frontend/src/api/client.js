const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  listPeople: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return req("GET", `/people${qs ? `?${qs}` : ""}`);
  },
  getPerson: (id) => req("GET", `/people/${id}`),
  createPerson: (data) => req("POST", "/people", data),
  updatePerson: (id, data) => req("PUT", `/people/${id}`, data),
  deletePerson: (id) => req("DELETE", `/people/${id}`),
  listRelationships: (personId) =>
    req("GET", `/relationships${personId ? `?person_id=${personId}` : ""}`),
  createRelationship: (data) => req("POST", "/relationships", data),
  deleteRelationship: (id) => req("DELETE", `/relationships/${id}`),
  getTree: (personId, depth = 4) => req("GET", `/tree/${personId}?depth=${depth}`),
  searchKiek: (names) => req("POST", "/kiek/search", { names }),
  checkCompatibility: (data) => req("POST", "/compatibility", data),
  getStats: () => req("GET", "/stats"),
  exportGedcom: () => window.open(`${BASE}/export/gedcom`, "_blank"),
};
