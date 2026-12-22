import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import PaymentForm from "../components/PaymentForm";
import DemoRiskScenarios from "../components/DemoRiskScenarios";
import TransactionGraph from "../components/TransactionGraph";
import DatasetExplorer from "../components/DatasetExplorer";
import { FaBolt, FaTable, FaShieldAlt } from "react-icons/fa";

function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTxn = searchParams.get("txn");
  const urlTab = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState(
    urlTxn || urlTab === "graph" ? "graph" : urlTab === "explorer" ? "explorer" : "simulator"
  );
  const [selectedScenario, setSelectedScenario] = useState(null);
  const [targetTxnId, setTargetTxnId] = useState(urlTxn || null);

  useEffect(() => {
    if (urlTxn) {
      setTargetTxnId(urlTxn);
      setActiveTab("graph");
    } else if (urlTab) {
      setActiveTab(urlTab);
    }
  }, [urlTxn, urlTab]);

  const handleNavigateToGraphWithTxn = (txnId) => {
    setTargetTxnId(txnId);
    setActiveTab("graph");
    setSearchParams({ tab: "graph", txn: txnId });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectScenario = (scenario) => {
    setSelectedScenario(scenario);
    setActiveTab("simulator");
    setTimeout(() => {
      const formEl = document.getElementById("payment-initiation-form");
      if (formEl) {
        formEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 100);
  };

  const handleSelectPairForSimulation = (senderId, receiverId, amount, record = null) => {
    const rec = (typeof senderId === "object" && senderId !== null) ? senderId : (record || {});
    const sId = rec.sender_account || senderId;
    const rId = rec.receiver_account || receiverId;
    const amt = rec.amount !== undefined ? rec.amount : (amount || 5000);
    const txnId = rec.transaction_id;
    const txTime = rec.timestamp;
    const isFraud = rec.is_fraud;

    setSelectedScenario({
      id: txnId || `CUSTOM_${Date.now()}`,
      source_transaction_id: txnId,
      sender: sId,
      receiver: rId,
      amount: amt,
      timestamp: txTime,
      time: txTime,
      is_fraud: isFraud,
      record: rec,
    });
    setActiveTab("simulator");
    setTimeout(() => {
      const formEl = document.getElementById("payment-initiation-form");
      if (formEl) {
        formEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 100);
  };

  return (
    <div
      style={{
        maxWidth: "1280px",
        margin: "0 auto",
        padding: "16px 20px 60px",
        display: "flex",
        flexDirection: "column",
        gap: "28px",
      }}
    >
      {/* MAIN VIEW NAVIGATION TABS */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div
          style={{
            background: "#E2E8F0",
            padding: "4px",
            borderRadius: "14px",
            display: "inline-flex",
            gap: "4px",
            boxShadow: "inset 0 2px 4px rgba(0,0,0,0.06)",
          }}
        >
          <button
            onClick={() => setActiveTab("simulator")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 24px",
              borderRadius: "10px",
              fontSize: "14px",
              fontWeight: "700",
              cursor: "pointer",
              border: "none",
              background: activeTab === "simulator" ? "#FFFFFF" : "transparent",
              color: activeTab === "simulator" ? "#2563EB" : "#64748B",
              boxShadow:
                activeTab === "simulator"
                  ? "0 4px 12px rgba(37, 99, 235, 0.15)"
                  : "none",
              transition: "all 0.2s ease",
            }}
          >
            <FaBolt /> Real-Time Payment Simulator
          </button>

          <button
            onClick={() => setActiveTab("explorer")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 24px",
              borderRadius: "10px",
              fontSize: "14px",
              fontWeight: "700",
              cursor: "pointer",
              border: "none",
              background: activeTab === "explorer" ? "#FFFFFF" : "transparent",
              color: activeTab === "explorer" ? "#2563EB" : "#64748B",
              boxShadow:
                activeTab === "explorer"
                  ? "0 4px 12px rgba(37, 99, 235, 0.15)"
                  : "none",
              transition: "all 0.2s ease",
            }}
          >
            <FaTable /> Dataset Explorer & Ledger Audit
          </button>
        <button
          onClick={() => setActiveTab("graph")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 24px",
            borderRadius: "10px",
            fontSize: "14px",
            fontWeight: "700",
            cursor: "pointer",
            border: "none",
            background: activeTab === "graph" ? "#FFFFFF" : "transparent",
            color: activeTab === "graph" ? "#2563EB" : "#64748B",
            boxShadow:
              activeTab === "graph"
                ? "0 4px 12px rgba(37, 99, 235, 0.15)"
                : "none",
            transition: "all 0.2s ease",
          }}
        >
          <FaShieldAlt /> Transaction Network Graph
        </button>
        </div>
      </div>

      {activeTab === "simulator" ? (
        <>
          {/* 1. TOP SECTION: LIVE DEMO RISK SCENARIOS */}
          <section style={{ width: "100%" }}>
            <DemoRiskScenarios
              onSelectScenario={handleSelectScenario}
              selectedScenarioId={selectedScenario?.id}
            />
          </section>

          {/* 2. BOTTOM SECTION: PAYMENT INITIATION & AUTHENTICATION CHALLENGE */}
          <section
            id="payment-initiation-form"
            style={{
              width: "100%",
              maxWidth: "760px",
              margin: "0 auto",
            }}
          >
            <PaymentForm
              selectedScenario={selectedScenario}
              onResetScenario={() => setSelectedScenario(null)}
              onViewInGraph={handleNavigateToGraphWithTxn}
            />
          </section>
        </>
      ) : activeTab === "explorer" ? (
        /* DATASET EXPLORER & AUDIT TAB */
        <section style={{ width: "100%" }}>
          <DatasetExplorer
            onSelectPairForSimulation={handleSelectPairForSimulation}
          />
        </section>
      ) : (
        /* TRANSACTION NETWORK GRAPH TAB */
        <section style={{ width: "100%" }}>
          <TransactionGraph
            initialTxnId={targetTxnId}
            onClearTargetTxn={() => {
              setTargetTxnId(null);
              setSearchParams({ tab: "graph" });
            }}
          />
        </section>
      )}
    </div>
  );
}

export default Home;
