import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import API from "../api";
import {
  FaSearch,
  FaExclamationTriangle,
  FaCheckCircle,
  FaTimes,
  FaPlay,
  FaPause,
  FaRoute,
  FaLayerGroup,
  FaMicrochip,
  FaFilter,
} from "react-icons/fa";
import GraphHeader from "./graph/GraphHeader";
import GraphCanvas from "./graph/GraphCanvas";
import { formatINR } from "./graph/graphStyles";
import { NodeDetailsPanel, EdgeDetailsPanel } from "./graph/GraphPanels";
import { AccountAuditModal, FraudDossierModal } from "./graph/GraphModals";

const EMPTY_DATA = {
  summary: {
    total_dataset_accounts: 0,
    total_dataset_transactions: 0,
    total_dataset_suspicious: 0,
    total_shared_devices: 0,
    displayed_accounts: 0,
    displayed_transactions: 0,
    displayed_edges: 0,
    displayed_suspicious: 0,
    is_aggregated: false,
  },
  patterns: {},
  nodes: [],
  edges: [],
};

const PILL_BASE = {
  borderRadius: "9999px",
  padding: "5px 12px",
  fontSize: "11.5px",
  fontWeight: "600",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  transition: "all 0.15s ease",
};

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function TransactionGraph({ initialTxnId, onClearTargetTxn }) {
  const [graphData, setGraphData] = useState(EMPTY_DATA);
  const [dataVersion, setDataVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Core Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState("recent");
  const [patternFilter, setPatternFilter] = useState("all");
  const [limit, setLimit] = useState(100);
  const [confirmedFraudOnly, setConfirmedFraudOnly] = useState(false);
  const [minAmount, setMinAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [newDeviceOnly, setNewDeviceOnly] = useState(false);
  const [sharedDeviceOverlay, setSharedDeviceOverlay] = useState(false);
  const [sharedDeviceOnly, setSharedDeviceOnly] = useState(false);
  const [aggregateEdges, setAggregateEdges] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showTools, setShowTools] = useState(false);

  // Visual & Layout Controls
  const [labelMode, setLabelMode] = useState("smart");
  const [activeLayout, setActiveLayout] = useState("auto");
  const [legendCollapsed, setLegendCollapsed] = useState(false);
  const [liveUpdateEnabled, setLiveUpdateEnabled] = useState(false);

  // Targeted transaction highlight
  const [targetTxnId, setTargetTxnId] = useState(initialTxnId || "");

  // Fund-Flow Path Tracer
  const [showPathTracer, setShowPathTracer] = useState(false);
  const [traceSource, setTraceSource] = useState("");
  const [traceTarget, setTraceTarget] = useState("");
  const [traceResult, setTraceResult] = useState(null);
  const [tracing, setTracing] = useState(false);

  // Timeline Replay
  const [timelineEnabled, setTimelineEnabled] = useState(false);
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const [timelineIndex, setTimelineIndex] = useState(0);

  // Account expansion & feedback
  const [expandedAccounts, setExpandedAccounts] = useState(new Set());
  const [expandingAccountId, setExpandingAccountId] = useState(null);
  const [toast, setToast] = useState(null);

  // Selection & Modals (no hoveredNode state — handled directly in DOM inside GraphCanvas!)
  const [selectedNode, setSelectedNode] = useState(null);
  const [selectedEdge, setSelectedEdge] = useState(null);
  const [investigatingAccount, setInvestigatingAccount] = useState(null);
  const [accountAuditDetail, setAccountAuditDetail] = useState(null);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [investigatingFraudTxn, setInvestigatingFraudTxn] = useState(null);

  const canvasRef = useRef(null);
  const reqSeqRef = useRef(0);
  const skipNextLayoutRef = useRef(false);

  const showToast = useCallback((text, isError = false, extra = {}) => {
    setToast({ text, isError, ...extra });
  }, []);

  // Sorted timestamps for timeline replay
  const sortedEdgeTimeline = useMemo(() => {
    return (graphData.edges || [])
      .map((e) => ({ id: e.data.id, ts: e.data.timestamp || "" }))
      .filter((x) => x.ts)
      .sort((a, b) => a.ts.localeCompare(b.ts));
  }, [graphData.edges]);

  // Apply timeline cutoff imperatively without re-rendering canvas
  useEffect(() => {
    if (!timelineEnabled || sortedEdgeTimeline.length === 0) {
      canvasRef.current?.applyTimelineCutoff(null);
      return;
    }
    const cutoff = sortedEdgeTimeline[Math.min(timelineIndex, sortedEdgeTimeline.length - 1)]?.ts || null;
    canvasRef.current?.applyTimelineCutoff(cutoff);
  }, [timelineEnabled, timelineIndex, sortedEdgeTimeline]);

  // Auto-play timer
  useEffect(() => {
    if (!timelineEnabled || !timelinePlaying || sortedEdgeTimeline.length === 0) return;
    const timer = setInterval(() => {
      setTimelineIndex((prev) => {
        if (prev >= sortedEdgeTimeline.length - 1) {
          setTimelinePlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 280);
    return () => clearInterval(timer);
  }, [timelineEnabled, timelinePlaying, sortedEdgeTimeline.length]);

  const fetchGraph = useCallback(
    async (overrides = {}) => {
      const seq = ++reqSeqRef.current;
      try {
        if (!overrides.silent) setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        params.append("limit", String(overrides.limit ?? limit));
        const q = overrides.search !== undefined ? overrides.search : searchQuery.trim();
        if (q) params.append("search", q);
        if (riskFilter !== "ALL") params.append("risk_level", riskFilter);
        if (sortBy) params.append("sort_by", sortBy);
        if (confirmedFraudOnly) params.append("suspicious_only", "true");
        if (patternFilter !== "all") params.append("pattern", patternFilter);
        if (minAmount && Number(minAmount) > 0) params.append("min_amount", minAmount);
        if (startDate) params.append("start_date", startDate);
        if (endDate) params.append("end_date", endDate);
        if (newDeviceOnly) params.append("new_device_only", "true");
        if (sharedDeviceOnly) params.append("shared_device_only", "true");
        if (aggregateEdges) params.append("aggregate", "true");

        const txn = overrides.transactionId !== undefined ? overrides.transactionId : targetTxnId;
        if (txn && !q) params.append("transaction_id", txn);

        const res = await API.get(`/api/graph?${params.toString()}`);
        if (seq !== reqSeqRef.current || !res.data) return;

        skipNextLayoutRef.current = Boolean(overrides.silent);
        setGraphData(res.data);
        setDataVersion((v) => v + 1);

        if (overrides.selectTxnId) {
          const match = res.data.edges?.find(
            (e) => String(e.data?.id || "").toLowerCase() === overrides.selectTxnId.toLowerCase()
          );
          if (match) setSelectedEdge(match.data);
          else showToast(`Transaction ${overrides.selectTxnId} could not be loaded.`, true);
        }
      } catch (err) {
        if (seq === reqSeqRef.current) {
          console.error("Failed to fetch graph:", err);
          setError("Unable to load transaction graph data.");
        }
      } finally {
        if (seq === reqSeqRef.current && !overrides.silent) setLoading(false);
      }
    },
    [
      limit,
      searchQuery,
      riskFilter,
      sortBy,
      confirmedFraudOnly,
      patternFilter,
      minAmount,
      startDate,
      endDate,
      newDeviceOnly,
      sharedDeviceOnly,
      aggregateEdges,
      targetTxnId,
      showToast,
    ]
  );

  // Initial & filter-reactive load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const effectiveTxn = initialTxnId || urlParams.get("txn");
    if (effectiveTxn) {
      setTargetTxnId(effectiveTxn);
      fetchGraph({ transactionId: effectiveTxn, selectTxnId: effectiveTxn });
    } else {
      fetchGraph();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialTxnId,
    riskFilter,
    sortBy,
    confirmedFraudOnly,
    patternFilter,
    limit,
    newDeviceOnly,
    sharedDeviceOnly,
    aggregateEdges,
    startDate,
    endDate,
  ]);

  // Opt-in live graph auto-sync polling
  useEffect(() => {
    if (!liveUpdateEnabled) return;
    const interval = setInterval(() => fetchGraph({ silent: true }), 15000);
    return () => clearInterval(interval);
  }, [liveUpdateEnabled, fetchGraph]);

  // Incremental account expansion (preserves existing layout!)
  const expandAccountHistory = async (accountId, customLimit = 60) => {
    if (!accountId) return;
    const cleanId = accountId.trim().toUpperCase();
    setExpandingAccountId(cleanId);
    try {
      const res = await API.get(`/api/graph/account/${encodeURIComponent(cleanId)}/history?limit=${customLimit}`);
      const historyData = res.data;
      if (!historyData?.found) {
        showToast(`Account not found: ${cleanId}`, true);
        return;
      }

      const existingNodeIds = new Set(graphData.nodes.map((n) => n.data.id));
      const existingEdgeIds = new Set(graphData.edges.map((e) => e.data.id));
      const newNodes = (historyData.nodes || []).filter((n) => !existingNodeIds.has(n.data.id));
      const newEdges = (historyData.edges || []).filter((e) => !existingEdgeIds.has(e.data.id));

      if (newNodes.length === 0 && newEdges.length === 0) {
        showToast(`All loaded history for ${cleanId} is already on screen (${historyData.total_transactions} total).`, false, {
          accountId: cleanId,
          hasMore: historyData.has_more,
          remaining: historyData.remaining_count,
          currentLimit: customLimit,
        });
        return;
      }

      canvasRef.current?.addElementsNearAnchor(cleanId, newNodes, newEdges);
      skipNextLayoutRef.current = true;
      setGraphData((prev) => {
        const mergedNodes = [...prev.nodes, ...newNodes];
        const mergedEdges = [...prev.edges, ...newEdges];
        return {
          ...prev,
          nodes: mergedNodes,
          edges: mergedEdges,
          summary: {
            ...prev.summary,
            displayed_accounts: mergedNodes.length,
            displayed_transactions: (prev.summary.displayed_transactions || 0) + newEdges.length,
            displayed_edges: mergedEdges.length,
          },
        };
      });
      setDataVersion((v) => v + 1);
      setExpandedAccounts((prev) => new Set([...prev, cleanId]));
      showToast(`Expanded ${newEdges.length} new transaction(s) for ${cleanId}.`, false, {
        accountId: cleanId,
        hasMore: historyData.has_more,
        remaining: historyData.remaining_count,
        currentLimit: customLimit,
      });
    } catch {
      showToast(`Unable to expand history for ${cleanId}.`, true);
    } finally {
      setExpandingAccountId(null);
    }
  };

  // Fund-Flow Shortest Path Tracer
  const handleTracePath = async (e) => {
    if (e) e.preventDefault();
    if (!traceSource.trim() || !traceTarget.trim()) return;
    setTracing(true);
    try {
      const res = await API.get(
        `/api/graph/trace-path?source=${encodeURIComponent(traceSource.trim())}&target=${encodeURIComponent(traceTarget.trim())}`
      );
      const data = res.data;
      setTraceResult(data);
      if (!data.found) {
        showToast(data.message || data.error || "No path found.", true);
        return;
      }

      const existingNodeIds = new Set(graphData.nodes.map((n) => n.data.id));
      const existingEdgeIds = new Set(graphData.edges.map((ed) => ed.data.id));
      const newNodes = data.nodes.filter((n) => !existingNodeIds.has(n.data.id));
      const newEdges = data.edges.filter((ed) => !existingEdgeIds.has(ed.data.id));

      if (newNodes.length > 0 || newEdges.length > 0) {
        canvasRef.current?.addElementsNearAnchor(data.source, newNodes, newEdges);
        skipNextLayoutRef.current = true;
        setGraphData((prev) => ({
          ...prev,
          nodes: [...prev.nodes, ...newNodes],
          edges: [...prev.edges, ...newEdges],
        }));
        setDataVersion((v) => v + 1);
      }

      canvasRef.current?.focusPath(
        data.path_accounts,
        data.edges.map((ed) => ed.data.id)
      );

      showToast(
        `Path found: ${data.hops} hop(s) · ${formatINR(data.total_volume)}${data.contains_confirmed_fraud ? " · Contains CONFIRMED FRAUD" : ""}`,
        false
      );
    } catch (err) {
      showToast(err.response?.data?.error || "Failed to trace fund-flow path.", true);
    } finally {
      setTracing(false);
    }
  };

  const clearTracePath = () => {
    setTraceResult(null);
    canvasRef.current?.clearPath();
  };

  const resetAllFilters = () => {
    setSearchQuery("");
    setRiskFilter("ALL");
    setSortBy("recent");
    setPatternFilter("all");
    setConfirmedFraudOnly(false);
    setMinAmount("");
    setStartDate("");
    setEndDate("");
    setNewDeviceOnly(false);
    setSharedDeviceOnly(false);
    setSharedDeviceOverlay(false);
    setAggregateEdges(false);
    setLimit(100);
    setActiveLayout("auto");
    setLabelMode("smart");
    setTargetTxnId("");
    setSelectedNode(null);
    setSelectedEdge(null);
    setExpandedAccounts(new Set());
    setTraceResult(null);
    setTimelineEnabled(false);
    setTimelinePlaying(false);
    setToast(null);
    if (onClearTargetTxn) onClearTargetTxn();
    setTimeout(() => fetchGraph({ search: "", transactionId: "" }), 0);
  };

  const handleInvestigateAccount = async (accountId) => {
    setLoadingAudit(true);
    setInvestigatingAccount(accountId);
    try {
      const res = await API.get(`/api/graph/account/${encodeURIComponent(accountId)}`);
      setAccountAuditDetail(res.data);
    } catch {
      setAccountAuditDetail({ found: false, account_id: accountId });
    } finally {
      setLoadingAudit(false);
    }
  };

  const handleExportPng = () => {
    const png = canvasRef.current?.exportPng();
    if (!png) return;
    const a = document.createElement("a");
    a.href = png;
    a.download = `upi-payguard-graph-${Date.now()}.png`;
    a.click();
  };

  const handleExportJson = () => {
    downloadFile(JSON.stringify(graphData, null, 2), `upi-payguard-graph-${Date.now()}.json`, "application/json");
  };

  const handleExportCsv = () => {
    const header = "transaction_id,sender_account,receiver_account,amount,timestamp,risk_score,risk_level,is_fraud,device_id,is_new_device,is_shared_device\n";
    const rows = (graphData.edges || [])
      .map((e) => {
        const d = e.data;
        return [
          d.id,
          d.source,
          d.target,
          d.amount,
          d.timestamp,
          d.risk_score,
          d.risk_level,
          d.is_fraud ?? "",
          d.device_id ?? "",
          d.is_new_device ? 1 : 0,
          d.is_shared_device ? 1 : 0,
        ].join(",");
      })
      .join("\n");
    downloadFile(header + rows, `upi-payguard-graph-${Date.now()}.csv`, "text/csv;charset=utf-8;");
  };

  const handleSelectNode = useCallback((nodeData) => {
    setSelectedNode(nodeData);
    setSelectedEdge(null);
  }, []);

  const handleSelectEdge = useCallback((edgeData) => {
    setSelectedEdge(edgeData);
    setSelectedNode(null);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedNode(null);
    setSelectedEdge(null);
  }, []);

  const activeFilterCount = [confirmedFraudOnly, minAmount, startDate, endDate, newDeviceOnly, sharedDeviceOnly].filter(Boolean).length;

  const patternPills = [
    { key: "all", label: "All", count: null },
    { key: "multi_hop", label: "Multi-Hop", count: graphData.patterns?.multi_hop_count ?? 0, tip: "Money passed A → B → C within 12 hours" },
    { key: "circular", label: "Circular Loops", count: graphData.patterns?.circular_count ?? 0, tip: "Money sent back and forth within 7 days" },
    { key: "fan_in", label: "Fan-In", count: graphData.patterns?.fan_in_count ?? 0, tip: "10+ senders paying one account within 72 hours" },
    { key: "fan_out", label: "Fan-Out", count: graphData.patterns?.fan_out_count ?? 0, tip: "One account paying 10+ receivers within 72 hours" },
    { key: "rapid", label: "Rapid Bursts", count: graphData.patterns?.rapid_count ?? 0, tip: "5+ payments within 10 minutes from one sender" },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "14px", width: "100%", fontFamily: "'Inter', system-ui, sans-serif" }}>
      <GraphHeader
        summary={graphData.summary}
        loading={loading}
        onRefresh={() => fetchGraph()}
        onExportPng={handleExportPng}
        onExportCsv={handleExportCsv}
        onExportJson={handleExportJson}
        liveUpdateEnabled={liveUpdateEnabled}
        onToggleLiveUpdate={() => setLiveUpdateEnabled((v) => !v)}
      />

      {toast && (
        <div
          style={{
            background: toast.isError ? "#FEF2F2" : "#ECFDF5",
            border: `1px solid ${toast.isError ? "#FECACA" : "#A7F3D0"}`,
            borderRadius: "10px",
            padding: "9px 14px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            color: toast.isError ? "#B91C1C" : "#047857",
            fontSize: "12px",
            fontWeight: 600,
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {toast.isError ? <FaExclamationTriangle /> : <FaCheckCircle />}
            <span>{toast.text}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {toast.hasMore && (
              <button
                type="button"
                onClick={() => expandAccountHistory(toast.accountId, (toast.currentLimit || 60) + 60)}
                style={{ background: "#0284C7", border: "none", color: "#FFFFFF", padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}
              >
                Load More ({toast.remaining} left)
              </button>
            )}
            <button type="button" onClick={() => setToast(null)} style={{ background: "transparent", border: "none", color: "#64748B", cursor: "pointer" }}>
              <FaTimes />
            </button>
          </div>
        </div>
      )}

      {/* TOOLBAR CARD */}
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: "16px",
          border: "1px solid #E2E8F0",
          boxShadow: "0 4px 14px rgba(15, 23, 42, 0.03)",
          padding: "14px 18px",
          display: "flex",
          flexDirection: "column",
          gap: "11px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchGraph();
            }}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              border: "1px solid #E2E8F0",
              borderRadius: "10px",
              padding: "7px 12px",
              flex: "1 1 220px",
              maxWidth: "320px",
              background: "#F8FAFC",
            }}
          >
            <FaSearch color="#94A3B8" size={12} />
            <input
              type="text"
              placeholder="Search Account, TXN, or DEV ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ border: "none", outline: "none", fontSize: "12.5px", width: "100%", background: "transparent", color: "#0F172A" }}
            />
            {searchQuery && (
              <button type="button" onClick={() => { setSearchQuery(""); fetchGraph({ search: "" }); }} style={{ background: "transparent", border: "none", color: "#94A3B8", cursor: "pointer", padding: 0 }}>
                <FaTimes size={11} />
              </button>
            )}
          </form>

          <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
            <label style={selectWrap}>
              Risk:
              <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} style={selectStyle}>
                <option value="ALL">All</option>
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </label>

            <label style={selectWrap}>
              Sort:
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} style={selectStyle}>
                <option value="recent">Most Recent</option>
                <option value="risk_desc">Highest Risk</option>
                <option value="fraud_first">Fraud First</option>
                <option value="amount_desc">Highest Amount</option>
                <option value="default">TXN ID Order</option>
              </select>
            </label>

            <label style={selectWrap}>
              Show:
              <select value={limit} onChange={(e) => setLimit(Number(e.target.value))} style={selectStyle}>
                {[50, 100, 200, 350, 500, 750, 1000].map((v) => (
                  <option key={v} value={v}>{v} txs</option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setShowTools((v) => !v)}
              style={{
                background: showTools || activeFilterCount > 0 || aggregateEdges || sharedDeviceOverlay || showPathTracer ? "#EFF6FF" : "#FFFFFF",
                border: `1px solid ${showTools || activeFilterCount > 0 || aggregateEdges || sharedDeviceOverlay || showPathTracer ? "#93C5FD" : "#E2E8F0"}`,
                color: "#1D4ED8",
                borderRadius: "9px",
                padding: "6px 12px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <FaFilter size={10} /> {showTools ? "Hide Tools" : "More Tools"}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>

            <button type="button" onClick={resetAllFilters} style={{ background: "#FFFFFF", border: "1px solid #E2E8F0", color: "#475569", borderRadius: "9px", padding: "6px 11px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
              Reset
            </button>
          </div>
        </div>

        {/* Collapsible Secondary Tools Drawer */}
        {showTools && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "10px", padding: "9px 12px", fontSize: "12px" }}>
            <label style={selectWrap}>
              Layout:
              <select value={activeLayout} onChange={(e) => setActiveLayout(e.target.value)} style={selectStyle}>
                <option value="auto">Auto</option>
                <option value="concentric">Concentric</option>
                <option value="cose">Force</option>
                <option value="breadthfirst">Flow</option>
                <option value="circle">Circle</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => setLabelMode((m) => (m === "smart" ? "all" : m === "all" ? "off" : "smart"))}
              style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", color: "#2563EB", borderRadius: "9px", padding: "6px 11px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}
            >
              Labels: {labelMode.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => setAggregateEdges((v) => !v)}
              style={{
                background: aggregateEdges ? "#0F172A" : "#FFFFFF",
                border: `1px solid ${aggregateEdges ? "#0F172A" : "#E2E8F0"}`,
                color: aggregateEdges ? "#FFFFFF" : "#334155",
                borderRadius: "9px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <FaLayerGroup size={11} /> Group Edges
            </button>

            <button
              type="button"
              onClick={() => setShowPathTracer((v) => !v)}
              style={{
                background: showPathTracer ? "#0891B2" : "#FFFFFF",
                border: `1px solid ${showPathTracer ? "#0891B2" : "#E2E8F0"}`,
                color: showPathTracer ? "#FFFFFF" : "#334155",
                borderRadius: "9px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <FaRoute size={11} /> Trace Path
            </button>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((v) => !v)}
              style={{
                background: showAdvancedFilters || activeFilterCount > 0 ? "#FEF3C7" : "#FFFFFF",
                border: `1px solid ${showAdvancedFilters || activeFilterCount > 0 ? "#F59E0B" : "#E2E8F0"}`,
                color: "#0F172A",
                borderRadius: "9px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <FaFilter size={10} /> Extra Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !timelineEnabled;
                setTimelineEnabled(next);
                setTimelinePlaying(false);
                if (next) setTimelineIndex(Math.max(0, sortedEdgeTimeline.length - 1));
              }}
              style={{
                background: timelineEnabled ? "#2563EB" : "#FFFFFF",
                color: timelineEnabled ? "#FFFFFF" : "#334155",
                border: `1px solid ${timelineEnabled ? "#2563EB" : "#E2E8F0"}`,
                borderRadius: "9px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
              }}
            >
              <FaPlay size={9} /> Replay
            </button>
          </div>
        )}

        {showAdvancedFilters && (
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: "10px", padding: "9px 14px", fontSize: "12px" }}>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 700, color: "#DC2626", cursor: "pointer" }}>
              <input type="checkbox" checked={confirmedFraudOnly} onChange={(e) => setConfirmedFraudOnly(e.target.checked)} />
              Confirmed Fraud Only
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#475569" }}>
              Min ₹:
              <input
                type="number"
                min="0"
                placeholder="50000"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                onBlur={() => fetchGraph()}
                onKeyDown={(e) => e.key === "Enter" && fetchGraph()}
                style={{ width: "90px", border: "1px solid #CBD5E1", borderRadius: "6px", padding: "4px 7px", fontSize: "12px" }}
              />
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#475569" }}>
              From:
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ border: "1px solid #CBD5E1", borderRadius: "6px", padding: "4px 6px", fontSize: "12px" }} />
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#475569" }}>
              To:
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ border: "1px solid #CBD5E1", borderRadius: "6px", padding: "4px 6px", fontSize: "12px" }} />
            </label>
          </div>
        )}

        {showPathTracer && (
          <form onSubmit={handleTracePath} style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", background: "#ECFEFF", border: "1px solid #A5F3FC", borderRadius: "10px", padding: "9px 14px", fontSize: "12px" }}>
            <strong style={{ color: "#0E7490" }}>Fund-Flow Shortest Path:</strong>
            <input type="text" placeholder="Source (e.g. ACC_0597)" value={traceSource} onChange={(e) => setTraceSource(e.target.value)} style={{ border: "1px solid #67E8F9", borderRadius: "7px", padding: "5px 9px", fontSize: "12px", width: "160px" }} />
            <span style={{ color: "#0891B2", fontWeight: 700 }}>→</span>
            <input type="text" placeholder="Target (e.g. ACC_0277)" value={traceTarget} onChange={(e) => setTraceTarget(e.target.value)} style={{ border: "1px solid #67E8F9", borderRadius: "7px", padding: "5px 9px", fontSize: "12px", width: "160px" }} />
            <button type="submit" disabled={tracing} style={{ background: "#0891B2", color: "#FFFFFF", border: "none", borderRadius: "7px", padding: "6px 14px", fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>
              {tracing ? "Tracing..." : "Find Path"}
            </button>
            {traceResult && (
              <button type="button" onClick={clearTracePath} style={{ background: "#FFFFFF", color: "#0E7490", border: "1px solid #67E8F9", borderRadius: "7px", padding: "6px 10px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>
                Clear Path
              </button>
            )}
          </form>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "10.5px", fontWeight: 800, color: "#64748B", letterSpacing: "0.06em" }}>PATTERNS</span>
          {patternPills.map((p) => {
            const active = patternFilter === p.key;
            return (
              <button
                key={p.key}
                type="button"
                title={p.tip || ""}
                onClick={() => setPatternFilter(active && p.key !== "all" ? "all" : p.key)}
                style={{
                  ...PILL_BASE,
                  background: active ? "#0F172A" : "#FFFFFF",
                  color: active ? "#FFFFFF" : "#334155",
                  border: `1px solid ${active ? "#0F172A" : "#E2E8F0"}`,
                }}
              >
                <span>{p.label}</span>
                {p.count !== null && (
                  <span style={{ color: active ? "#94A3B8" : "#64748B", fontWeight: 700 }}>
                    {loading && Object.keys(graphData.patterns || {}).length === 0 ? "—" : Number(p.count).toLocaleString()}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {timelineEnabled && sortedEdgeTimeline.length > 0 && (
        <div style={{ background: "#0F172A", borderRadius: "12px", padding: "10px 16px", display: "flex", alignItems: "center", gap: "12px", color: "#F8FAFC", fontSize: "12px" }}>
          <button
            type="button"
            onClick={() => {
              if (timelineIndex >= sortedEdgeTimeline.length - 1) setTimelineIndex(0);
              setTimelinePlaying((v) => !v);
            }}
            style={{ background: "#2563EB", border: "none", color: "#FFFFFF", borderRadius: "8px", width: "32px", height: "32px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            {timelinePlaying ? <FaPause size={11} /> : <FaPlay size={11} />}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, sortedEdgeTimeline.length - 1)}
            value={Math.min(timelineIndex, sortedEdgeTimeline.length - 1)}
            onChange={(e) => {
              setTimelinePlaying(false);
              setTimelineIndex(Number(e.target.value));
            }}
            style={{ flex: 1, cursor: "pointer" }}
          />
          <span style={{ fontFamily: "monospace", color: "#38BDF8", fontSize: "11.5px", minWidth: "175px", textAlign: "right" }}>
            {sortedEdgeTimeline[Math.min(timelineIndex, sortedEdgeTimeline.length - 1)]?.ts} ({timelineIndex + 1}/{sortedEdgeTimeline.length})
          </span>
        </div>
      )}

      {/* HIGH-PERFORMANCE CANVAS CONTAINER */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "700px",
          background: "#080D1A",
          border: "1px solid #1E293B",
          borderRadius: "16px",
          overflow: "hidden",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.28)",
        }}
      >
        <GraphCanvas
          ref={canvasRef}
          nodes={graphData.nodes}
          edges={graphData.edges}
          dataVersion={dataVersion}
          activeLayout={activeLayout}
          patternFilter={patternFilter}
          labelMode={labelMode}
          showSharedDevices={sharedDeviceOverlay}
          targetTxnId={targetTxnId}
          traceResult={traceResult}
          skipNextLayoutRef={skipNextLayoutRef}
          onSelectNode={handleSelectNode}
          onSelectEdge={handleSelectEdge}
          onClearSelection={handleClearSelection}
        />

        {loading && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(8,13,26,0.72)", backdropFilter: "blur(3px)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 35, gap: "10px" }}>
            <div style={{ width: "40px", height: "40px", borderRadius: "50%", border: "4px solid #1E293B", borderTopColor: "#38BDF8", animation: "spin 0.9s linear infinite" }} />
            <div style={{ color: "#F8FAFC", fontSize: "13px", fontWeight: 600 }}>Loading Transaction Network...</div>
          </div>
        )}

        {error && !loading && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(8,13,26,0.9)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#FCA5A5", gap: "10px", zIndex: 30 }}>
            <FaExclamationTriangle size={32} />
            <div style={{ fontWeight: 700 }}>{error}</div>
            <button type="button" onClick={() => fetchGraph()} style={{ background: "#2563EB", color: "#FFFFFF", border: "none", padding: "8px 16px", borderRadius: "8px", cursor: "pointer", fontWeight: 700 }}>
              Retry
            </button>
          </div>
        )}

        {!loading && !error && graphData.nodes.length === 0 && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(8,13,26,0.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#94A3B8", gap: "12px", zIndex: 25 }}>
            <FaExclamationTriangle size={32} color="#F59E0B" />
            <div style={{ fontSize: "16px", fontWeight: 700, color: "#F8FAFC" }}>No transactions match the active filters</div>
            <button type="button" onClick={resetAllFilters} style={{ background: "#0284C7", color: "#FFFFFF", border: "none", padding: "8px 18px", borderRadius: "8px", fontWeight: 600, cursor: "pointer" }}>
              Reset Filters
            </button>
          </div>
        )}

        {/* Collapsible Legend */}
        <div
          onClick={() => setLegendCollapsed((v) => !v)}
          style={{
            position: "absolute",
            bottom: "14px",
            left: "14px",
            background: "rgba(15, 23, 42, 0.94)",
            border: "1px solid #1E293B",
            borderRadius: "10px",
            padding: "8px 12px",
            fontSize: "10.5px",
            color: "#E2E8F0",
            zIndex: 18,
            display: "flex",
            flexDirection: "column",
            gap: legendCollapsed ? "0px" : "4px",
            cursor: "pointer",
            maxWidth: "280px",
          }}
        >
          <div style={{ fontWeight: 700, color: "#94A3B8", textTransform: "uppercase", fontSize: "9.5px", display: "flex", justifyContent: "space-between", gap: "12px" }}>
            <span>Legend</span>
            <span>{legendCollapsed ? "▶" : "▼"}</span>
          </div>
          {!legendCollapsed && (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}><span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#0284C7", border: "2px solid #38BDF8" }} /> Normal Account (size = links)</div>
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}><span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#EA580C", border: "2px solid #FED7AA" }} /> <span style={{ color: "#FDBA74" }}>Predicted High-Risk (Octagon)</span></div>
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}><span style={{ width: "10px", height: "10px", borderRadius: "2px", transform: "rotate(45deg)", background: "#DC2626", border: "2px solid #FEE2E2" }} /> <span style={{ color: "#FCA5A5", fontWeight: 700 }}>Confirmed Fraud (actual record)</span></div>
              <div style={{ height: "1px", background: "#334155", margin: "2px 0" }} />
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}><span style={{ width: "14px", height: "2px", background: "#0EA5E9" }} /> Low · <span style={{ width: "14px", height: "2.5px", background: "#EAB308" }} /> Med · <span style={{ width: "14px", borderTop: "2px dashed #F97316" }} /> High · <span style={{ width: "14px", height: "3px", background: "#EF4444" }} /> Crit/Fraud</div>
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}><span style={{ width: "14px", borderTop: "2px dotted #10B981" }} /> Live · <span style={{ width: "14px", height: "3px", background: "#22D3EE" }} /> Traced Path</div>
            </>
          )}
        </div>

        <NodeDetailsPanel
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
          onExpand={(id) => expandAccountHistory(id)}
          expanding={expandingAccountId === selectedNode?.account_id}
          isExpanded={expandedAccounts.has(selectedNode?.account_id)}
          onInvestigate={handleInvestigateAccount}
          onSetTraceSource={(id) => {
            setTraceSource(id);
            setShowPathTracer(true);
          }}
          onSetTraceTarget={(id) => {
            setTraceTarget(id);
            setShowPathTracer(true);
          }}
        />
        <EdgeDetailsPanel
          edge={selectedEdge}
          onClose={() => setSelectedEdge(null)}
          onExpandAccount={(id) => expandAccountHistory(id)}
          expandingAccountId={expandingAccountId}
          expandedAccounts={expandedAccounts}
          onSelectUnderlyingTx={(tx) => setSelectedEdge({ ...tx, is_aggregated: false })}
        />
      </div>

      <AccountAuditModal
        accountId={investigatingAccount}
        detail={accountAuditDetail}
        loading={loadingAudit}
        onClose={() => {
          setInvestigatingAccount(null);
          setAccountAuditDetail(null);
        }}
        onExploreCounterparty={(cp) => expandAccountHistory(cp)}
        onInspectFraudTxn={(t) => setInvestigatingFraudTxn(t)}
      />
      <FraudDossierModal
        txn={investigatingFraudTxn}
        onClose={() => setInvestigatingFraudTxn(null)}
        onViewInGraph={(id) => {
          setInvestigatingFraudTxn(null);
          setInvestigatingAccount(null);
          setAccountAuditDetail(null);
          setTargetTxnId(id);
          fetchGraph({ transactionId: id, selectTxnId: id });
        }}
      />
    </div>
  );
}

const selectWrap = {
  display: "flex",
  alignItems: "center",
  gap: "5px",
  border: "1px solid #E2E8F0",
  borderRadius: "9px",
  padding: "6px 10px",
  fontSize: "12px",
  color: "#64748B",
  background: "#FFFFFF",
};

const selectStyle = {
  border: "none",
  fontWeight: 700,
  color: "#0F172A",
  outline: "none",
  background: "transparent",
  cursor: "pointer",
};

export default TransactionGraph;
