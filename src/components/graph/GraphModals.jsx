import React, { useEffect } from "react";
import { FaTimes, FaExclamationTriangle, FaInfoCircle, FaProjectDiagram } from "react-icons/fa";
import { formatINR, getRiskStyle } from "./graphStyles";

export function AccountAuditModal({
  accountId,
  detail,
  loading,
  onClose,
  onExploreCounterparty,
  onInspectFraudTxn,
}) {
  useEffect(() => {
    if (!accountId) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [accountId, onClose]);

  if (!accountId) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.75)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        padding: "20px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#0F172A",
          border: "1px solid #334155",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "700px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 20px 50px rgba(0,0,0,0.8)",
          padding: "24px",
          color: "#F8FAFC",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "11px", color: "#94A3B8", fontWeight: 700, textTransform: "uppercase" }}>
              Account Forensic Investigation
            </div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: "#38BDF8" }}>{accountId}</div>
            {detail?.is_verified_identity && detail?.account_name && (
              <div style={{ fontSize: "13px", color: "#E2E8F0" }}>
                {detail.account_name} {detail.upi_id ? `(${detail.upi_id})` : ""}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "#1E293B", border: "none", color: "#94A3B8", padding: "8px", borderRadius: "8px", cursor: "pointer" }}
          >
            <FaTimes />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: "40px", textAlign: "center", color: "#94A3B8" }}>Loading ledger records...</div>
        ) : detail?.found === false ? (
          <div style={{ padding: "40px 20px", textAlign: "center", color: "#FCA5A5" }}>
            <FaExclamationTriangle style={{ fontSize: "34px", marginBottom: "10px", color: "#EF4444" }} />
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#F8FAFC" }}>Account Not Found</div>
            <div style={{ fontSize: "12.5px", color: "#94A3B8", marginTop: "4px" }}>
              No records exist for {detail.account_id}.
            </div>
          </div>
        ) : detail ? (
          <>
            {detail.is_live_demo_account && (
              <div style={{ background: "rgba(245,158,11,0.15)", border: "1px solid rgba(245,158,11,0.4)", borderRadius: "8px", padding: "9px 12px", color: "#FDE68A", fontSize: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                <FaInfoCircle /> <span>Live demo account — no historical ledger records</span>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
              <div style={{ background: "#1E293B", padding: "10px 12px", borderRadius: "10px" }}>
                <div style={{ fontSize: "10.5px", color: "#94A3B8" }}>Total Sent</div>
                <div style={{ fontSize: "15px", fontWeight: 800 }}>{formatINR(detail.total_amount_sent)}</div>
                <div style={{ fontSize: "10px", color: "#64748B" }}>{detail.total_outgoing_transactions} txs</div>
              </div>
              <div style={{ background: "#1E293B", padding: "10px 12px", borderRadius: "10px" }}>
                <div style={{ fontSize: "10.5px", color: "#94A3B8" }}>Total Received</div>
                <div style={{ fontSize: "15px", fontWeight: 800, color: "#10B981" }}>{formatINR(detail.total_amount_received)}</div>
                <div style={{ fontSize: "10px", color: "#64748B" }}>{detail.total_incoming_transactions} txs</div>
              </div>
              <div style={{ background: "#1E293B", padding: "10px 12px", borderRadius: "10px" }}>
                <div style={{ fontSize: "10.5px", color: "#94A3B8" }}>Counterparties</div>
                <div style={{ fontSize: "15px", fontWeight: 800, color: "#38BDF8" }}>{detail.unique_connected_accounts_count}</div>
                <div style={{ fontSize: "10px", color: "#64748B" }}>unique accounts</div>
              </div>
              <div style={{ background: "#1E293B", padding: "10px 12px", borderRadius: "10px" }}>
                <div style={{ fontSize: "10.5px", color: "#94A3B8" }}>Fraud Rate</div>
                <div style={{ fontSize: "15px", fontWeight: 800, color: detail.total_suspicious_transactions_count > 0 ? "#EF4444" : "#10B981" }}>
                  {detail.fraud_rate_percentage}%
                </div>
                <div style={{ fontSize: "10px", color: "#64748B" }}>{detail.total_suspicious_transactions_count} flagged</div>
              </div>
            </div>

            {detail.patterns?.length > 0 && (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {detail.patterns.map((p, i) => (
                  <span key={i} style={{ background: "rgba(245,158,11,0.18)", color: "#FDE68A", border: "1px solid rgba(245,158,11,0.35)", padding: "3px 9px", borderRadius: "6px", fontSize: "11px", fontWeight: 600 }}>
                    {p}
                  </span>
                ))}
              </div>
            )}

            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#E2E8F0", marginBottom: "6px" }}>
                Connected Counterparties ({detail.counterparties?.length || 0})
              </div>
              <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", maxHeight: "90px", overflowY: "auto" }}>
                {detail.counterparties?.map((cp) => (
                  <button
                    key={cp}
                    type="button"
                    onClick={() => {
                      onClose();
                      onExploreCounterparty(cp);
                    }}
                    style={{ background: "#1E293B", color: "#38BDF8", border: "1px solid #334155", padding: "3px 8px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, cursor: "pointer" }}
                  >
                    {cp}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#E2E8F0", marginBottom: "6px" }}>
                Recent Ledger History ({detail.recent_transactions?.length || 0})
              </div>
              <div style={{ maxHeight: "220px", overflowY: "auto", border: "1px solid #334155", borderRadius: "10px" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11.5px" }}>
                  <thead>
                    <tr style={{ background: "#1E293B", color: "#94A3B8", textAlign: "left" }}>
                      <th style={{ padding: "8px 10px" }}>TXN ID</th>
                      <th style={{ padding: "8px 10px" }}>Sender</th>
                      <th style={{ padding: "8px 10px" }}>Receiver</th>
                      <th style={{ padding: "8px 10px" }}>Amount</th>
                      <th style={{ padding: "8px 10px" }}>Ground Truth</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.recent_transactions?.map((t) => (
                      <tr key={t.transaction_id} style={{ borderTop: "1px solid #1E293B", background: t.is_fraud === 1 ? "rgba(239,68,68,0.1)" : "transparent" }}>
                        <td style={{ padding: "7px 10px", fontFamily: "monospace" }}>{t.transaction_id}</td>
                        <td style={{ padding: "7px 10px" }}>{t.sender_account}</td>
                        <td style={{ padding: "7px 10px" }}>{t.receiver_account}</td>
                        <td style={{ padding: "7px 10px", fontWeight: 700 }}>{formatINR(t.amount)}</td>
                        <td style={{ padding: "7px 10px" }}>
                          {t.is_fraud === 1 ? (
                            <button
                              type="button"
                              onClick={() => onInspectFraudTxn(t)}
                              style={{ background: "#EF4444", color: "#FFFFFF", border: "none", padding: "3px 8px", borderRadius: "4px", fontSize: "10px", fontWeight: 800, cursor: "pointer" }}
                            >
                              FRAUD
                            </button>
                          ) : (
                            <span style={{ background: "#10B981", color: "#FFFFFF", padding: "3px 8px", borderRadius: "4px", fontSize: "10px", fontWeight: 700 }}>
                              OK
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function FraudDossierModal({ txn, onClose, onViewInGraph }) {
  useEffect(() => {
    if (!txn) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [txn, onClose]);

  if (!txn) return null;
  const rs = getRiskStyle(txn.risk_level);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.8)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        padding: "20px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#0F172A",
          border: "1.5px solid #EF4444",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "520px",
          maxHeight: "85vh",
          overflowY: "auto",
          padding: "22px",
          color: "#F8FAFC",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10.5px", color: "#F87171", fontWeight: 800, textTransform: "uppercase" }}>
              Fraud Investigation Dossier
            </div>
            <div style={{ fontSize: "20px", fontWeight: 800 }}>{txn.transaction_id}</div>
          </div>
          <button type="button" onClick={onClose} style={{ background: "#1E293B", border: "none", color: "#94A3B8", padding: "6px 9px", borderRadius: "8px", cursor: "pointer" }}>
            <FaTimes />
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", background: "#1E293B", padding: "12px", borderRadius: "10px", fontSize: "12px" }}>
          <div>
            <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700 }}>AMOUNT</div>
            <div style={{ fontSize: "16px", fontWeight: 800 }}>{formatINR(txn.amount)}</div>
          </div>
          <div>
            <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700 }}>TIMESTAMP</div>
            <div style={{ color: "#CBD5E1" }}>{txn.timestamp}</div>
          </div>
          <div>
            <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700 }}>SENDER</div>
            <div style={{ color: "#38BDF8", fontWeight: 700 }}>{txn.sender_account}</div>
          </div>
          <div>
            <div style={{ color: "#94A3B8", fontSize: "10px", fontWeight: 700 }}>RECEIVER</div>
            <div style={{ color: "#38BDF8", fontWeight: 700 }}>{txn.receiver_account}</div>
          </div>
        </div>

        <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: "10px", padding: "10px 12px", display: "flex", flexDirection: "column", gap: "7px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px" }}>
            <span style={{ color: "#FCA5A5", fontWeight: 700 }}>Dataset Ground Truth</span>
            <span style={{ background: "#EF4444", color: "#FFFFFF", padding: "2px 8px", borderRadius: "6px", fontWeight: 800 }}>
              CONFIRMED FRAUD (is_fraud = 1)
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "11px" }}>
            <span style={{ color: "#94A3B8", fontWeight: 700 }}>Independent Risk Model</span>
            <span style={{ background: rs.bg, color: rs.badgeText, padding: "2px 8px", borderRadius: "6px", fontWeight: 800 }}>
              {txn.risk_level} ({txn.risk_score}/100)
            </span>
          </div>
        </div>

        {txn.risk_factors?.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            {txn.risk_factors.map((f, i) => (
              <div key={i} style={{ background: "#1E293B", border: "1px solid #334155", borderRadius: "6px", padding: "7px 10px", fontSize: "11px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <strong>{f.factor_name}</strong>
                  {f.score_contribution !== 0 && (
                    <span style={{ color: f.score_contribution > 0 ? "#FB923C" : "#34D399", fontWeight: 700 }}>
                      {f.score_contribution > 0 ? `+${f.score_contribution}` : f.score_contribution} pts
                    </span>
                  )}
                </div>
                <div style={{ color: "#94A3B8", fontSize: "10px" }}>{f.condition_triggered}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            onClick={() => onViewInGraph(txn.transaction_id)}
            style={{ flex: 1, background: "#0284C7", color: "#FFFFFF", border: "none", padding: "9px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
          >
            <FaProjectDiagram /> View in Graph
          </button>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "#1E293B", color: "#94A3B8", border: "1px solid #334155", padding: "9px 16px", borderRadius: "8px", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
