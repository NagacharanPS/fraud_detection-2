import React, { useEffect } from "react";
import { FaTimes, FaCompass, FaShieldAlt, FaHistory, FaArrowRight, FaInfoCircle, FaRoute } from "react-icons/fa";
import { formatINR, getRiskStyle } from "./graphStyles";

export function NodeDetailsPanel({
  node,
  onClose,
  onExpand,
  expanding,
  isExpanded,
  onInvestigate,
  onSetTraceSource,
  onSetTraceTarget,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!node) return null;

  return (
    <div
      style={{
        position: "absolute",
        top: "12px",
        right: "58px",
        width: "min(330px, calc(100% - 72px))",
        maxHeight: "calc(100% - 62px)",
        background: "rgba(15, 23, 42, 0.96)",
        border: "1px solid #334155",
        backdropFilter: "blur(12px)",
        borderRadius: "14px",
        padding: "16px",
        color: "#F8FAFC",
        zIndex: 25,
        boxShadow: "0 12px 36px rgba(0,0,0,0.65)",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: "10px", color: "#94A3B8", fontWeight: 700, textTransform: "uppercase" }}>
            Account Details
          </div>
          <div style={{ fontSize: "18px", fontWeight: 800, color: "#38BDF8" }}>{node.account_id}</div>
          {node.is_verified_identity && node.account_name && (
            <div style={{ fontSize: "12px", color: "#E2E8F0", fontWeight: 600 }}>{node.account_name}</div>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close (Esc)"
          style={{ background: "transparent", border: "none", color: "#94A3B8", cursor: "pointer", padding: "2px" }}
        >
          <FaTimes />
        </button>
      </div>

      {/* Clear separation of Ground Truth vs Predicted Risk */}
      <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
        {node.is_confirmed_fraud_node ? (
          <span style={{ background: "rgba(239,68,68,0.22)", color: "#FCA5A5", border: "1px solid rgba(239,68,68,0.45)", padding: "2px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 800 }}>
            CONFIRMED FRAUD TX ({node.confirmed_fraud_tx_count || 1})
          </span>
        ) : node.is_predicted_high_risk_node ? (
          <span style={{ background: "rgba(249,115,22,0.2)", color: "#FDBA74", border: "1px solid rgba(249,115,22,0.4)", padding: "2px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 700 }}>
            PREDICTED HIGH RISK
          </span>
        ) : (
          <span style={{ background: "rgba(16,185,129,0.18)", color: "#34D399", padding: "2px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 700 }}>
            NORMAL ACTIVITY
          </span>
        )}
        <span style={{ background: "rgba(56,189,248,0.14)", color: "#38BDF8", padding: "2px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 600 }}>
          Trust: {node.trust_score !== "Unknown" && node.trust_score != null ? `${node.trust_score}/100` : "Unknown"}
        </span>
      </div>

      {node.is_live_demo_account && (
        <div style={{ background: "rgba(245,158,11,0.14)", border: "1px solid rgba(245,158,11,0.35)", borderRadius: "8px", padding: "7px 10px", color: "#FDE68A", fontSize: "11px", display: "flex", alignItems: "center", gap: "6px" }}>
          <FaInfoCircle /> <span>Live demo account — no historical ledger records</span>
        </div>
      )}

      {node.patterns?.length > 0 && (
        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
          {node.patterns.map((p, i) => (
            <span key={i} style={{ background: "rgba(245,158,11,0.18)", color: "#FDE68A", border: "1px solid rgba(245,158,11,0.3)", padding: "2px 7px", borderRadius: "6px", fontSize: "10px", fontWeight: 600 }}>
              {p}
            </span>
          ))}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", background: "#1E293B", padding: "10px", borderRadius: "10px", fontSize: "11px" }}>
        <div>
          <div style={{ color: "#94A3B8", fontSize: "10px" }}>Outgoing (in view)</div>
          <div style={{ fontWeight: 700 }}>{node.out_degree || 0} txs · {formatINR(node.total_sent)}</div>
        </div>
        <div>
          <div style={{ color: "#94A3B8", fontSize: "10px" }}>Incoming (in view)</div>
          <div style={{ fontWeight: 700 }}>{node.in_degree || 0} txs · {formatINR(node.total_received)}</div>
        </div>
        <div>
          <div style={{ color: "#94A3B8", fontSize: "10px" }}>Counterparties</div>
          <div style={{ fontWeight: 700, color: "#38BDF8" }}>{node.connected_count || 0} accounts</div>
        </div>
        <div>
          <div style={{ color: "#94A3B8", fontSize: "10px" }}>Flagged (in view)</div>
          <div style={{ fontWeight: 700, color: node.is_confirmed_fraud_node ? "#FCA5A5" : "#34D399" }}>
            {node.confirmed_fraud_tx_count || 0} fraud txs
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: "6px" }}>
        <button
          type="button"
          onClick={() => onExpand(node.account_id)}
          disabled={expanding}
          style={{
            flex: 1,
            background: isExpanded ? "#059669" : "#0284C7",
            color: "#FFFFFF",
            border: "none",
            padding: "8px 10px",
            borderRadius: "8px",
            fontSize: "11px",
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "5px",
          }}
        >
          <FaCompass /> {expanding ? "Expanding..." : isExpanded ? "Expanded ✓" : "Expand"}
        </button>
        <button
          type="button"
          onClick={() => onInvestigate(node.account_id)}
          style={{
            flex: 1,
            background: "#1E293B",
            color: "#38BDF8",
            border: "1px solid #334155",
            padding: "8px 10px",
            borderRadius: "8px",
            fontSize: "11px",
            fontWeight: 700,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "5px",
          }}
        >
          <FaShieldAlt /> Audit
        </button>
      </div>

      <div style={{ display: "flex", gap: "6px" }}>
        <button
          type="button"
          onClick={() => onSetTraceSource?.(node.account_id)}
          style={{ flex: 1, background: "rgba(34,211,238,0.12)", color: "#67E8F9", border: "1px solid rgba(34,211,238,0.3)", padding: "6px 8px", borderRadius: "7px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
        >
          <FaRoute size={10} /> Trace From
        </button>
        <button
          type="button"
          onClick={() => onSetTraceTarget?.(node.account_id)}
          style={{ flex: 1, background: "rgba(34,211,238,0.12)", color: "#67E8F9", border: "1px solid rgba(34,211,238,0.3)", padding: "6px 8px", borderRadius: "7px", fontSize: "10.5px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px" }}
        >
          <FaRoute size={10} /> Trace To
        </button>
      </div>
    </div>
  );
}

export function EdgeDetailsPanel({
  edge,
  onClose,
  onExpandAccount,
  expandingAccountId,
  expandedAccounts,
  onSelectUnderlyingTx,
}) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!edge) return null;
  const rs = getRiskStyle(edge.risk_level);

  return (
    <div
      style={{
        position: "absolute",
        top: "12px",
        right: "58px",
        width: "min(340px, calc(100% - 72px))",
        maxHeight: "calc(100% - 62px)",
        background: "rgba(15, 23, 42, 0.96)",
        border: "1px solid #334155",
        backdropFilter: "blur(12px)",
        borderRadius: "14px",
        padding: "16px",
        color: "#F8FAFC",
        zIndex: 25,
        boxShadow: "0 12px 36px rgba(0,0,0,0.65)",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: "10px", color: "#94A3B8", fontWeight: 700, textTransform: "uppercase" }}>
            {edge.is_aggregated ? `Aggregated Flow (${edge.tx_count} Transfers)` : "Transaction Flow Details"}
          </div>
          <div style={{ fontSize: "16px", fontWeight: 800, color: "#38BDF8" }}>
            {edge.is_aggregated ? `${edge.source} → ${edge.target}` : edge.id}
          </div>
        </div>
        <button type="button" onClick={onClose} title="Close (Esc)" style={{ background: "transparent", border: "none", color: "#94A3B8", cursor: "pointer" }}>
          <FaTimes />
        </button>
      </div>

      {/* Amount & Predicted Risk */}
      <div style={{ background: rs.soft, border: `1px solid ${rs.border}`, borderRadius: "10px", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: "10px", color: "#94A3B8" }}>{edge.is_aggregated ? "Total Flow Value" : "Transfer Value"}</div>
            <div style={{ fontSize: "20px", fontWeight: 800 }}>{edge.formatted_amount || formatINR(edge.amount)}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "9.5px", color: "#94A3B8", textTransform: "uppercase" }}>Model Risk</div>
            <span style={{ background: rs.bg, color: rs.badgeText, padding: "2px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 800, display: "inline-block" }}>
              {edge.risk_level} ({edge.risk_score}/100)
            </span>
          </div>
        </div>

        <div style={{ background: "#0F172A", padding: "6px 9px", borderRadius: "6px", fontSize: "11px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ color: "#94A3B8" }}>Dataset Fraud Label:</span>
          <span style={{ fontWeight: 700, color: edge.is_live || edge.is_fraud === null ? "#94A3B8" : edge.is_fraud === 1 ? "#EF4444" : "#10B981" }}>
            {edge.is_live || edge.is_fraud === null
              ? "Not labelled (live)"
              : edge.is_fraud === 1
                ? edge.is_aggregated
                  ? `Confirmed Fraud (${edge.fraud_count}/${edge.tx_count})`
                  : "Confirmed Fraud"
                : "Not Fraud (Legitimate)"}
          </span>
        </div>

        {edge.is_fraud === 1 && edge.risk_level === "LOW" && (
          <div style={{ background: "rgba(239,68,68,0.16)", border: "1px solid rgba(239,68,68,0.35)", borderRadius: "6px", padding: "6px 8px", fontSize: "10px", color: "#FECACA", lineHeight: 1.35 }}>
            Note: The historical record is marked as <strong>Confirmed Fraud</strong>, while the model score rated it <strong>Low Risk</strong> (missed detection / false negative).
          </div>
        )}
      </div>

      {/* Graph Pattern tags only (device tags removed) */}
      {edge.patterns?.length > 0 && (
        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
          {edge.patterns.map((p, i) => (
            <span key={i} style={{ background: "rgba(56,189,248,0.18)", color: "#7DD3FC", padding: "2px 7px", borderRadius: "6px", fontSize: "10px", fontWeight: 700 }}>
              {p}
            </span>
          ))}
        </div>
      )}

      {/* Sender / Receiver with quick expand */}
      <div style={{ background: "#1E293B", border: "1px solid #334155", borderRadius: "10px", padding: "10px 12px", fontSize: "11.5px", display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: "9.5px", color: "#94A3B8", fontWeight: 700 }}>SENDER</div>
            <strong style={{ color: "#38BDF8" }}>{edge.source}</strong>
            {edge.sender_is_verified && edge.sender_name && <div style={{ fontSize: "10.5px", color: "#CBD5E1" }}>{edge.sender_name}</div>}
          </div>
          <button
            type="button"
            onClick={() => onExpandAccount(edge.source)}
            disabled={expandingAccountId === edge.source}
            style={{ background: "rgba(56,189,248,0.15)", border: "1px solid #0284C7", color: expandedAccounts.has(edge.source) ? "#34D399" : "#38BDF8", padding: "4px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}
          >
            <FaHistory size={9} /> {expandedAccounts.has(edge.source) ? "Expanded" : "Expand"}
          </button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ height: "1px", background: "#334155", flex: 1 }} />
          <FaArrowRight size={11} color={rs.bg} />
          <div style={{ height: "1px", background: "#334155", flex: 1 }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: "9.5px", color: "#94A3B8", fontWeight: 700 }}>RECEIVER</div>
            <strong style={{ color: "#38BDF8" }}>{edge.target}</strong>
            {edge.receiver_is_verified && edge.receiver_name && <div style={{ fontSize: "10.5px", color: "#CBD5E1" }}>{edge.receiver_name}</div>}
          </div>
          <button
            type="button"
            onClick={() => onExpandAccount(edge.target)}
            disabled={expandingAccountId === edge.target}
            style={{ background: "rgba(56,189,248,0.15)", border: "1px solid #0284C7", color: expandedAccounts.has(edge.target) ? "#34D399" : "#38BDF8", padding: "4px 8px", borderRadius: "6px", fontSize: "10px", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "4px" }}
          >
            <FaHistory size={9} /> {expandedAccounts.has(edge.target) ? "Expanded" : "Expand"}
          </button>
        </div>
      </div>

      {/* Underlying transactions list when aggregated */}
      {edge.is_aggregated && edge.underlying_txs?.length > 0 && (
        <div style={{ background: "#1E293B", border: "1px solid #334155", borderRadius: "10px", padding: "10px" }}>
          <div style={{ fontSize: "10px", color: "#94A3B8", fontWeight: 700, marginBottom: "6px" }}>
            INDIVIDUAL TRANSFERS ({edge.underlying_txs.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "5px", maxHeight: "160px", overflowY: "auto" }}>
            {edge.underlying_txs.map((tx) => (
              <div
                key={tx.id}
                onClick={() => onSelectUnderlyingTx?.(tx)}
                style={{ background: "#0F172A", border: `1px solid ${tx.is_fraud === 1 ? "#EF4444" : "#334155"}`, borderRadius: "6px", padding: "6px 8px", fontSize: "10.5px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: "#38BDF8", fontFamily: "monospace" }}>{tx.id}</div>
                  <div style={{ color: "#64748B", fontSize: "9.5px" }}>{tx.timestamp}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontWeight: 700 }}>{formatINR(tx.amount)}</div>
                  <div style={{ fontSize: "9.5px", fontWeight: 700, color: tx.is_fraud === 1 ? "#FCA5A5" : "#94A3B8" }}>
                    {tx.is_fraud === 1 ? "FRAUD" : tx.risk_level}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Risk Factors — Plain-language, dynamic, exact sum */}
      <div style={{ background: "#1E293B", border: "1px solid #334155", borderRadius: "10px", padding: "10px 12px", fontSize: "11px", display: "flex", flexDirection: "column", gap: "7px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ color: "#CBD5E1", fontWeight: 700, fontSize: "10.5px" }}>Why this risk score?</span>
          <span style={{ fontSize: "10px", color: "#94A3B8" }}>Model score</span>
        </div>
        {edge.risk_factors?.length > 0 ? (
          edge.risk_factors.map((f, idx) => (
            <div key={idx} style={{ background: "#0F172A", border: "1px solid #334155", borderRadius: "7px", padding: "7px 9px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
                <strong style={{ color: "#F8FAFC", fontSize: "11px" }}>{f.factor_name}</strong>
                {f.score_contribution !== 0 && (
                  <span style={{ color: f.score_contribution > 0 ? "#FB923C" : "#34D399", fontWeight: 700, fontSize: "10.5px", whiteSpace: "nowrap" }}>
                    {f.score_contribution > 0 ? `+${f.score_contribution}` : f.score_contribution} pts
                  </span>
                )}
              </div>
              {f.explanation && (
                <div style={{ color: "#CBD5E1", fontSize: "10.5px", marginTop: "2px", lineHeight: 1.35 }}>
                  {f.explanation}
                </div>
              )}
              {f.feature_value && f.feature_value !== "All payments" && (
                <div style={{ color: "#64748B", fontSize: "9.5px", marginTop: "2px" }}>
                  Value: {f.feature_value}{f.condition_triggered ? ` · Rule: ${f.condition_triggered}` : ""}
                </div>
              )}
            </div>
          ))
        ) : (
          <div style={{ color: "#94A3B8", fontStyle: "italic" }}>No extra warning signs found.</div>
        )}
        {edge.missing_fields?.length > 0 && (
          <div style={{ background: "rgba(148,163,184,0.12)", borderRadius: "6px", padding: "6px 8px", color: "#94A3B8", fontSize: "10px" }}>
            Note: {edge.missing_fields.join(" · ")}
          </div>
        )}
        <div style={{ borderTop: "1px solid #334155", paddingTop: "6px", display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#E2E8F0", fontWeight: 700 }}>
          <span>Calculated Total</span>
          <span>{edge.risk_score}/100 ({edge.risk_level})</span>
        </div>
      </div>

      <div style={{ fontSize: "10px", color: "#64748B", display: "flex", justifyContent: "space-between" }}>
        <span>{edge.is_aggregated ? "Grouped" : edge.id}</span>
        <span>{edge.timestamp}</span>
      </div>
    </div>
  );
}
