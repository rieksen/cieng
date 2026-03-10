import { useEffect, useRef } from "react";
import * as d3 from "d3";

const TYPE_COLOR = {
  parent: "#c8965a",
  spouse: "#e07b6a",
  sibling: "#7ab8a0",
  ghost_marriage: "#8a9ab5",
  levirate_marriage: "#c4a862",
};
const TYPE_DASH = {
  parent: null, spouse: null, sibling: "6 3",
  ghost_marriage: "4 4", levirate_marriage: "8 3 2 3",
};
const TYPE_LABEL = { ghost_marriage: "ghost", levirate_marriage: "levirate" };
const GENDER_FILL = { male: "#4a7c9e", female: "#a0614f", other: "#7a6e9e", unknown: "#5a5a5a" };
const VERIFY_RING = { elder: "#c8965a", community: "#7ab8a0", unverified: "#3a3a3a" };

export default function FamilyTree({ data, onNodeClick }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!data?.nodes?.length) return;
    const { nodes, edges } = data;
    const width = svgRef.current.clientWidth || 900;
    const height = svgRef.current.clientHeight || 600;

    d3.select(svgRef.current).selectAll("*").remove();
    const svg = d3.select(svgRef.current).attr("width", width).attr("height", height);
    const g = svg.append("g");
    svg.call(d3.zoom().scaleExtent([0.1, 3]).on("zoom", e => g.attr("transform", e.transform)));

    const defs = svg.append("defs");
    Object.entries(TYPE_COLOR).forEach(([type, color]) => {
      defs.append("marker").attr("id", `arrow-${type}`)
        .attr("viewBox", "0 -5 10 10").attr("refX", 32).attr("refY", 0)
        .attr("markerWidth", 5).attr("markerHeight", 5).attr("orient", "auto")
        .append("path").attr("d", "M0,-5L10,0L0,5").attr("fill", color);
    });

    const sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(edges).id(d => d.id).distance(140))
      .force("charge", d3.forceManyBody().strength(-500))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide(65));

    const link = g.append("g").selectAll("line").data(edges).join("line")
      .attr("stroke", d => TYPE_COLOR[d.type] || "#555")
      .attr("stroke-width", d => d.type === "ghost_marriage" ? 1.5 : 2)
      .attr("stroke-dasharray", d => TYPE_DASH[d.type] || null)
      .attr("marker-end", d => d.type === "parent" ? `url(#arrow-${d.type})` : null);

    const linkLabel = g.append("g").selectAll("text")
      .data(edges.filter(d => TYPE_LABEL[d.type])).join("text")
      .attr("font-size", "9px").attr("fill", d => TYPE_COLOR[d.type])
      .attr("text-anchor", "middle").attr("opacity", 0.8)
      .text(d => TYPE_LABEL[d.type]);

    const node = g.append("g").selectAll("g").data(nodes).join("g")
      .attr("cursor", "pointer")
      .call(d3.drag()
        .on("start", (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on("drag", (e, d) => { d.fx = e.x; d.fy = e.y; })
        .on("end", (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; })
      )
      .on("click", (e, d) => { e.stopPropagation(); onNodeClick?.(d); });

    // Outer verification ring
    node.append("circle").attr("r", 28)
      .attr("fill", "none")
      .attr("stroke", d => VERIFY_RING[d.verification_status] || VERIFY_RING.unverified)
      .attr("stroke-width", d => d.verification_status === "elder" ? 2.5 : 1)
      .attr("stroke-dasharray", d => d.verification_status === "unverified" ? "3 3" : null);

    // Inner fill
    node.append("circle").attr("r", 22)
      .attr("fill", d => GENDER_FILL[d.gender] || "#5a5a5a")
      .attr("fill-opacity", d => d.is_ghost ? 0.3 : 0.7)
      .attr("stroke", "none");

    // Icon
    node.append("text").attr("text-anchor", "middle").attr("dy", "0.35em").attr("font-size", "16px")
      .text(d => d.is_ghost ? "👻" : d.gender === "male" ? "♂" : d.gender === "female" ? "♀" : "◇");

    // Name
    node.append("text").attr("text-anchor", "middle").attr("dy", "44px")
      .attr("font-size", "11px").attr("fill", "#e8d5b0").attr("font-weight", "600")
      .attr("font-family", "'DM Serif Display', serif")
      .text(d => d.name.length > 16 ? d.name.slice(0, 14) + "…" : d.name);

    // Clan
    node.append("text").attr("text-anchor", "middle").attr("dy", "57px")
      .attr("font-size", "9px").attr("fill", "#c8965a")
      .text(d => d.clan || "");

    // Elder badge
    node.filter(d => d.verification_status === "elder")
      .append("text").attr("x", 18).attr("y", -20).attr("font-size", "10px").text("✓");

    sim.on("tick", () => {
      link.attr("x1", d => d.source.x).attr("y1", d => d.source.y)
        .attr("x2", d => d.target.x).attr("y2", d => d.target.y);
      linkLabel
        .attr("x", d => ((d.source.x || 0) + (d.target.x || 0)) / 2)
        .attr("y", d => ((d.source.y || 0) + (d.target.y || 0)) / 2 - 6);
      node.attr("transform", d => `translate(${d.x},${d.y})`);
    });

    return () => sim.stop();
  }, [data]);

  return <svg ref={svgRef} style={{ width: "100%", height: "100%", background: "transparent" }} />;
}
