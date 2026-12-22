import React, { useState } from "react";
import {
  FaChevronDown,
  FaChevronUp,
  FaBolt,
  FaCheck,
  FaInfoCircle,
  FaArrowRight,
  FaShieldAlt,
  FaUserCheck,
  FaBan,
} from "react-icons/fa";

export const DEMO_SCENARIOS = [
  {
    category: "LOW",
    categoryLabel: "Low Risk",
    subLabel: "Direct Transfer",
    icon: "🟢",
    authBadge: "Direct Execution",
    riskBadgeLabel: "Low Risk Transaction",
    themeColor: "#14660B",
    accentColor: "#16650D",
    bgColor: "#F0FDF4",
    borderColor: "#86C88C",
    badgeBg: "#E2F6E5",
    iconBg: "#E6F7E8",
    amountBg: "#E6F7E8",
    amountColor: "#145E0B",
    buttonBg: "#14660B",
    buttonHoverBg: "#0F5208",
    glowColor: "rgba(22, 101, 13, 0.14)",
    tagline: "Everyday payments",
    description: "Examples eligible for direct payment.",
    scenarios: [
      {
        id: "low-1",
        title: "Verified Utility Bill Payment",
        description: "Simulates 0 prior payments in ten minutes. Live history can change the assessment.",
        sender: "A0001",
        senderName: "Rahul Sharma (Professional)",
        receiver: "A0012",
        receiverName: "CityWater (Utility)",
        amount: 2000,
        purpose: "UTILITY_BILL",
        isNewReceiver: true,
        transactionsLast10Min: 0,
        time: null,
        tag: "0 payments in ten minutes",
        expectedFlow: "🟢 Direct Payment (No Extra Challenge)",
      },
      {
        id: "low-2",
        title: "Personal Transfer",
        description: "Simulates 0 prior payments in ten minutes. Live history can change the assessment.",
        sender: "A0002",
        senderName: "Charan Nair (Professional)",
        receiver: "A0010",
        receiverName: "Priya Gupta (Professional)",
        amount: 3000,
        purpose: "PERSONAL",
        isNewReceiver: true,
        transactionsLast10Min: 0,
        time: null,
        tag: "0 payments in ten minutes",
        expectedFlow: "🟢 Direct Payment (No Extra Challenge)",
      },
      {
        id: "low-3",
        title: "Daily Merchant & Dining Payment",
        description: "Simulates 0 prior payments in ten minutes. Live history can change the assessment.",
        sender: "A0006",
        senderName: "Meera Singh (Doctor)",
        receiver: "A0021",
        receiverName: "TechWorld52 (Merchant)",
        amount: 3500,
        purpose: "FOOD_DINING",
        isNewReceiver: true,
        transactionsLast10Min: 0,
        time: null,
        tag: "0 payments in ten minutes",
        expectedFlow: "🟢 Direct Payment (No Extra Challenge)",
      },
    ],
  },
  {
    category: "MEDIUM",
    categoryLabel: "Medium Risk",
    subLabel: "SMS OTP Step-Up",
    icon: "🟡",
    authBadge: "Requires SMS OTP",
    riskBadgeLabel: "Medium Risk Transaction",
    themeColor: "#B45309",
    accentColor: "#C85A04",
    bgColor: "#FFFBF2",
    borderColor: "#F0A84A",
    badgeBg: "#FEF1D8",
    iconBg: "#FEF0DB",
    amountBg: "#FEF0DB",
    amountColor: "#9A3D03",
    buttonBg: "#C95B02",
    buttonHoverBg: "#A84B00",
    glowColor: "rgba(200, 90, 4, 0.14)",
    tagline: "New payees and recent activity",
    description: "These examples require OTP verification.",
    scenarios: [
      {
        id: "med-1",
        title: "First-Time Receiver Transfer",
        description: "Simulates 6 prior payments in ten minutes. Live history can change the assessment.",
        sender: "A0001",
        senderName: "Rahul Sharma (Professional)",
        receiver: "A0010",
        receiverName: "Priya Gupta (Professional)",
        amount: 2400,
        purpose: "PERSONAL",
        isNewReceiver: true,
        transactionsLast10Min: 6,
        time: null,
        tag: "6 payments in ten minutes",
        expectedFlow: "🟡 Step-Up Challenge: SMS / WhatsApp OTP",
      },
      {
        id: "med-2",
        title: "Shopping Transfer",
        description: "Simulates 3 prior payments in ten minutes. Live history can change the assessment.",
        sender: "A0002",
        senderName: "Charan Nair (Professional)",
        receiver: "A0031",
        receiverName: "FreshMart85 (Merchant)",
        amount: 90600,
        purpose: "SHOPPING",
        isNewReceiver: true,
        transactionsLast10Min: 3,
        time: null,
        tag: "3 payments in ten minutes",
        expectedFlow: "🟡 Step-Up Challenge: SMS / WhatsApp OTP",
      },
      {
        id: "med-3",
        title: "Moderate Education Fee Transfer",
        description: "Simulates 3 prior payments in ten minutes. Live history can change the assessment.",
        sender: "A0001",
        senderName: "Rahul Sharma (Professional)",
        receiver: "A0014",
        receiverName: "Sneha Verma (Student)",
        amount: 91100,
        purpose: "EDUCATION",
        isNewReceiver: true,
        transactionsLast10Min: 3,
        time: null,
        tag: "3 payments in ten minutes",
        expectedFlow: "🟡 Step-Up Challenge: SMS / WhatsApp OTP",
      },
    ],
  },
  {
    category: "HIGH",
    categoryLabel: "High Risk",
    subLabel: "Face Biometric",
    icon: "🔴",
    authBadge: "Requires Live Face Biometric",
    riskBadgeLabel: "High Risk Transaction",
    themeColor: "#B91C1C",
    accentColor: "#C22727",
    bgColor: "#FEF2F2",
    borderColor: "#E05252",
    badgeBg: "#FEE8E8",
    iconBg: "#FDECEC",
    amountBg: "#FDECEC",
    amountColor: "#991B1B",
    buttonBg: "#B91C1C",
    buttonHoverBg: "#991B1B",
    glowColor: "rgba(185, 28, 28, 0.14)",
    tagline: "Recorded high-risk payments",
    description: "These examples require face verification.",
    scenarios: [
      {
        id: "high-1",
        source_transaction_id: "TXN_0014677",
        title: "Recorded transfer to ACC_0971",
        description: "Replay this payment using only the records available before it.",
        sender: "ACC_0076",
        senderName: "ACC_0076",
        receiver: "ACC_0971",
        receiverName: "ACC_0971",
        amount: 30803.33,
        purpose: "OTHER",
        time: null,
        tag: "Ledger replay",
        expectedFlow: "🔴 Step-Up Challenge: Adaptive Face Recognition",
      },
      {
        id: "high-2",
        source_transaction_id: "TXN_0014619",
        title: "Recorded transfer to ACC_0934",
        description: "Replay this payment using only the records available before it.",
        sender: "ACC_0517",
        senderName: "ACC_0517",
        receiver: "ACC_0934",
        receiverName: "ACC_0934",
        amount: 778.09,
        purpose: "OTHER",
        time: null,
        tag: "Ledger replay",
        expectedFlow: "🔴 Step-Up Challenge: Adaptive Face Recognition",
      },
      {
        id: "high-3",
        source_transaction_id: "TXN_0014780",
        title: "Recorded transfer to ACC_0853",
        description: "Replay this payment using only the records available before it.",
        sender: "ACC_0379",
        senderName: "ACC_0379",
        receiver: "ACC_0853",
        receiverName: "ACC_0853",
        amount: 12419.77,
        purpose: "OTHER",
        time: null,
        tag: "Ledger replay",
        expectedFlow: "🔴 Step-Up Challenge: Adaptive Face Recognition",
      },
    ],
  },
  {
    category: "CRITICAL",
    categoryLabel: "Critical or blocked",
    subLabel: "Security Freeze",
    icon: "🔴",
    authBadge: "Security Freeze",
    riskBadgeLabel: "Critical Risk Transaction",
    themeColor: "#A81212",
    accentColor: "#C81010",
    bgColor: "#FEF2F2",
    borderColor: "#DC2626",
    badgeBg: "#FEE8E8",
    iconBg: "#FEE8E8",
    amountBg: "#FEE8E8",
    amountColor: "#991B1B",
    buttonBg: "#C81010",
    buttonHoverBg: "#A50C0C",
    glowColor: "rgba(200, 16, 16, 0.16)",
    tagline: "Model or recipient policy blocks",
    description: "The model can block a transfer independently of recipient restrictions.",
    scenarios: [
      {
        id: "crit-3",
        source_transaction_id: "TXN_0015104",
        title: "Recorded transfer to ACC_0865",
        description: "Replay this payment using only the records available before it.",
        sender: "ACC_0046",
        senderName: "ACC_0046",
        receiver: "ACC_0865",
        receiverName: "ACC_0865",
        amount: 98439.06,
        purpose: "OTHER",
        time: null,
        tag: "Ledger replay",
        expectedFlow: "Blocked by model",
      },
    ],
  },
];

