import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaShieldAlt,
  FaSignOutAlt,
  FaSignInAlt,
  FaUserPlus,
  FaChevronDown,
  FaUser,
  FaEnvelope,
  FaPhone,
  FaIdCard,
  FaFingerprint,
  FaCheckCircle,
  FaExclamationTriangle,
  FaCalendarAlt,
  FaWallet,
  FaTrashAlt,
} from "react-icons/fa";
import API from "../api";
import { useAuth } from "../context/AuthContext";

function formatCleanHandle(user) {
  if (!user) return "";
  if (user.email && !/payguard/i.test(user.email)) {
    return user.email;
  }
  const rawUpi = user.account?.upi_id || "";
  if (rawUpi && !/payguard/i.test(rawUpi)) {
    return rawUpi;
  }
  if (rawUpi && /@payguard/i.test(rawUpi)) {
    return rawUpi.replace(/@payguard(\.com)?/gi, "@upi");
  }
  if (user.phone_number) return user.phone_number;
  return user.account_id || "";
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Navbar() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const dropdownRef = useRef(null);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!profileOpen) {
      setConfirmDelete(false);
      setDeleteError("");
      return;
    }

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  const handleLogout = () => {
    setProfileOpen(false);
    setConfirmDelete(false);
    logout();
    navigate("/login");
  };

  const handleDeleteAccount = async () => {
    if (!user?.user_id) return;
    try {
      setIsDeleting(true);
      setDeleteError("");
      await API.delete("/api/auth/delete-account", {
        data: { user_id: user.user_id },
      });
      setProfileOpen(false);
      setConfirmDelete(false);
      logout();
      navigate("/login");
    } catch (err) {
      setDeleteError(err.response?.data?.error || "Failed to delete account. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const hasFaceEnrolled = Boolean(user?.has_face_enrolled || user?.biometric_info);
  const cleanSubtitle = formatCleanHandle(user);
  const cleanUpi = user?.account?.upi_id
    ? user.account.upi_id.replace(/@payguard(\.com)?/gi, "@upi")
    : null;

  return (
    <nav
      style={{
        background: "#ffffff",
        boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
        padding: "14px 28px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        position: "sticky",
        top: 0,
        zIndex: 100,
      }}
    >
      {/* Brand Logo & Name */}
      <Link
        to="/"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          textDecoration: "none",
        }}
      >
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            background: "linear-gradient(135deg, #2563EB, #1D4ED8)",
            color: "#fff",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            fontSize: "20px",
            boxShadow: "0 4px 10px rgba(37,99,235,0.25)",
          }}
        >
          <FaShieldAlt />
        </div>

        <div>
          <h2
            style={{
              margin: 0,
              color: "#111827",
              fontWeight: "800",
              fontSize: "18px",
              letterSpacing: "-0.3px",
            }}
          >
            UPI PayGuard AI
          </h2>

          <p
            style={{
              margin: "2px 0 0",
              color: "#6B7280",
              fontSize: "12px",
              fontWeight: "500",
            }}
          >
            Real-Time Fraud Detection and Prevention
          </p>
        </div>
      </Link>

      {/* Right-Side Authentication Controls */}
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        {isAuthenticated && user ? (
          <div ref={dropdownRef} style={{ position: "relative" }}>
            {/* Clickable User Profile Button */}
            <button
              type="button"
              id="navbar-profile-btn"
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-expanded={profileOpen}
              aria-haspopup="true"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                background: profileOpen ? "#EFF6FF" : "#F8FAFC",
                border: profileOpen ? "1px solid #93C5FD" : "1px solid #E2E8F0",
                padding: "6px 14px",
                borderRadius: "12px",
                cursor: "pointer",
                transition: "all 0.15s ease",
                boxShadow: profileOpen ? "0 2px 10px rgba(37,99,235,0.12)" : "none",
              }}
            >
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #2563EB, #1E40AF)",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "800",
                  fontSize: "14px",
                  boxShadow: "0 2px 6px rgba(37,99,235,0.2)",
                  flexShrink: 0,
                }}
              >
                {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
              </div>

              <div style={{ textAlign: "left" }}>
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: "700",
                    color: "#1E293B",
                    lineHeight: 1.2,
                  }}
                >
                  {user.full_name || "Active User"}
                </div>
                {cleanSubtitle && (
                  <div style={{ fontSize: "11px", color: "#64748B", marginTop: "1px" }}>
                    {cleanSubtitle}
                  </div>
                )}
              </div>

              <FaChevronDown
                style={{
                  fontSize: "11px",
                  color: "#64748B",
                  marginLeft: "4px",
                  transform: profileOpen ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.15s ease",
                }}
              />
            </button>

            {/* Interactive Profile Dropdown Panel */}
            {profileOpen && (
              <div
                id="navbar-profile-dropdown"
                style={{
                  position: "absolute",
                  top: "calc(100% + 10px)",
                  right: 0,
                  width: "340px",
                  maxWidth: "calc(100vw - 32px)",
                  background: "#FFFFFF",
                  borderRadius: "16px",
                  border: "1px solid #E2E8F0",
                  boxShadow: "0 20px 40px -12px rgba(15, 23, 42, 0.2)",
                  overflow: "hidden",
                  zIndex: 200,
                }}
              >
                {/* Header */}
                <div
                  style={{
                    padding: "16px 18px",
                    background: "linear-gradient(135deg, #EFF6FF, #F8FAFC)",
                    borderBottom: "1px solid #E2E8F0",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "50%",
                      background: "linear-gradient(135deg, #2563EB, #1E40AF)",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: "800",
                      fontSize: "18px",
                      flexShrink: 0,
                    }}
                  >
                    {user.full_name ? user.full_name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: "15px",
                        fontWeight: "800",
                        color: "#0F172A",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {user.full_name || "Active User"}
                    </div>
                  </div>
                </div>

                {/* Account Details */}
                <div style={{ padding: "14px 18px", borderBottom: "1px solid #F1F5F9" }}>
                  <div
                    style={{
                      fontSize: "10.5px",
                      fontWeight: "700",
                      color: "#64748B",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      marginBottom: "10px",
                    }}
                  >
                    Account Details
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
                    <DetailRow
                      icon={<FaUser />}
                      label="Full Name"
                      value={user.full_name || "—"}
                    />
                    <DetailRow
                      icon={<FaEnvelope />}
                      label="Email"
                      value={user.email || "—"}
                    />
                    <DetailRow
                      icon={<FaPhone />}
                      label="Mobile"
                      value={user.phone_number || "—"}
                    />
                    {cleanUpi && (
                      <DetailRow
                        icon={<FaIdCard />}
                        label="UPI ID"
                        value={cleanUpi}
                      />
                    )}
                    <DetailRow
                      icon={<FaCalendarAlt />}
                      label="Created"
                      value={formatDate(user.created_at)}
                    />
                  </div>
                </div>

                {/* Face Biometric Data */}
                <div style={{ padding: "14px 18px", borderBottom: "1px solid #F1F5F9" }}>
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
                        fontSize: "10.5px",
                        fontWeight: "700",
                        color: "#64748B",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <FaFingerprint /> Face Biometric Data
                    </span>

                    <span
                      style={{
                        fontSize: "10.5px",
                        fontWeight: "700",
                        padding: "2px 8px",
                        borderRadius: "999px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        background: hasFaceEnrolled ? "#DCFCE7" : "#FEF3C7",
                        color: hasFaceEnrolled ? "#166534" : "#92400E",
                      }}
                    >
                      {hasFaceEnrolled ? (
                        <>
                          <FaCheckCircle style={{ fontSize: "10px" }} /> Enrolled
                        </>
                      ) : (
                        <>
                          <FaExclamationTriangle style={{ fontSize: "10px" }} /> Not Enrolled
                        </>
                      )}
                    </span>
                  </div>

                  {hasFaceEnrolled ? (
                    <div
                      style={{
                        background: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                        borderRadius: "10px",
                        padding: "10px 12px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                        fontSize: "11.5px",
                      }}
                    >
                      <BioRow label="Status" value="Enrolled" />
                      {user.biometric_info?.enrolled_at && (
                        <BioRow
                          label="Enrolled Date"
                          value={formatDate(user.biometric_info.enrolled_at)}
                        />
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        background: "#FFFBEB",
                        border: "1px solid #FDE68A",
                        borderRadius: "10px",
                        padding: "10px 12px",
                        fontSize: "11.5px",
                        color: "#92400E",
                        lineHeight: "1.4",
                      }}
                    >
                      No face template saved yet. Enroll your face during a high-risk verification step to enable dynamic matching.
                    </div>
                  )}
                </div>

                {/* Logout & Delete Account inside Profile Section */}
                <div style={{ padding: "12px 18px", background: "#F8FAFC", display: "flex", flexDirection: "column", gap: "8px" }}>
                  {deleteError && (
                    <div
                      style={{
                        background: "#FEF2F2",
                        border: "1px solid #FECACA",
                        color: "#991B1B",
                        fontSize: "11.5px",
                        padding: "7px 10px",
                        borderRadius: "8px",
                      }}
                    >
                      {deleteError}
                    </div>
                  )}

                  {!confirmDelete ? (
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        id="profile-logout-btn"
                        onClick={handleLogout}
                        style={{
                          flex: 1,
                          background: "#FFFFFF",
                          color: "#334155",
                          border: "1px solid #CBD5E1",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          fontWeight: "700",
                          fontSize: "12.5px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          transition: "background 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#F1F5F9";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "#FFFFFF";
                        }}
                      >
                        <FaSignOutAlt /> Log Out
                      </button>

                      <button
                        type="button"
                        id="profile-delete-btn"
                        onClick={() => setConfirmDelete(true)}
                        style={{
                          flex: 1,
                          background: "#FEE2E2",
                          color: "#991B1B",
                          border: "1px solid #FCA5A5",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          fontWeight: "700",
                          fontSize: "12.5px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          transition: "background 0.15s ease",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#FECACA";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "#FEE2E2";
                        }}
                      >
                        <FaTrashAlt /> Delete Account
                      </button>
                    </div>
                  ) : (
                    <div
                      style={{
                        background: "#FEF2F2",
                        border: "1px solid #FCA5A5",
                        borderRadius: "10px",
                        padding: "10px 12px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      <div style={{ fontSize: "11.5px", color: "#991B1B", fontWeight: "600", lineHeight: "1.4" }}>
                        Permanently delete your account and all saved details from the database?
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDelete(false);
                            setDeleteError("");
                          }}
                          disabled={isDeleting}
                          style={{
                            flex: 1,
                            background: "#FFFFFF",
                            color: "#475569",
                            border: "1px solid #CBD5E1",
                            padding: "8px 10px",
                            borderRadius: "8px",
                            fontWeight: "600",
                            fontSize: "12px",
                            cursor: isDeleting ? "not-allowed" : "pointer",
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          id="profile-confirm-delete-btn"
                          onClick={handleDeleteAccount}
                          disabled={isDeleting}
                          style={{
                            flex: 1,
                            background: "#DC2626",
                            color: "#FFFFFF",
                            border: "none",
                            padding: "8px 10px",
                            borderRadius: "8px",
                            fontWeight: "700",
                            fontSize: "12px",
                            cursor: isDeleting ? "not-allowed" : "pointer",
                          }}
                        >
                          {isDeleting ? "Deleting..." : "Confirm Delete"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Unauthenticated State: Login & Sign Up */}
            <Link
              to="/login"
              style={{
                background: "#F1F5F9",
                color: "#334155",
                border: "1px solid #CBD5E1",
                padding: "9px 18px",
                borderRadius: "10px",
                fontWeight: "700",
                fontSize: "13px",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                transition: "all 0.15s ease",
              }}
            >
              <FaSignInAlt /> Login
            </Link>

            <Link
              to="/signup"
              style={{
                background: "linear-gradient(135deg, #2563EB, #1D4ED8)",
                color: "#FFFFFF",
                padding: "9px 18px",
                borderRadius: "10px",
                fontWeight: "700",
                fontSize: "13px",
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 2px 8px rgba(37,99,235,0.3)",
                transition: "all 0.15s ease",
              }}
            >
              <FaUserPlus /> Sign Up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}

function DetailRow({ icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "12.5px" }}>
      <span style={{ color: "#64748B", fontSize: "12px", width: "14px", display: "flex", justifyContent: "center", flexShrink: 0 }}>
        {icon}
      </span>
      <span style={{ color: "#64748B", width: "62px", flexShrink: 0 }}>{label}</span>
      <span
        style={{
          color: "#0F172A",
          fontWeight: "600",
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

function BioRow({ label, value, mono = false }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
      <span style={{ color: "#64748B", flexShrink: 0 }}>{label}</span>
      <span
        style={{
          color: "#0F172A",
          fontWeight: "600",
          fontFamily: mono ? "monospace" : "inherit",
          fontSize: mono ? "11px" : "11.5px",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          textAlign: "right",
        }}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

export default Navbar;
