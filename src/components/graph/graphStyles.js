export const RISK_COLORS = {
  CRITICAL: { bg: "#EF4444", border: "#DC2626", soft: "rgba(239, 68, 68, 0.18)", text: "#FCA5A5", badgeText: "#FFFFFF" },
  HIGH: { bg: "#F97316", border: "#EA580C", soft: "rgba(249, 115, 22, 0.18)", text: "#FED7AA", badgeText: "#FFFFFF" },
  MEDIUM: { bg: "#EAB308", border: "#CA8A04", soft: "rgba(234, 179, 8, 0.18)", text: "#FEF08A", badgeText: "#0F172A" },
  LOW: { bg: "#0EA5E9", border: "#0284C7", soft: "rgba(14, 165, 233, 0.18)", text: "#7DD3FC", badgeText: "#FFFFFF" },
};

export function getRiskStyle(level) {
  return RISK_COLORS[level] || RISK_COLORS.LOW;
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString("en-IN")}`;
}

/**
 * High-performance Cytoscape stylesheet (zero expensive underlay-* or per-frame blur ops).
 * Clearly separates ground-truth confirmed fraud (is_fraud=1) from independent predicted risk.
 */
export function buildCytoscapeStylesheet({ labelMode = "smart", showSharedDevices = false }) {
  const nodeLabel = labelMode === "all" ? "data(label)" : "";
  const edgeLabel = labelMode === "all" ? "data(label)" : "";

  return [
    {
      selector: "node",
      style: {
        width: 34,
        height: 34,
        "background-color": "#0284C7",
        "border-width": 2.5,
        "border-color": "#38BDF8",
        label: nodeLabel,
        color: "#F1F5F9",
        "font-size": "10px",
        "font-family": "Inter, system-ui, sans-serif",
        "font-weight": 600,
        "text-valign": "bottom",
        "text-halign": "center",
        "text-margin-y": 5,
        "text-background-color": "#0B1120",
        "text-background-opacity": 0.85,
        "text-background-padding": "2px",
        "text-background-shape": "rectangle",
        "overlay-padding": 6,
      },
    },
    // Hub nodes slightly larger
    {
      selector: "node[connected_count >= 3]",
      style: { width: 40, height: 40 },
    },
    {
      selector: "node[connected_count >= 7]",
      style: { width: 48, height: 48, "border-width": 3.5 },
    },
    {
      selector: "node[connected_count >= 14]",
      style: { width: 56, height: 56, "border-width": 4 },
    },
    // Smart labels: hubs, fraud, high-risk, selected, hovered, targeted, traced
    ...(labelMode === "smart"
      ? [
          {
            selector:
              "node[connected_count >= 4], node[?is_confirmed_fraud_node], node[?is_predicted_high_risk_node], node.targeted-highlight, node.path-highlight, node.highlighted, node:selected, node.hover-active",
            style: { label: "data(label)" },
          },
        ]
      : []),
    // Predicted High-Risk node (no confirmed fraud): Amber-orange octagon
    {
      selector: "node[?is_predicted_high_risk_node]",
      style: {
        shape: "octagon",
        "background-color": "#EA580C",
        "border-color": "#FED7AA",
        "border-width": 3.5,
      },
    },
    // Confirmed Fraud-Labelled node (ground truth is_fraud=1): Crimson hexagon with double-contrast border
    {
      selector: "node[?is_confirmed_fraud_node]",
      style: {
        shape: "hexagon",
        "background-color": "#DC2626",
        "border-color": "#FEE2E2",
        "border-width": 4.5,
        "border-style": "double",
      },
    },
    // Shared Device ring overlay
    ...(showSharedDevices
      ? [
          {
            selector: "node[?has_shared_device]",
            style: {
              "border-color": "#C084FC",
              "border-width": 5,
            },
          },
        ]
      : []),
    // Base edge (straight/haystack-fast bezier)
    {
      selector: "edge",
      style: {
        width: 1.8,
        "line-color": "#0EA5E9",
        "target-arrow-color": "#38BDF8",
        "target-arrow-shape": "triangle",
        "arrow-scale": 0.95,
        "curve-style": "bezier",
        "control-point-step-size": 24,
        opacity: 0.72,
        label: edgeLabel,
        color: "#CBD5E1",
        "font-size": "9px",
        "font-weight": 600,
        "text-background-color": "#0B1120",
        "text-background-opacity": 0.85,
        "text-background-padding": "1px",
        "text-rotation": "autorotate",
        "overlay-padding": 7,
      },
    },
    {
      selector: "edge[?is_aggregated]",
      style: {
        width: 4,
        opacity: 0.9,
        label: labelMode === "off" ? "" : "data(label)",
      },
    },
    {
      selector: "edge[?is_aggregated][tx_count >= 5]",
      style: { width: 6 },
    },
    {
      selector: "edge[risk_level = 'LOW']",
      style: { "line-color": "#0EA5E9", "target-arrow-color": "#38BDF8", color: "#BAE6FD" },
    },
    {
      selector: "edge[risk_level = 'MEDIUM']",
      style: { width: 2.3, "line-color": "#EAB308", "target-arrow-color": "#FACC15", color: "#FEF08A", opacity: 0.85 },
    },
    {
      selector: "edge[risk_level = 'HIGH']",
      style: {
        width: 3,
        "line-color": "#F97316",
        "line-style": "dashed",
        "line-dash-pattern": [6, 3],
        "target-arrow-color": "#FB923C",
        color: "#FED7AA",
        opacity: 0.95,
        ...(labelMode === "smart" ? { label: "data(label)" } : {}),
      },
    },
    {
      selector: "edge[risk_level = 'CRITICAL']",
      style: {
        width: 3.8,
        "line-color": "#EF4444",
        "target-arrow-color": "#F87171",
        "arrow-scale": 1.2,
        color: "#FECACA",
        opacity: 1,
        ...(labelMode === "smart" ? { label: "data(label)" } : {}),
      },
    },
    // Confirmed Fraud ground-truth edge
    {
      selector: "edge[is_fraud = 1]",
      style: {
        width: 3.5,
        "line-color": "#EF4444",
        "target-arrow-color": "#FEE2E2",
        "line-style": "solid",
        opacity: 1,
        ...(labelMode === "smart" ? { label: "data(label)" } : {}),
      },
    },
    // Live simulated edge
    {
      selector: "edge[?is_live]",
      style: {
        "line-style": "dotted",
        "line-color": "#10B981",
        "target-arrow-color": "#34D399",
        width: 2.8,
        opacity: 1,
      },
    },
    // Shared device edge highlight
    ...(showSharedDevices
      ? [
          {
            selector: "edge[?is_shared_device]",
            style: {
              "line-color": "#A855F7",
              "target-arrow-color": "#D8B4FE",
              width: 2.8,
              opacity: 0.95,
            },
          },
        ]
      : []),
    // Selection & interaction highlights
    {
      selector: "node:selected",
      style: {
        "background-color": "#8B5CF6",
        "border-color": "#EDE9FE",
        "border-width": 5,
      },
    },
    {
      selector: "node.highlighted",
      style: { "border-color": "#FDE68A", "border-width": 4.5 },
    },
    {
      selector: "edge:selected",
      style: { width: 4.5, "line-color": "#F59E0B", "target-arrow-color": "#FDE68A", opacity: 1 },
    },
    {
      selector: "edge.highlighted",
      style: { opacity: 1, ...(labelMode !== "off" ? { label: "data(label)" } : {}) },
    },
    {
      selector: "edge.path-highlight",
      style: {
        width: 5,
        "line-color": "#22D3EE",
        "target-arrow-color": "#CFFAFE",
        "line-style": "solid",
        "arrow-scale": 1.4,
        opacity: 1,
        "z-index": 998,
        ...(labelMode !== "off" ? { label: "data(label)" } : {}),
      },
    },
    {
      selector: "node.path-highlight",
      style: { "border-color": "#22D3EE", "border-width": 6, "z-index": 999 },
    },
    {
      selector: "edge.targeted-highlight",
      style: {
        width: 5,
        "line-color": "#F59E0B",
        "target-arrow-color": "#FEF3C7",
        "arrow-scale": 1.45,
        opacity: 1,
        "z-index": 1000,
        ...(labelMode !== "off" ? { label: "data(label)" } : {}),
      },
    },
    {
      selector: "node.targeted-highlight",
      style: { "border-color": "#F59E0B", "border-width": 6, "z-index": 1001 },
    },
    {
      selector: ".dimmed",
      style: { opacity: 0.14 },
    },
    {
      selector: ".timeline-hidden",
      style: { display: "none" },
    },
  ];
}