// Clean display name matching reference card format (keeps "(Utility)", strips other role/status tags)
function formatPartyName(name = "") {
  return name.replace(/\s*\((?!Utility\))[^)]*\)/gi, "").trim();
}

// Scenario leading icon matching the 4 reference card styles
function ScenarioIcon({ category, color }) {
  const commonProps = {
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 1.9,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  if (category === "LOW") {
    return (
      <svg {...commonProps}>
        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
      </svg>
    );
  }
  if (category === "MEDIUM") {
    return (
      <svg {...commonProps}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <line x1="20" y1="8" x2="20" y2="14" />
        <line x1="23" y1="11" x2="17" y2="11" />
      </svg>
    );
  }
  if (category === "HIGH") {
    return (
      <svg {...commonProps}>
        <path d="M3 7V5a2 2 0 0 1 2-2h2" />
        <path d="M17 3h2a2 2 0 0 1 2 2v2" />
        <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
        <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
        <circle cx="12" cy="10" r="3" />
        <path d="M7 18a5 5 0 0 1 10 0" />
      </svg>
    );
  }
  // CRITICAL
  return (
    <svg {...commonProps}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <circle cx="12" cy="16" r="0.6" fill={color} />
    </svg>
  );
}

function RiskBadgeIcon({ category, color }) {
  const commonProps = {
    width: 14,
    height: 14,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 2.1,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    style: { flexShrink: 0 },
  };
  if (category === "CRITICAL") {
    return (
      <svg {...commonProps}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M12 2v20" opacity="0.25" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <circle cx="12" cy="16" r="0.5" fill={color} />
      </svg>
    );
  }
  return (
    <svg {...commonProps}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function PartyUserIcon({ color }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  );
}

function PlayOutlineIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );
}

