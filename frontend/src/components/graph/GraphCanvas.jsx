import React, { useEffect, useRef, useImperativeHandle, forwardRef, useState } from "react";
import cytoscape from "cytoscape";
import { FaCompress, FaRedo, FaPlus, FaMinus } from "react-icons/fa";
import { buildCytoscapeStylesheet } from "./graphStyles";

/**
 * Pure imperative Cytoscape.js canvas component.
 * - Zero React re-renders during hover/pan/zoom (direct DOM tooltip).
 * - Guaranteed deterministic layout execution on dataVersion or layout change.
 * - Smooth fast layouts (never freezes the main thread).
 */
const GraphCanvas = forwardRef(function GraphCanvas(
  {
    nodes = [],
    edges = [],
    dataVersion = 0,
    activeLayout = "auto",
    patternFilter = "all",
    labelMode = "smart",
    showSharedDevices = false,
    targetTxnId = "",
    traceResult = null,
    skipNextLayoutRef,
    onSelectNode,
    onSelectEdge,
    onClearSelection,
  },
  ref
) {
  const containerRef = useRef(null);
  const tooltipRef = useRef(null);
  const cyRef = useRef(null);
  const [zoomPct, setZoomPct] = useState(100);
  const [effectiveLayout, setEffectiveLayout] = useState("concentric");

  // Always hold latest callbacks & props in refs (prevents stale closures)
  const callbacksRef = useRef({ onSelectNode, onSelectEdge, onClearSelection });
  callbacksRef.current = { onSelectNode, onSelectEdge, onClearSelection };

  const highlightStateRef = useRef({ targetTxnId, traceResult });
  highlightStateRef.current = { targetTxnId, traceResult };

  const applyHighlights = (animateToTarget = false) => {
    const cy = cyRef.current;
    if (!cy) return;
    const { targetTxnId: tId, traceResult: tr } = highlightStateRef.current;
    cy.elements().removeClass("targeted-highlight path-highlight");

    if (tId) {
      const edge = cy.getElementById(tId);
      if (edge.length > 0) {
        edge.addClass("targeted-highlight");
        edge.connectedNodes().addClass("targeted-highlight");
        if (animateToTarget) {
          const hood = edge.connectedNodes().closedNeighborhood().add(edge);
          cy.animate({ fit: { eles: hood.length > 2 ? hood : edge.connectedNodes().add(edge), padding: 75 }, duration: 350 });
        }
      }
    }

    if (tr?.found) {
      tr.path_accounts?.forEach((acc) => {
        const n = cy.getElementById(acc);
        if (n.length > 0) n.addClass("path-highlight");
      });
      tr.edges?.forEach((e) => {
        const ed = cy.getElementById(e.data.id);
        if (ed.length > 0) ed.addClass("path-highlight");
      });
    }
  };

  const runLayout = (forcedLayout) => {
    const cy = cyRef.current;
    if (!cy || cy.nodes().length === 0) return;

    const n = cy.nodes().length;
    let layoutName = forcedLayout || activeLayout;
    if (layoutName === "auto") {
      // Fast deterministic choice: avoid heavy cose freezing on very large or very small graphs
      layoutName = n <= 45 || n > 220 ? "concentric" : patternFilter === "breadthfirst" ? "breadthfirst" : "cose";
    }
    setEffectiveLayout(layoutName);

    let config;
    if (layoutName === "cose") {
      config = {
        name: "cose",
        fit: true,
        padding: 45,
        animate: false,
        randomize: true,
        nodeDimensionsIncludeLabels: false,
        idealEdgeLength: n > 140 ? 115 : 90,
        nodeOverlap: 12,
        componentSpacing: 75,
        nodeRepulsion: n > 140 ? 220000 : 140000,
        edgeElasticity: 60,
        gravity: 0.9,
        numIter: n > 160 ? 160 : 260,
        initialTemp: 180,
        coolingFactor: 0.93,
        minTemp: 2.0,
      };
    } else if (layoutName === "concentric") {
      config = {
        name: "concentric",
        fit: true,
        padding: 45,
        animate: false,
        avoidOverlap: true,
        nodeDimensionsIncludeLabels: false,
        minNodeSpacing: n > 250 ? 24 : 38,
        concentric: (node) =>
          node.data("is_confirmed_fraud_node")
            ? 100
            : node.data("is_predicted_high_risk_node")
              ? 60
              : (node.data("out_degree") || 0) + (node.data("in_degree") || 0),
        levelWidth: () => 2,
      };
    } else if (layoutName === "breadthfirst") {
      config = {
        name: "breadthfirst",
        directed: true,
        fit: true,
        padding: 45,
        animate: false,
        avoidOverlap: true,
        nodeDimensionsIncludeLabels: false,
        spacingFactor: 1.35,
      };
    } else {
      config = {
        name: "circle",
        fit: true,
        padding: 48,
        animate: false,
        avoidOverlap: true,
        nodeDimensionsIncludeLabels: false,
        radius: Math.max(320, (n * 54) / (2 * Math.PI)),
      };
    }

    try {
      const layout = cy.layout(config);
      layout.one("layoutstop", () => {
        applyHighlights(Boolean(highlightStateRef.current.targetTxnId));
        if (!highlightStateRef.current.targetTxnId) {
          cy.fit(undefined, 36);
        }
        setZoomPct(Math.round(cy.zoom() * 100));
      });
      layout.run();
    } catch (e) {
      console.warn("[GraphCanvas] Layout fallback:", e);
    }
  };

  // Expose imperative methods to parent
  useImperativeHandle(ref, () => ({
    getCy: () => cyRef.current,
    runLayout: (mode) => runLayout(mode),
    fit: () => {
      const cy = cyRef.current;
      if (cy) {
        cy.fit(undefined, 36);
        setZoomPct(Math.round(cy.zoom() * 100));
      }
    },
    zoomIn: () => {
      const cy = cyRef.current;
      if (cy) {
        cy.zoom({ level: Math.min(cy.zoom() * 1.25, 3.5), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
      }
    },
    zoomOut: () => {
      const cy = cyRef.current;
      if (cy) {
        cy.zoom({ level: Math.max(cy.zoom() * 0.8, 0.12), renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } });
      }
    },
    applyHighlights: (anim) => applyHighlights(anim),
    exportPng: () => {
      const cy = cyRef.current;
      return cy ? cy.png({ full: true, scale: 2, bg: "#080D1A" }) : null;
    },
    addElementsNearAnchor: (anchorId, newNodes, newEdges) => {
      const cy = cyRef.current;
      if (!cy) return;
      const anchor = cy.getElementById(anchorId);
      const anchorPos = anchor.length > 0 ? anchor.position() : { x: 400, y: 300 };
      cy.batch(() => {
        newNodes.forEach((n, idx) => {
          if (cy.getElementById(n.data.id).length > 0) return;
          const angle = (idx / Math.max(newNodes.length, 1)) * 2 * Math.PI;
          const radius = 115 + (idx % 3) * 32;
          cy.add({
            group: "nodes",
            data: n.data,
            position: { x: anchorPos.x + radius * Math.cos(angle), y: anchorPos.y + radius * Math.sin(angle) },
          });
        });
        newEdges.forEach((e) => {
          if (cy.getElementById(e.data.id).length > 0) return;
          cy.add({ group: "edges", data: e.data });
        });
      });
      if (anchor.length > 0) {
        cy.animate({ fit: { eles: anchor.closedNeighborhood(), padding: 65 }, duration: 320 });
      }
    },
    focusPath: (pathAccounts, pathEdgeIds) => {
      const cy = cyRef.current;
      if (!cy) return;
      cy.elements().removeClass("path-highlight highlighted dimmed");
      pathAccounts.forEach((acc) => cy.getElementById(acc).addClass("path-highlight"));
      pathEdgeIds.forEach((id) => cy.getElementById(id).addClass("path-highlight"));
      const eles = cy.elements(".path-highlight");
      if (eles.length > 0) {
        cy.elements().difference(eles).addClass("dimmed");
        cy.animate({ fit: { eles, padding: 80 }, duration: 360 });
      }
    },
    clearPath: () => {
      const cy = cyRef.current;
      if (cy) cy.elements().removeClass("path-highlight dimmed");
    },
    applyTimelineCutoff: (cutoffTs) => {
      const cy = cyRef.current;
      if (!cy) return;
      if (!cutoffTs) {
        cy.elements().removeClass("timeline-hidden");
        return;
      }
      cy.batch(() => {
        cy.edges().forEach((edge) => {
          const ts = edge.data("timestamp") || "";
          if (ts && ts > cutoffTs) edge.addClass("timeline-hidden");
          else edge.removeClass("timeline-hidden");
        });
        cy.nodes().forEach((node) => {
          if (node.connectedEdges().not(".timeline-hidden").length === 0) node.addClass("timeline-hidden");
          else node.removeClass("timeline-hidden");
        });
      });
    },
  }));

  // Mount Cytoscape once
  useEffect(() => {
    if (!containerRef.current) return;
    const cy = cytoscape({
      container: containerRef.current,
      elements: [],
      style: buildCytoscapeStylesheet({ labelMode, showSharedDevices }),
      minZoom: 0.12,
      maxZoom: 3.5,
      wheelSensitivity: 0.25,
      textureOnViewport: true,
      hideEdgesOnViewport: false,
      boxSelectionEnabled: false,
    });
    cyRef.current = cy;

    // Debounced zoom readout update
    let zoomTimer = null;
    cy.on("zoom", () => {
      clearTimeout(zoomTimer);
      zoomTimer = setTimeout(() => setZoomPct(Math.round(cy.zoom() * 100)), 80);
    });

    // Direct DOM hover tooltip (zero React re-renders!)
    const showTip = (node) => {
      const tip = tooltipRef.current;
      const box = containerRef.current;
      if (!tip || !box) return;
      const d = node.data();
      const pos = node.renderedPosition();
      const statusText = d.is_confirmed_fraud_node
        ? "Confirmed Fraud (is_fraud=1)"
        : d.is_predicted_high_risk_node
          ? "Predicted High-Risk"
          : "Normal Activity";
      const statusColor = d.is_confirmed_fraud_node ? "#FCA5A5" : d.is_predicted_high_risk_node ? "#FDBA74" : "#34D399";
      const borderColor = d.is_confirmed_fraud_node ? "#EF4444" : d.is_predicted_high_risk_node ? "#F97316" : "#38BDF8";
      const trust = d.trust_score !== "Unknown" && d.trust_score != null ? `${d.trust_score}/100` : "Unknown";

      tip.innerHTML = `
        <div style="font-weight:700;color:#F8FAFC;margin-bottom:2px;">${d.account_id || d.id}</div>
        <div style="font-size:10.5px;color:#94A3B8;">${d.connected_count || 0} links · Trust: ${trust}</div>
        <div style="font-size:10.5px;font-weight:700;color:${statusColor};margin-top:2px;">${statusText}</div>
      `;
      tip.style.borderColor = borderColor;
      const left = Math.min(Math.max(pos.x + 14, 10), Math.max(10, box.clientWidth - 220));
      const top = Math.max(pos.y - 54, 10);
      tip.style.transform = `translate(${left}px, ${top}px)`;
      tip.style.opacity = "1";
    };

    const hideTip = () => {
      const tip = tooltipRef.current;
      if (tip) tip.style.opacity = "0";
    };

    cy.on("mouseover", "node", (evt) => {
      evt.target.addClass("hover-active");
      containerRef.current.style.cursor = "pointer";
      showTip(evt.target);
    });
    cy.on("mouseout", "node", (evt) => {
      evt.target.removeClass("hover-active");
      containerRef.current.style.cursor = "grab";
      hideTip();
    });
    cy.on("mouseover", "edge", () => {
      if (containerRef.current) containerRef.current.style.cursor = "pointer";
    });
    cy.on("mouseout", "edge", () => {
      if (containerRef.current) containerRef.current.style.cursor = "grab";
    });
    cy.on("pan zoom drag", hideTip);

    cy.on("tap", "node", (evt) => {
      const node = evt.target;
      hideTip();
      cy.elements().removeClass("highlighted dimmed");
      const hood = node.neighborhood().add(node);
      cy.elements().difference(hood).addClass("dimmed");
      hood.addClass("highlighted");
      applyHighlights(false);
      callbacksRef.current.onSelectNode?.(node.data());
    });

    cy.on("tap", "edge", (evt) => {
      evt.stopPropagation();
      const edge = evt.target;
      hideTip();
      cy.elements().removeClass("highlighted dimmed");
      const pair = edge.connectedNodes().add(edge);
      cy.elements().difference(pair).addClass("dimmed");
      pair.addClass("highlighted");
      applyHighlights(false);
      callbacksRef.current.onSelectEdge?.(edge.data());
    });

    cy.on("tap", (evt) => {
      if (evt.target === cy) {
        cy.elements().removeClass("highlighted dimmed");
        applyHighlights(false);
        callbacksRef.current.onClearSelection?.();
      }
    });

    return () => {
      clearTimeout(zoomTimer);
      cy.destroy();
      cyRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update stylesheet cleanly without recreating canvas
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.style().fromJson(buildCytoscapeStylesheet({ labelMode, showSharedDevices })).update();
  }, [labelMode, showSharedDevices]);

  // Replace elements & run layout when dataVersion updates (never on hover!)
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    if (skipNextLayoutRef?.current) {
      skipNextLayoutRef.current = false;
      applyHighlights(false);
      return;
    }

    cy.batch(() => {
      cy.elements().remove();
      if (nodes.length > 0 || edges.length > 0) {
        cy.add([...nodes, ...edges]);
      }
    });

    if (nodes.length > 0) {
      // Defer 1 frame so container dimensions are settled
      const raf = requestAnimationFrame(() => runLayout());
      return () => cancelAnimationFrame(raf);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  // Re-run layout when layout mode changes
  useEffect(() => {
    if (!cyRef.current || cyRef.current.nodes().length === 0) return;
    runLayout(activeLayout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLayout]);

  // Re-apply highlights when target or trace changes
  useEffect(() => {
    applyHighlights(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetTxnId, traceResult]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* Subtle dark dot-grid canvas surface */}
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "100%",
          cursor: "grab",
          backgroundColor: "#080D1A",
          backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Zero-rerender DOM hover tooltip */}
      <div
        ref={tooltipRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          opacity: 0,
          pointerEvents: "none",
          background: "rgba(15, 23, 42, 0.96)",
          border: "1px solid #38BDF8",
          borderRadius: "8px",
          padding: "7px 11px",
          fontSize: "11.5px",
          zIndex: 45,
          transition: "opacity 0.12s ease",
          boxShadow: "0 6px 18px rgba(0,0,0,0.5)",
          maxWidth: "220px",
        }}
      />

      {/* Floating top-right zoom controls */}
      <div style={{ position: "absolute", top: "14px", right: "14px", display: "flex", flexDirection: "column", gap: "6px", zIndex: 18 }}>
        <button
          type="button"
          title="Zoom In"
          onClick={() => cyRef.current?.zoom({ level: Math.min((cyRef.current.zoom() || 1) * 1.25, 3.5), renderedPosition: { x: cyRef.current.width() / 2, y: cyRef.current.height() / 2 } })}
          style={ctrlBtnStyle}
        >
          <FaPlus size={11} />
        </button>
        <button
          type="button"
          title="Zoom Out"
          onClick={() => cyRef.current?.zoom({ level: Math.max((cyRef.current.zoom() || 1) * 0.8, 0.12), renderedPosition: { x: cyRef.current.width() / 2, y: cyRef.current.height() / 2 } })}
          style={ctrlBtnStyle}
        >
          <FaMinus size={11} />
        </button>
        <button
          type="button"
          title="Fit to Screen"
          onClick={() => {
            cyRef.current?.fit(undefined, 36);
            setZoomPct(Math.round((cyRef.current?.zoom() || 1) * 100));
          }}
          style={{ ...ctrlBtnStyle, color: "#38BDF8" }}
        >
          <FaCompress size={12} />
        </button>
        <button
          type="button"
          title="Re-run Layout"
          onClick={() => runLayout(activeLayout)}
          style={{ ...ctrlBtnStyle, color: "#A5B4FC" }}
        >
          <FaRedo size={11} />
        </button>
      </div>

      {/* Compact bottom-right live status bar */}
      <div
        style={{
          position: "absolute",
          bottom: "14px",
          right: "14px",
          background: "rgba(15, 23, 42, 0.9)",
          border: "1px solid #1E293B",
          borderRadius: "8px",
          padding: "5px 11px",
          fontSize: "10.5px",
          color: "#94A3B8",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          zIndex: 15,
          pointerEvents: "none",
        }}
      >
        <span>
          <strong style={{ color: "#E2E8F0" }}>{nodes.length}</strong> nodes ·{" "}
          <strong style={{ color: "#E2E8F0" }}>{edges.length}</strong> edges
        </span>
        <span style={{ color: "#475569" }}>|</span>
        <span>
          Layout: <strong style={{ color: "#38BDF8", textTransform: "capitalize" }}>{effectiveLayout}</strong>
        </span>
        <span style={{ color: "#475569" }}>|</span>
        <strong style={{ color: "#E2E8F0" }}>{zoomPct}%</strong>
      </div>
    </div>
  );
});

const ctrlBtnStyle = {
  width: "34px",
  height: "34px",
  background: "rgba(30, 41, 59, 0.94)",
  border: "1px solid #334155",
  borderRadius: "8px",
  color: "#F8FAFC",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  boxShadow: "0 4px 12px rgba(0,0,0,0.35)",
};

export default GraphCanvas;
