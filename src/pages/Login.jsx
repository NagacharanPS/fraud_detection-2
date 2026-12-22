import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FaLock,
  FaEnvelope,
  FaShieldAlt,
  FaArrowRight,
  FaExclamationTriangle,
  FaSyncAlt,
  FaUserCheck,
  FaCheckCircle,
  FaFingerprint,
  FaCamera,
  FaUpload,
  FaTimes,
  FaBolt,
} from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import API from "../api";

export default function Login() {
  const navigate = useNavigate();
  const { login, faceLogin } = useAuth();

  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [backendError, setBackendError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoUsers, setDemoUsers] = useState([]);

  // Biometric Face Login State
  const [showFaceModal, setShowFaceModal] = useState(false);
  const [faceMode, setFaceMode] = useState("camera"); // 'camera' | 'upload'
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [faceImage, setFaceImage] = useState(null);
  const [isVerifyingFace, setIsVerifyingFace] = useState(false);
  const [faceSuccess, setFaceSuccess] = useState(false);
  const [faceModalError, setFaceModalError] = useState("");

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    async function loadDemoUsers() {
      try {
        const res = await API.get("/api/auth/demo-users");
        if (res.data && Array.isArray(res.data)) {
          setDemoUsers(res.data);
          setBackendError("");
        }
      } catch (err) {
        console.error("Could not fetch demo users:", err);
        setBackendError("Backend server is unreachable. Please verify that the API server is running on http://localhost:3000.");
      }
    }
    loadDemoUsers();
  }, []);

  // Sync camera feed to videoRef
  useEffect(() => {
    if (showFaceModal && cameraActive && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch((e) => console.warn("Video play error:", e));
    }
  }, [showFaceModal, cameraActive]);

  // Cleanup camera stream
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleEmailChange = (val) => {
    setEmailOrPhone(val);
    if (emailError) setEmailError("");
    if (error) setError("");
  };

  const handlePasswordChange = (val) => {
    setPassword(val);
    if (passwordError) setPasswordError("");
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setEmailError("");
    setPasswordError("");

    let hasError = false;
    const trimmedInput = emailOrPhone.trim();

    if (!trimmedInput) {
      setEmailError("Please enter your email or registered phone number.");
      hasError = true;
    } else if (trimmedInput.includes("@")) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmedInput)) {
        setEmailError("Please enter a valid email address (e.g. rahul@payguard.com).");
        hasError = true;
      }
    } else {
      const digits = trimmedInput.replace(/\D/g, "");
      if (digits.length < 10) {
        setEmailError("Please enter a valid 10-digit mobile number.");
        hasError = true;
      }
    }

    if (!password) {
      setPasswordError("Please enter your password.");
      hasError = true;
    }

    if (hasError) return;

    setLoading(true);

    try {
      await login(emailOrPhone, password);
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Invalid credentials. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (demoUser) => {
    setEmailOrPhone(demoUser.email);
    setPassword(demoUser.demo_password);
    setEmailError("");
    setPasswordError("");
    setError("");
  };

  /* ---------------- Biometric Face Login Handlers ---------------- */

  const openFaceModal = () => {
    setError("");
    const trimmed = emailOrPhone.trim();
    if (!trimmed) {
      setEmailError("Please enter your email or registered phone number first.");
      return;
    }
    setShowFaceModal(true);
    setFaceImage(null);
    setFaceSuccess(false);
    setFaceModalError("");
    setFaceMode("camera");
    setTimeout(() => {
      startCamera();
    }, 100);
  };

  const closeFaceModal = () => {
    stopCamera();
    setShowFaceModal(false);
    setFaceImage(null);
    setFaceSuccess(false);
    setIsVerifyingFace(false);
    setFaceModalError("");
  };

  const startCamera = async () => {
    stopCamera();
    setCameraError("");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera is not supported on this browser or platform.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    } catch (err) {
      console.warn("Camera access denied:", err);
      setCameraActive(false);
      setCameraError("Camera unavailable. Please allow camera permissions or upload a photo file.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureAndAuthenticateFace = async () => {
    if (!videoRef.current) return;

    try {
      setIsVerifyingFace(true);
      setFaceModalError("");
      setError("");

      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth || 480;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      setFaceImage(dataUrl);
      stopCamera();

      // Authenticate with server using real OpenCV face matching
      await faceLogin(emailOrPhone.trim(), dataUrl);

      setFaceSuccess(true);
      setTimeout(() => {
        closeFaceModal();
        navigate("/");
      }, 1000);
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || err.message || "Biometric verification failed.";
      setFaceModalError(msg);
      setError(msg);
      setIsVerifyingFace(false);
    }
  };

  const handlePhotoUploadAuth = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target.result;
      setFaceImage(dataUrl);
      stopCamera();
      setIsVerifyingFace(true);
      setFaceModalError("");
      setError("");

      try {
        await faceLogin(emailOrPhone.trim(), dataUrl);
        setFaceSuccess(true);
        setTimeout(() => {
          closeFaceModal();
          navigate("/");
        }, 1000);
      } catch (err) {
        const msg = err.response?.data?.error || err.response?.data?.message || err.message || "Biometric verification failed.";
        setFaceModalError(msg);
        setError(msg);
        setIsVerifyingFace(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRetryFace = () => {
    setFaceModalError("");
    setFaceImage(null);
    setFaceSuccess(false);
    if (faceMode === "camera") {
      startCamera();
    } else {
      fileInputRef.current?.click();
    }
  };

  return (
    <div
      style={{
        maxWidth: "500px",
        margin: "0 auto",
        background: "#ffffff",
        borderRadius: "20px",
        padding: "36px",
        boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
        border: "1px solid #E5E7EB",
      }}
    >
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: "28px" }}>
        <div
          style={{
            width: "56px",
            height: "56px",
            background: "linear-gradient(135deg, #2563EB, #1D4ED8)",
            color: "#ffffff",
            borderRadius: "16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "24px",
            margin: "0 auto 14px",
            boxShadow: "0 4px 14px rgba(37,99,235,0.3)",
          }}
        >
          <FaShieldAlt />
        </div>
        <h2 style={{ fontSize: "22px", fontWeight: "700", color: "#111827", margin: "0 0 6px" }}>
          Login to PayGuard
        </h2>
        <p style={{ fontSize: "14px", color: "#6B7280", margin: 0 }}>
          Access your secure UPI account &amp; biometric protection
        </p>
      </div>

      {backendError && (
        <div
          style={{
            background: "#FEF2F2",
            border: "1px solid #F87171",
            borderRadius: "12px",
            padding: "12px 16px",
            color: "#991B1B",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "20px",
          }}
        >
          <FaExclamationTriangle style={{ flexShrink: 0, fontSize: "16px", color: "#DC2626" }} />
          <span>{backendError}</span>
        </div>
      )}

      {error && (
        <div
          style={{
            background: "#FEE2E2",
            border: "1px solid #FCA5A5",
            borderRadius: "12px",
            padding: "12px 16px",
            color: "#991B1B",
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            marginBottom: "20px",
          }}
        >
          <FaExclamationTriangle style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {/* Email or Phone */}
        <div style={{ marginBottom: "18px" }}>
          <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
            Email or Phone
          </label>
          <div style={{ position: "relative" }}>
            <FaEnvelope style={{ position: "absolute", left: "14px", top: "14px", color: "#9CA3AF" }} />
            <input
              type="text"
              value={emailOrPhone}
              onChange={(e) => handleEmailChange(e.target.value)}
              placeholder="Email or phone"
              style={{
                width: "100%",
                padding: "12px 14px 12px 40px",
                borderRadius: "10px",
                border: emailError ? "1px solid #DC2626" : "1px solid #D1D5DB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          {emailError && (
            <div style={{ color: "#DC2626", fontSize: "12px", fontWeight: "600", marginTop: "5px", display: "flex", alignItems: "center", gap: "4px" }}>
              <FaExclamationTriangle /> {emailError}
            </div>
          )}
        </div>

        {/* Password */}
        <div style={{ marginBottom: "22px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
            <label style={{ fontSize: "13px", fontWeight: "600", color: "#374151" }}>
              Password
            </label>
          </div>
          <div style={{ position: "relative" }}>
            <FaLock style={{ position: "absolute", left: "14px", top: "14px", color: "#9CA3AF" }} />
            <input
              type="password"
              value={password}
              onChange={(e) => handlePasswordChange(e.target.value)}
              placeholder="Password"
              style={{
                width: "100%",
                padding: "12px 14px 12px 40px",
                borderRadius: "10px",
                border: passwordError ? "1px solid #DC2626" : "1px solid #D1D5DB",
                fontSize: "14px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          {passwordError && (
            <div style={{ color: "#DC2626", fontSize: "12px", fontWeight: "600", marginTop: "5px", display: "flex", alignItems: "center", gap: "4px" }}>
              <FaExclamationTriangle /> {passwordError}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            background: "#2563EB",
            color: "#ffffff",
            border: "none",
            borderRadius: "12px",
            padding: "14px",
            fontSize: "15px",
            fontWeight: "600",
            cursor: loading ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            boxShadow: "0 4px 12px rgba(37,99,235,0.25)",
            marginBottom: "12px",
          }}
        >
          {loading ? (
            <>
              <FaSyncAlt className="animate-spin" /> Authenticating...
            </>
          ) : (
            <>
              Sign In with Password <FaArrowRight />
            </>
          )}
        </button>

        {/* Biometric Face Login Button */}
        <button
          type="button"
          onClick={openFaceModal}
          style={{
            width: "100%",
            background: "#EFF6FF",
            color: "#1D4ED8",
            border: "1px solid #BFDBFE",
            borderRadius: "12px",
            padding: "12px",
            fontSize: "14px",
            fontWeight: "700",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            transition: "all 0.2s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "#DBEAFE";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "#EFF6FF";
          }}
        >
          <FaFingerprint style={{ fontSize: "16px" }} /> Sign In with Face Biometrics
        </button>
      </form>

      {/* Sign Up Link */}
      <div style={{ marginTop: "24px", textAlign: "center", fontSize: "14px", color: "#6B7280" }}>
        Don't have an account?{" "}
        <Link to="/signup" style={{ color: "#2563EB", fontWeight: "600", textDecoration: "none" }}>
          Create an Account
        </Link>
      </div>

      {/* ======================================================== */}
      {/* BIOMETRIC FACE LOGIN MODAL */}
      {/* ======================================================== */}
      {showFaceModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.75)",
            backdropFilter: "blur(6px)",
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              background: "#FFFFFF",
              borderRadius: "24px",
              padding: "28px",
              maxWidth: "460px",
              width: "100%",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
              textAlign: "center",
              position: "relative",
            }}
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={closeFaceModal}
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                border: "none",
                background: "#F1F5F9",
                color: "#64748B",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <FaTimes />
            </button>

            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "#DBEAFE",
                color: "#2563EB",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                margin: "0 auto 12px",
              }}
            >
              <FaFingerprint />
            </div>

            <h3 style={{ margin: "0 0 6px", fontSize: "19px", fontWeight: "800", color: "#0F172A" }}>
              PayGuard Biometric Sign-In
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748B" }}>
              Verifying biometrics for <strong>{emailOrPhone}</strong>
            </p>

            {/* Hidden upload input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUploadAuth}
              style={{ display: "none" }}
            />

            {/* Mode Tabs */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px",
                background: "#F1F5F9",
                padding: "4px",
                borderRadius: "10px",
                marginBottom: "16px",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setFaceMode("camera");
                  setFaceModalError("");
                  setFaceImage(null);
                  startCamera();
                }}
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "none",
                  background: faceMode === "camera" ? "#FFFFFF" : "transparent",
                  color: faceMode === "camera" ? "#2563EB" : "#64748B",
                  fontWeight: faceMode === "camera" ? "700" : "500",
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  boxShadow: faceMode === "camera" ? "0 2px 5px rgba(0,0,0,0.06)" : "none",
                }}
              >
                <FaCamera /> Webcam
              </button>
              <button
                type="button"
                onClick={() => {
                  setFaceMode("upload");
                  stopCamera();
                  fileInputRef.current?.click();
                }}
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "none",
                  background: faceMode === "upload" ? "#FFFFFF" : "transparent",
                  color: faceMode === "upload" ? "#2563EB" : "#64748B",
                  fontWeight: faceMode === "upload" ? "700" : "500",
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  boxShadow: faceMode === "upload" ? "0 2px 5px rgba(0,0,0,0.06)" : "none",
                }}
              >
                <FaUpload /> Photo File
              </button>
            </div>

            {/* Video / Preview Box */}
            <div
              style={{
                position: "relative",
                width: "200px",
                height: "200px",
                margin: "0 auto 16px",
                borderRadius: "50%",
                overflow: "hidden",
                border: faceSuccess
                  ? "4px solid #16A34A"
                  : faceModalError
                  ? "4px solid #DC2626"
                  : isVerifyingFace
                  ? "4px solid #2563EB"
                  : "4px solid #CBD5E1",
                background: "#0F172A",
                boxShadow: faceSuccess ? "0 0 20px rgba(22, 163, 74, 0.4)" : "none",
              }}
            >
              {faceSuccess ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "#16A34A",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#FFFFFF",
                  }}
                >
                  <FaCheckCircle style={{ fontSize: "48px", marginBottom: "8px" }} />
                  <span style={{ fontSize: "14px", fontWeight: "700" }}>Face Verified!</span>
                </div>
              ) : faceImage ? (
                <img
                  src={faceImage}
                  alt="Captured face"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : cameraActive ? (
                <>
                  <video
                    ref={(el) => {
                      videoRef.current = el;
                      if (el && streamRef.current && el.srcObject !== streamRef.current) {
                        el.srcObject = streamRef.current;
                        el.play().catch(() => {});
                      }
                    }}
                    playsInline
                    muted
                    autoPlay
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      transform: "scaleX(-1)",
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      inset: "14px",
                      borderRadius: "50%",
                      border: "2px dashed rgba(255,255,255,0.7)",
                      pointerEvents: "none",
                    }}
                  />
                </>
              ) : (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#94A3B8",
                  }}
                >
                  <FaCamera style={{ fontSize: "36px", marginBottom: "8px" }} />
                  <span style={{ fontSize: "12px" }}>Camera Off</span>
                </div>
              )}
            </div>

            {/* In-Modal Error Display */}
            {faceModalError && (
              <div
                style={{
                  background: "#FEE2E2",
                  border: "1px solid #FCA5A5",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  color: "#991B1B",
                  fontSize: "12px",
                  fontWeight: "600",
                  marginBottom: "14px",
                  textAlign: "center",
                }}
              >
                {faceModalError}
              </div>
            )}

            {cameraError && !faceModalError && (
              <div
                style={{
                  background: "#FEF3C7",
                  border: "1px solid #FDE68A",
                  borderRadius: "8px",
                  padding: "8px 12px",
                  color: "#92400E",
                  fontSize: "12px",
                  marginBottom: "14px",
                }}
              >
                {cameraError}
              </div>
            )}

            {/* Actions */}
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              {faceModalError ? (
                <button
                  type="button"
                  onClick={handleRetryFace}
                  style={{
                    flex: 2,
                    background: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "10px",
                    padding: "12px",
                    fontSize: "14px",
                    fontWeight: "700",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 4px 12px rgba(37,99,235,0.25)",
                  }}
                >
                  <FaSyncAlt /> Retry Face Scan
                </button>
              ) : faceMode === "upload" ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isVerifyingFace || faceSuccess}
                  style={{
                    flex: 2,
                    background: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "10px",
                    padding: "12px",
                    fontSize: "14px",
                    fontWeight: "700",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 4px 12px rgba(37,99,235,0.25)",
                  }}
                >
                  <FaUpload /> {faceImage ? "Choose Another Photo" : "Upload Face Photo"}
                </button>
              ) : cameraActive && !faceSuccess ? (
                <button
                  type="button"
                  onClick={captureAndAuthenticateFace}
                  disabled={isVerifyingFace}
                  style={{
                    flex: 2,
                    background: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "10px",
                    padding: "12px",
                    fontSize: "14px",
                    fontWeight: "700",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    boxShadow: "0 4px 12px rgba(37,99,235,0.25)",
                  }}
                >
                  {isVerifyingFace ? (
                    <>
                      <FaSyncAlt className="animate-spin" /> Matching OpenCV SFace...
                    </>
                  ) : (
                    <>
                      <FaCamera /> Scan &amp; Log In
                    </>
                  )}
                </button>
              ) : null}

              <button
                type="button"
                onClick={closeFaceModal}
                style={{
                  flex: 1,
                  padding: "12px 18px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#F8FAFC",
                  color: "#475569",
                  fontSize: "13px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