function DemoRiskScenarios({ onSelectScenario, selectedScenarioId }) {
  // 1. Initial State: Collapsed by default
  const [isExpanded, setIsExpanded] = useState(false);

  // 2. State: Selected risk category (null by default when section is opened)
  const [selectedCategory, setSelectedCategory] = useState(null);

  // Hover state for interactive category cards
  const [hoveredCategory, setHoveredCategory] = useState(null);

  // Toggle expand/collapse with consistent state reset
  const handleToggleExpand = () => {
    setIsExpanded((prev) => {
      // Clear category selection on collapse and whenever reopening
      setSelectedCategory(null);
      return !prev;
    });
  };

  const selectedCategoryData = selectedCategory
    ? DEMO_SCENARIOS.find((c) => c.category === selectedCategory) || null
    : null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        background: "#FFFFFF",
        borderRadius: "16px",
        border: "1px solid #E2E8F0",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        overflow: "hidden",
        transition: "all 0.25s ease",
      }}
    >
      {/* 1. EXPANDABLE HEADER */}
      <button
        type="button"
        id="demo-scenarios-toggle-btn"
        onClick={handleToggleExpand}
        aria-expanded={isExpanded}
        aria-controls="demo-scenarios-content"
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "18px 24px",
          background: isExpanded ? "#F8FAFC" : "#FFFFFF",
          border: "none",
          borderBottom: isExpanded ? "1px solid #E2E8F0" : "none",
          cursor: "pointer",
          textAlign: "left",
          transition: "background 0.2s ease",
          outline: "none",
        }}
        onMouseEnter={(e) => {
          if (!isExpanded) e.currentTarget.style.background = "#F8FAFC";
        }}
        onMouseLeave={(e) => {
          if (!isExpanded) e.currentTarget.style.background = "#FFFFFF";
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "40px",
              height: "40px",
              borderRadius: "10px",
              background: "#EEF2FF",
              color: "#4F46E5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "18px",
              flexShrink: 0,
            }}
          >
            <FaBolt />
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: "17px",
                  fontWeight: "700",
                  color: "#0F172A",
                  letterSpacing: "-0.01em",
                }}
              >
                Demo Scenarios
              </h2>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "600",
                  padding: "2px 8px",
                  borderRadius: "12px",
                  background: isExpanded ? "#E0E7FF" : "#F1F5F9",
                  color: isExpanded ? "#4338CA" : "#64748B",
                  transition: "all 0.2s ease",
                }}
              >
                {isExpanded ? (selectedCategory ? "Category Active" : "Select Category") : "Interactive"}
              </span>
            </div>
            <p
              style={{
                margin: "3px 0 0",
                fontSize: "13px",
                color: "#64748B",
                lineHeight: "18px",
              }}
            >
              Explore pre-built transaction scenarios across different risk levels.
            </p>
          </div>
        </div>

        {/* EXPAND/COLLAPSE INDICATOR */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            color: "#475569",
            fontSize: "13px",
            fontWeight: "500",
          }}
        >
          <span style={{ fontSize: "12px", color: "#64748B" }}>
            {isExpanded ? "Collapse" : "Explore Scenarios"}
          </span>
          <div
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "6px",
              background: "#F1F5F9",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#334155",
              transition: "transform 0.2s ease",
            }}
          >
            {isExpanded ? <FaChevronUp size={12} /> : <FaChevronDown size={12} />}
          </div>
        </div>
      </button>

      {/* 2. EXPANDED CONTENT BODY */}
      {isExpanded && (
        <div
          id="demo-scenarios-content"
          style={{
            padding: "20px 24px 24px",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          {/* STEP 1: SELECTABLE RISK CATEGORIES (4 Evenly Spaced Cards) */}
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "10px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: "700",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "#64748B",
                }}
              >
                1. Select Risk Category
              </span>
              {selectedCategory && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  style={{
                    background: "transparent",
                    border: "none",
                    fontSize: "12px",
                    color: "#64748B",
                    cursor: "pointer",
                    textDecoration: "underline",
                    padding: 0,
                  }}
                >
                  Clear Selection
                </button>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "10px",
              }}
            >
              {DEMO_SCENARIOS.map((group) => {
                const isSelected = selectedCategory === group.category;
                const isHovered = hoveredCategory === group.category;

                return (
                  <button
                    key={group.category}
                    id={`risk-category-btn-${group.category.toLowerCase()}`}
                    type="button"
                    onClick={() => setSelectedCategory(group.category)}
                    onMouseEnter={() => setHoveredCategory(group.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    aria-pressed={isSelected}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      padding: "14px 16px",
                      borderRadius: "12px",
                      border: isSelected
                        ? `2px solid ${group.themeColor}`
                        : isHovered
                        ? `1.5px solid ${group.themeColor}88`
                        : "1.5px solid #E2E8F0",
                      background: isSelected
                        ? group.bgColor
                        : isHovered
                        ? "#F8FAFC"
                        : "#FFFFFF",
                      cursor: "pointer",
                      transition: "all 0.18s ease",
                      boxShadow: isSelected
                        ? `0 4px 12px ${group.themeColor}22`
                        : isHovered
                        ? "0 2px 6px rgba(0,0,0,0.05)"
                        : "none",
                      transform: isSelected || isHovered ? "translateY(-1px)" : "none",
                      outline: "none",
                      position: "relative",
                      textAlign: "left",
                      gap: "4px",
                    }}
                  >
                    {/* TOP ROW: ICON + TITLE + BADGE */}
                    <div
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "16px", lineHeight: 1 }}>{group.icon}</span>
                        <span
                          style={{
                            fontSize: "14px",
                            fontWeight: isSelected ? "700" : "600",
                            color: isSelected ? group.themeColor : "#0F172A",
                          }}
                        >
                          {group.categoryLabel}
                        </span>
                      </div>
                      {isSelected ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                            fontSize: "10px",
                            fontWeight: "700",
                            background: group.themeColor,
                            color: "#FFFFFF",
                            padding: "2px 6px",
                            borderRadius: "10px",
                          }}
                        >
                          <FaCheck size={9} /> Selected
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#94A3B8",
                            fontWeight: "500",
                          }}
                        >
                          {group.scenarios.length} scenarios
                        </span>
                      )}
                    </div>

                    {/* SUB-LABEL / ACTION REQUIREMENT */}
                    <span
                      style={{
                        fontSize: "12px",
                        color: isSelected ? "#334155" : "#64748B",
                        fontWeight: "500",
                        marginTop: "2px",
                      }}
                    >
                      {group.subLabel}
                    </span>

                    {/* SUBTLE AUTH REQUIREMENT PILL */}
                    <div
                      style={{
                        marginTop: "6px",
                        fontSize: "11px",
                        fontWeight: "600",
                        color: isSelected ? group.themeColor : "#64748B",
                        background: isSelected ? group.badgeBg : "#F1F5F9",
                        padding: "3px 8px",
                        borderRadius: "6px",
                        display: "inline-block",
                      }}
                    >
                      {group.authBadge}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: SCENARIOS AREA */}
          {/* POPULATED STATE: SPECIFIC CATEGORY SELECTED */}
          {selectedCategory && selectedCategoryData && (
            <div
              id="selected-category-scenarios-section"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              {/* SCENARIO CARDS RESPONSIVE GRID */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
                  gap: "16px",
                }}
              >
                {selectedCategoryData.scenarios.map((sc) => {
                  const isSelected = selectedScenarioId === sc.id;
                  const cat = selectedCategoryData;

                  return (
                    <div
                      key={sc.id}
                      id={`scenario-card-${sc.id}`}
                      style={{
                        background: "#FFFFFF",
                        border: isSelected
                          ? `2px solid ${cat.buttonBg}`
                          : `1.5px solid ${cat.borderColor}`,
                        borderRadius: "20px",
                        padding: "18px 20px",
                        boxShadow: isSelected
                          ? `0 6px 20px ${cat.glowColor}, 0 0 0 2px ${cat.glowColor}`
                          : `0 2px 14px ${cat.glowColor}`,
                        transition: "all 0.18s ease",
                        transform: isSelected ? "translateY(-1px)" : "none",
                        display: "flex",
                        flexDirection: "column",
                        gap: "14px",
                      }}
                    >
                      {/* CARD TOP: ICON + TITLE/BADGE + AMOUNT PILL */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          justifyContent: "space-between",
                          gap: "12px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                          {/* LEFT ICON SQUARE */}
                          <div
                            style={{
                              width: "48px",
                              height: "48px",
                              borderRadius: "14px",
                              background: cat.iconBg,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <ScenarioIcon category={cat.category} color={cat.themeColor} />
                          </div>

                          {/* VERTICAL DIVIDER */}
                          <div
                            style={{
                              width: "1px",
                              height: "40px",
                              background: "#E2E8F0",
                              flexShrink: 0,
                            }}
                          />

                          {/* TITLE & RISK BADGE */}
                          <div style={{ minWidth: 0 }}>
                            <h4
                              style={{
                                margin: 0,
                                fontSize: "17px",
                                fontWeight: "700",
                                color: "#111827",
                                lineHeight: "22px",
                                letterSpacing: "-0.015em",
                              }}
                            >
                              {sc.title}
                            </h4>
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                                marginTop: "6px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                background: cat.badgeBg,
                                color: cat.themeColor,
                                fontSize: "12px",
                                fontWeight: "700",
                                lineHeight: "16px",
                              }}
                            >
                              <RiskBadgeIcon category={cat.category} color={cat.themeColor} />
                              <span>{sc.id.startsWith("crit") && !sc.source_transaction_id ? "Recipient restriction" : cat.riskBadgeLabel}</span>
                            </div>
                          </div>
                        </div>

                        {/* AMOUNT PILL */}
                        <div
                          style={{
                            background: cat.amountBg,
                            color: cat.amountColor,
                            padding: "8px 14px",
                            borderRadius: "12px",
                            fontSize: "18px",
                            fontWeight: "800",
                            lineHeight: "20px",
                            letterSpacing: "-0.02em",
                            flexShrink: 0,
                          }}
                        >
                          ₹{sc.amount.toLocaleString()}
                        </div>
                      </div>

                      {/* DESCRIPTION */}
                      {sc.description && (
                        <p
                          style={{
                            margin: 0,
                            fontSize: "13.5px",
                            color: "#4B5563",
                            lineHeight: "19px",
                          }}
                        >
                          {sc.description}
                        </p>
                      )}

                      {/* SENDER -> RECEIVER ROUTE BOX */}
                      <div
                        style={{
                          background: "#F8FAFC",
                          border: "1px solid #EEF2F6",
                          borderRadius: "14px",
                          padding: "12px 16px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                        }}
                      >
                        {/* FROM */}
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: "40px",
                              height: "40px",
                              borderRadius: "50%",
                              background: "#E6F7E8",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <PartyUserIcon color="#16650D" />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: "11.5px", color: "#4B5563", lineHeight: "14px" }}>
                              From
                            </div>
                            <div
                              style={{
                                fontSize: "15px",
                                fontWeight: "700",
                                color: "#111827",
                                lineHeight: "20px",
                              }}
                            >
                              {sc.sender}
                            </div>
                            <div
                              style={{
                                fontSize: "12.5px",
                                color: "#4B5563",
                                lineHeight: "16px",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {formatPartyName(sc.senderName)}
                            </div>
                          </div>
                        </div>

                        {/* ARROW */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: cat.accentColor,
                            flexShrink: 0,
                          }}
                        >
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                          </svg>
                        </div>

                        {/* TO */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "12px",
                            minWidth: 0,
                            flex: 1,
                            justifyContent: "flex-end",
                          }}
                        >
                          <div
                            style={{
                              width: "40px",
                              height: "40px",
                              borderRadius: "50%",
                              background: "#E8F1FE",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                          >
                            <PartyUserIcon color="#1D4ED8" />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: "11.5px", color: "#4B5563", lineHeight: "14px" }}>
                              To
                            </div>
                            <div
                              style={{
                                fontSize: "15px",
                                fontWeight: "700",
                                color: "#111827",
                                lineHeight: "20px",
                              }}
                            >
                              {sc.receiver}
                            </div>
                            <div
                              style={{
                                fontSize: "12.5px",
                                color: "#4B5563",
                                lineHeight: "16px",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {formatPartyName(sc.receiverName)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* ACTION: LOAD SCENARIO BUTTON */}
                      <button
                        type="button"
                        id={`load-scenario-btn-${sc.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectScenario(sc);
                        }}
                        style={{
                          width: "100%",
                          marginTop: "2px",
                          background: cat.buttonBg,
                          color: "#FFFFFF",
                          border: "none",
                          padding: "12px 18px",
                          borderRadius: "10px",
                          fontSize: "15px",
                          fontWeight: "700",
                          cursor: "pointer",
                          transition: "background 0.15s ease, transform 0.15s ease",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "10px",
                          boxShadow: isSelected ? `0 4px 12px ${cat.glowColor}` : "none",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = cat.buttonHoverBg;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = cat.buttonBg;
                        }}
                      >
                        {isSelected ? (
                          <>
                            <FaCheck size={13} /> Active in Simulator
                          </>
                        ) : (
                          <>
                            <PlayOutlineIcon /> Load Scenario
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DemoRiskScenarios;
