import React from "react";
import { FaUsers, FaExchangeAlt, FaProjectDiagram, FaExclamationTriangle, FaDownload, FaSync } from "react-icons/fa";

function StatCard({ icon, iconColor, value, valueSuffix, title, subtitle }) {
  return (
    <div
      style={{
        background: "rgba(255, 255, 255, 0.14)",
        backdropFilter: "blur(6px)",
        border: "1px solid rgba(255, 255, 255, 0.2)",
        borderRadius: "16px",
        padding: "14px 18px",
        display: "flex",
        alignItems: "center",
        gap: "14px",
      }}
    >
      <div
        style={{
          width: "40px",
          height: "40px",
          borderRadius: "12px",
          background: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
          color: iconColor,
        }}
      >
        {icon}
      </div>
      <div>
        <div style={{ fontSize: "22px", fontWeight: "800", color: "#FFFFFF", lineHeight: 1, display: "flex", alignItems: "baseline", gap: "6px" }}>
          <span>{value}</span>
          {valueSuffix && (
            <span style={{ fontSize: "12.5px", fontWeight: "600", color: "rgba(255, 255, 255, 0.88)" }}>
              {valueSuffix}
            </span>
          )}
        </div>
        <div style={{ fontSize: "12.5px", fontWeight: "700", color: "#FFFFFF", marginTop: "4px" }}>{title}</div>
        <div style={{ fontSize: "11px", color: "rgba(255, 255, 255, 0.78)", marginTop: "1px" }}>{subtitle}</div>
      </div>
    </div>
  );
}

export default function GraphHeader({
  summary = {},
  loading = false,
  onRefresh,
  onExportPng,
  onExportJson,
  onExportCsv,
  liveUpdateEnabled = false,
  onToggleLiveUpdate,
}) {
  const fmt = (n) => (loading && n === undefined ? "—" : Number(n ?? 0).toLocaleString());

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #1D3A8A 0%, #2563EB 100%)",
        borderRadius: "16px",
        padding: "16px 20px",
        color: "#FFFFFF",
        boxShadow: "0 6px 20px -6px rgba(37, 99, 235, 0.28)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "19px", fontWeight: "800", letterSpacing: "-0.01em", color: "#FFFFFF" }}>
            Transaction Network Graph
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: "12px", color: "rgba(255, 255, 255, 0.85)" }}>
            See how money moves between accounts. Confirmed fraud records are shown separately from model risk scores.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={onToggleLiveUpdate}
            style={{
              background: liveUpdateEnabled ? "rgba(16, 185, 129, 0.3)" : "rgba(255,255,255,0.14)",
              border: `1px solid ${liveUpdateEnabled ? "rgba(52, 211, 153, 0.7)" : "rgba(255,255,255,0.28)"}`,
              color: "#FFFFFF",
              borderRadius: "8px",
              padding: "5px 10px",
              fontSize: "11px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: liveUpdateEnabled ? "#34D399" : "#CBD5E1" }} />
            {liveUpdateEnabled ? "Live On" : "Live"}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            style={{
              background: "rgba(255,255,255,0.14)",
              border: "1px solid rgba(255,255,255,0.28)",
              color: "#FFFFFF",
              borderRadius: "8px",
              padding: "5px 10px",
              fontSize: "11px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <FaSync size={10} /> Refresh
          </button>

          <button
            type="button"
            onClick={onExportPng}
            title="Download graph image"
            style={{
              background: "rgba(255,255,255,0.14)",
              border: "1px solid rgba(255,255,255,0.28)",
              color: "#FFFFFF",
              borderRadius: "8px",
              padding: "5px 9px",
              fontSize: "11px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            <FaDownload size={9} /> PNG
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            title="Download CSV"
            style={{ background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.28)", color: "#FFFFFF", borderRadius: "8px", padding: "5px 9px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}
          >
            CSV
          </button>
          <button
            type="button"
            onClick={onExportJson}
            title="Download JSON"
            style={{ background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.28)", color: "#FFFFFF", borderRadius: "8px", padding: "5px 9px", fontSize: "11px", fontWeight: 700, cursor: "pointer" }}
          >
            JSON
          </button>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "10px",
          marginTop: "14px",
        }}
      >
        <StatCard
          icon={<FaUsers size={15} />}
          iconColor="#2563EB"
          value={fmt(summary.total_dataset_accounts)}
          title="Accounts"
          subtitle="In the ledger"
        />
        <StatCard
          icon={<FaExchangeAlt size={14} />}
          iconColor="#4F46E5"
          value={fmt(summary.total_dataset_transactions)}
          title="Transactions"
          subtitle="Total records"
        />
        <StatCard
          icon={<FaProjectDiagram size={14} />}
          iconColor="#0D9488"
          value={fmt(summary.displayed_accounts)}
          valueSuffix="accounts"
          title="Shown Now"
          subtitle={`${fmt(summary.displayed_transactions)} payments`}
        />
        <StatCard
          icon={<FaExclamationTriangle size={14} />}
          iconColor="#DC2626"
          value={fmt(summary.displayed_suspicious)}
          valueSuffix={`of ${fmt(summary.total_dataset_suspicious)}`}
          title="Confirmed Fraud"
          subtitle="Actual fraud labels"
        />
      </div>
    </div>
  );
}
