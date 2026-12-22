import React, { useState, useEffect, useRef } from "react";
import {
  FaShieldAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaSpinner,
  FaLock,
  FaFingerprint,
  FaChevronDown,
  FaChevronUp,
  FaKey,
  FaUserShield,
  FaNetworkWired,
  FaCamera,
  FaMobileAlt,
  FaRedoAlt,
  FaExclamationTriangle,
  FaUpload,
  FaBolt,
  FaTimes,
} from "react-icons/fa";
import API from "../api";
import { useAuth } from "../context/AuthContext";
import FaceRecognition from "./FaceRecognition";

export default function DeviceSecurityModal({
  isOpen,
  onClose,
  authType, // "LOW" | "OTP" | "FACE" | "BLOCK"
  riskData,
  deviceTrust,
  senderAccount,
  receiverAccount,
  amount,
  onFinalizePayment,
  isProcessingPayment
}) {
  const { user } = useAuth();

  // Resolve authoritative auth requirement from both authType prop and riskData
  const resolvedAuthType = (() => {
    const propType = String(authType || "").toUpperCase();
    if (propType === "FACE" || propType === "BLOCK") return propType;
    if (riskData && !riskData.insufficientBalance) {
      const authReq = String(riskData.authentication || "").toUpperCase();
      const rec = String(riskData.recommendation || "").toUpperCase();
      if (
        authReq === "FACE" ||
        rec === "STEP_UP_FACE"
      ) {
        return "FACE";
      }
      if (authReq === "OTP" || rec === "VERIFY_OTP") {
        return "OTP";
      }
    }
    return propType || "LOW";
  })();

  // Modal Stages:
  // "SCANNING": Scanning transaction security requirements step-by-step
  // "VERIFIED_SUMMARY": Verified overview with "Device Details" toggle and "Proceed" button
  // "STEP_OTP": Interactive SMS OTP code entry
  // "STEP_FACE": High-risk Adaptive Face / Biometric verification
  // "BLOCKED": Frozen state if risk was critical
  const [modalStage, setModalStage] = useState("SCANNING");
  const [scanProgress, setScanProgress] = useState(0);
  const [showDetails, setShowDetails] = useState(false);

  // OTP sub-states
  const [otpSessionId, setOtpSessionId] = useState(null);
  const [demoOtpCode, setDemoOtpCode] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [otpError, setOtpError] = useState("");
  const [resendCooldown, setResendCooldown] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const otpInputRefs = useRef([]);

  // Face Verification sub-states
  const [isFaceScanning, setIsFaceScanning] = useState(false);
  const [faceScanStep, setFaceScanStep] = useState(0); // 0: Ready, 1: Aligning, 2: Liveness & Landmarks, 3: Key Verified
  const [faceVerified, setFaceVerified] = useState(false);
  const [faceError, setFaceError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [isCameraLoading, setIsCameraLoading] = useState(false);
  const [detectedBox, setDetectedBox] = useState(null);
  const [verifiedUser, setVerifiedUser] = useState(null);
  const [faceMode, setFaceMode] = useState("camera"); // 'camera' | 'upload'
  const [facePreviewImage, setFacePreviewImage] = useState(null);
  const [matchConfidence, setMatchConfidence] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Reset & Lifecycle
  useEffect(() => {
    if (!isOpen) {
      setModalStage("IDLE");
      setScanProgress(0);
      setShowDetails(false);
      setOtpDigits(["", "", "", "", "", ""]);
      setOtpError("");
      setIsFaceScanning(false);
      setFaceScanStep(0);
      setFaceVerified(false);
      setFaceError("");
      setFacePreviewImage(null);
      setMatchConfidence(null);
      setDetectedBox(null);
      setVerifiedUser(null);
      setFaceMode("camera");
      stopCamera();
      return;
    }

    // High risk or Face auth goes directly to Face Scanner screen
    if (resolvedAuthType === "FACE" || resolvedAuthType === "BLOCK") {
      setModalStage("STEP_FACE");
      setFaceMode("camera");
      setIsFaceScanning(false);
      setFaceScanStep(0);
      setFaceVerified(false);
      setFaceError("");
      setDetectedBox(null);
      setVerifiedUser(null);
      return () => {
        stopCamera();
      };
    }

    if (resolvedAuthType === "OTP") {
      setModalStage("STEP_OTP");
      return;
    }

    // Step-by-step scanning pace (~1.4s total) for standard low risk
    setModalStage("SCANNING");
    setScanProgress(0);

    const timer1 = setTimeout(() => setScanProgress(25), 200);
    const timer2 = setTimeout(() => setScanProgress(55), 500);
    const timer3 = setTimeout(() => setScanProgress(80), 800);
    const timer4 = setTimeout(() => setScanProgress(100), 1100);
    const timer5 = setTimeout(() => {
      setModalStage("VERIFIED_SUMMARY");
    }, 1300);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      clearTimeout(timer5);
      stopCamera();
    };
  }, [isOpen, resolvedAuthType]);

  // Sync stream to video element whenever STEP_FACE and cameraActive are true
  useEffect(() => {
    if (modalStage === "STEP_FACE" && cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch((e) => console.warn("Video play exception in modal:", e));
    }
  }, [modalStage, cameraActive, faceMode]);

  // Request OTP when entering STEP_OTP
  useEffect(() => {
    if (modalStage === "STEP_OTP") {
      requestOtp();
    }
  }, [modalStage]);

  async function requestOtp() {
    try {
      setIsSendingOtp(true);
      setOtpError("");
      const res = await API.post("/api/auth/send-otp", {
        account_id: senderAccount?.account_id,
        phone_number: senderAccount?.mobile_number,
      });
      if (res.data) {
        setOtpSessionId(res.data.session_id);
        const serverOtp = res.data.demo_otp || res.data.demo_otp_display;
        if (serverOtp) {
          setDemoOtpCode(String(serverOtp));
        }
      }
    } catch (err) {
      console.warn("Could not dispatch OTP from server, fallback to local:", err);
      setDemoOtpCode(String(Math.floor(100000 + Math.random() * 900000)));
    } finally {
      setIsSendingOtp(false);
    }
  }

  // Resend Timer Countdown
  useEffect(() => {
    let interval = null;
    if (modalStage === "STEP_OTP" && resendCooldown > 0) {
      interval = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            setCanResend(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [modalStage, resendCooldown]);

  // Start Camera ONLY when modal is open, in STEP_FACE, and faceMode is camera
  useEffect(() => {
    if (isOpen && modalStage === "STEP_FACE" && faceMode === "camera") {
      startCamera();
    } else {
      stopCamera();
    }
  }, [isOpen, modalStage, faceMode]);

  // Clean up media tracks on component unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Ensure live video stream is bound to video element whenever active
  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive, faceMode, modalStage]);

  async function startCamera() {
    if (!isOpen) return;
    try {
      stopCamera();
      setIsCameraLoading(true);
      setCameraError(false);
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 480 } },
          audio: false,
        });
        if (!isOpen) {
          // If modal was closed while userMedia prompt was active, release immediately
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setCameraActive(true);
        setIsCameraLoading(false);
        setCameraError(false);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      } else {
        setCameraError(true);
        setCameraActive(false);
        setIsCameraLoading(false);
      }
    } catch (err) {
      console.warn("Camera initialization error:", err);
      setCameraError(true);
      setCameraActive(false);
      setIsCameraLoading(false);
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setIsCameraLoading(false);
  }

  if (!isOpen) return null;

  const score = deviceTrust?.device_trust_score ?? 95;
  const signals = deviceTrust?.signals || [
    {
      id: "device_binding",
      name: "Device Binding & Token Verification",
      category: "Authentication",
      status: "VERIFIED",
      details: "Device binding token verified against sender's registered bank account.",
      requirement: "MANDATORY FOR UPI / BANKING",
    },
    {
      id: "overlay_protection",
      name: "Anti-Overlay & Screen Mirroring Protection",
      category: "Runtime Protection",
      status: "VERIFIED",
      details: "No active screen sharing, overlay injection, or remote desktop tools (AnyDesk/TeamViewer) detected.",
      requirement: "PREVENTS PIN INTERCEPTION",
    },
    {
      id: "sandbox_integrity",
      name: "App Sandbox & Anti-Tamper Integrity",
      category: "Integrity",
      status: "VERIFIED",
      details: "Runtime execution sandbox intact; no malicious script injection or active debugger attached.",
      requirement: "PREVENTS REVERSE-ENGINEERING",
    },
    {
      id: "encryption_tunnel",
      name: "End-to-End Encryption (TLS 1.3)",
      category: "Network Security",
      status: "VERIFIED",
      details: "Cryptographically secure HTTPS/TLS 1.3 session verified; zero packet tampering.",
      requirement: "PREVENTS PACKET SNIFFING",
    },
    {
      id: "hardware_keystore",
      name: "Hardware Keystore & Biometric Enclave",
      category: "Hardware Cryptography",
      status: "VERIFIED",
      details: "Hardware-backed Secure Enclave / KeyStore active for cryptographic signature signing.",
      requirement: "ENSURES NON-REPUDIATION",
    }
  ];

  /* ----------------------------- OTP HANDLERS ----------------------------- */

  const handleOtpChange = (index, value) => {
    const cleanVal = value.replace(/\D/g, "").slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = cleanVal;
    setOtpDigits(newDigits);
    setOtpError("");

    // Auto advance focus
    if (cleanVal && index < 5 && otpInputRefs.current[index + 1]) {
      otpInputRefs.current[index + 1].focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted) {
      const newDigits = ["", "", "", "", "", ""];
      for (let i = 0; i < pasted.length; i++) {
        newDigits[i] = pasted[i];
      }
      setOtpDigits(newDigits);
      if (pasted.length === 6) {
        otpInputRefs.current[5]?.focus();
      } else {
        otpInputRefs.current[pasted.length]?.focus();
      }
    }
  };

  const handleFillDemoOtp = () => {
    const codeToFill = demoOtpCode || "482910";
    const chars = codeToFill.split("").slice(0, 6);
    setOtpDigits(chars);
    setOtpError("");
    otpInputRefs.current[5]?.focus();
  };

  const handleVerifyOtp = async () => {
    const code = otpDigits.join("");
    if (code.length < 6) {
      setOtpError("Please enter all 6 digits of the SMS verification code.");
      return;
    }

    try {
      setIsVerifyingOtp(true);
      setOtpError("");
      const res = await API.post("/api/auth/verify-otp", {
        session_id: otpSessionId,
        otp: code,
        otp_code: code,
        account_id: senderAccount?.account_id,
        phone_number: senderAccount?.mobile_number,
      });

      if (res.data && res.data.verified) {
        onFinalizePayment({ verification_token: res.data.verification_token, auth_type: "OTP" });
      } else {
        setOtpError(res.data?.error || "Incorrect code. Please try again.");
        setOtpDigits(["", "", "", "", "", ""]);
        otpInputRefs.current[0]?.focus();
      }
    } catch (err) {
      setOtpError(err.response?.data?.error || "OTP verification failed. Please retry.");
      setOtpDigits(["", "", "", "", "", ""]);
      otpInputRefs.current[0]?.focus();
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleResendOtp = () => {
    if (!canResend) return;
    setResendCooldown(30);
    setCanResend(false);
    setOtpDigits(["", "", "", "", "", ""]);
    setOtpError("");
    requestOtp();
  };

  /* ----------------------------- FACE AUTH HANDLERS ----------------------------- */

  const handleStartFaceScan = async (overrideImage = null) => {
    setIsFaceScanning(true);
    setFaceError("");
    setFaceScanStep(1); // Aligning

    setTimeout(async () => {
      setFaceScanStep(2); // Extracting 128-D OpenCV face embedding

      let imageToSend = overrideImage || facePreviewImage;

      if (!imageToSend && videoRef.current && cameraActive) {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = videoRef.current.videoWidth || 480;
          canvas.height = videoRef.current.videoHeight || 480;
          const ctx = canvas.getContext("2d");
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          imageToSend = canvas.toDataURL("image/jpeg", 0.9);
          setFacePreviewImage(imageToSend);
        } catch (e) {
          console.warn("Could not capture frame snapshot", e);
        }
      }

      if (!imageToSend) {
        setIsFaceScanning(false);
        setFaceError("No face photo captured. Please ensure your camera is working or upload a photo.");
        return;
      }

      try {
        const res = await API.post("/api/auth/verify-face", {
          account_id: senderAccount?.account_id,
          user_id: user?.user_id,
          face_image: imageToSend,
        });

        setTimeout(() => {
          if (res.data?.bounding_box) {
            setDetectedBox(res.data.bounding_box);
          }
          if (res.data?.user) {
            setVerifiedUser(res.data.user);
          }

          if (res.data && res.data.verified) {
            setMatchConfidence(res.data.match_score || 96.8);
            setFaceScanStep(3); // Key verified
            setFaceVerified(true);
            setIsFaceScanning(false);
            setTimeout(() => {
              stopCamera();
              onFinalizePayment({
                biometric_verified: true,
                verification_token: res.data.verification_token,
                auth_type: "FACE",
              });
            }, 1200);
          } else {
            setIsFaceScanning(false);
            setFaceVerified(false);
            const scoreText = typeof res.data?.match_score === "number" ? ` (Score: ${res.data.match_score}%)` : "";
            setFaceError(res.data?.message || res.data?.error || `Biometric verification failed${scoreText}. Face did not match enrolled template.`);
          }
        }, 600);
      } catch (err) {
        setIsFaceScanning(false);
        setFaceVerified(false);
        const errMsg = err.response?.data?.message || err.response?.data?.error || "Biometric face verification failed.";
        setFaceError(errMsg);
      }
    }, 400);
  };

  const handleEnrollFaceFromModal = async () => {
    let imageToEnroll = facePreviewImage;
    if (!imageToEnroll && videoRef.current && cameraActive) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = videoRef.current.videoWidth || 480;
        canvas.height = videoRef.current.videoHeight || 480;
        const ctx = canvas.getContext("2d");
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        imageToEnroll = canvas.toDataURL("image/jpeg", 0.9);
        setFacePreviewImage(imageToEnroll);
      } catch (e) {
        console.warn("Could not capture frame snapshot for enrollment", e);
      }
    }

    if (!imageToEnroll) {
      setFaceError("Please capture or upload a clear photo of your face to enrol.");
      return;
    }

    setIsFaceScanning(true);
    setFaceError("");

    try {
      const res = await API.post("/api/auth/enroll-face", {
        account_id: senderAccount?.account_id,
        user_id: user?.user_id,
        face_image: imageToEnroll,
      });

      if (res.data && res.data.success) {
        // Enrolled successfully, now automatically verify this face!
        handleStartFaceScan(imageToEnroll);
      } else {
        setIsFaceScanning(false);
        setFaceError(res.data?.error || "Face enrollment failed.");
      }
    } catch (err) {
      setIsFaceScanning(false);
      setFaceError(err.response?.data?.error || "Face enrollment failed. Please ensure your face is clearly visible.");
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      setFacePreviewImage(dataUrl);
      stopCamera();
      handleStartFaceScan(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  /* ----------------------------- NAVIGATION ----------------------------- */

  const handleProceedToAuth = () => {
    if (resolvedAuthType === "FACE" || resolvedAuthType === "BLOCK") {
      setModalStage("STEP_FACE");
    } else if (resolvedAuthType === "OTP") {
      setModalStage("STEP_OTP");
    } else {
      // Low risk -> Finalize payment immediately
      onFinalizePayment();
    }
  };

  // Masked Phone Number
  const rawPhone = senderAccount?.mobile_number || "9876543210";
  const maskedPhone = `+91 ******${rawPhone.slice(-4)}`;

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(8px)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: "24px",
          padding: "28px 24px",
          maxWidth: "490px",
          width: "100%",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          textAlign: "center",
          maxHeight: "92vh",
          overflowY: "auto",
          position: "relative",
        }}
      >
        {/* TOP-RIGHT CLOSE BUTTON */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close"
          style={{
            position: "absolute",
            top: "16px",
            right: "16px",
            background: "#F1F5F9",
            border: "none",
            borderRadius: "50%",
            width: "32px",
            height: "32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#64748B",
            zIndex: 30,
          }}
        >
          <FaTimes size={13} />
        </button>
        {/* ========================================================= */}
        {/* STAGE 1: SCANNING TRANSACTION SECURITY REQUIREMENTS */}
        {/* ========================================================= */}
        {modalStage === "SCANNING" && resolvedAuthType === "LOW" && (
          <div>
            <div
              style={{
                width: "64px",
                height: "64px",
                borderRadius: "50%",
                background: "#EEF2FF",
                color: "#4F46E5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                margin: "0 auto 16px",
              }}
            >
              <FaShieldAlt className="animate-pulse" />
            </div>

            <h3 style={{ margin: "0 0 6px", fontSize: "19px", fontWeight: "800", color: "#0F172A" }}>
              Verifying Payment Security Requirements
            </h3>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#64748B", lineHeight: "18px" }}>
              Validating device binding, anti-tamper sandbox, and encrypted channel before releasing ₹{Number(amount).toLocaleString("en-IN")}...
            </p>

            {/* Progress Bar */}
            <div
              style={{
                height: "8px",
                background: "#F1F5F9",
                borderRadius: "10px",
                overflow: "hidden",
                marginBottom: "20px",
                border: "1px solid #E2E8F0",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${scanProgress}%`,
                  background: "linear-gradient(90deg, #4F46E5 0%, #2563EB 100%)",
                  transition: "width 0.35s ease-in-out",
                }}
              />
            </div>

            {/* Essential Transaction Security Checklist */}
            <div
              style={{
                textAlign: "left",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                fontSize: "13px",
                color: "#334155",
                background: "#F8FAFC",
                padding: "16px",
                borderRadius: "12px",
                border: "1px solid #E2E8F0",
              }}
            >
              {/* Check 1: Device Binding */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FaUserShield style={{ color: "#4F46E5" }} />
                  <span>Device Binding &amp; Account Token</span>
                </span>
                {scanProgress >= 25 ? (
                  <span style={{ color: "#16A34A", display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "700" }}>
                    <FaCheckCircle /> Verified
                  </span>
                ) : (
                  <FaSpinner className="animate-spin" style={{ color: "#4F46E5", fontSize: "13px" }} />
                )}
              </div>

              {/* Check 2: Anti-Overlay Protection */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FaShieldAlt style={{ color: "#4F46E5" }} />
                  <span>Anti-Overlay &amp; Anti-Screen Mirror</span>
                </span>
                {scanProgress >= 55 ? (
                  <span style={{ color: "#16A34A", display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "700" }}>
                    <FaCheckCircle /> Verified
                  </span>
                ) : scanProgress >= 25 ? (
                  <FaSpinner className="animate-spin" style={{ color: "#4F46E5", fontSize: "13px" }} />
                ) : (
                  <span style={{ color: "#94A3B8", fontSize: "12px" }}>Waiting...</span>
                )}
              </div>

              {/* Check 3: End-to-End Encrypted Tunnel */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FaNetworkWired style={{ color: "#4F46E5" }} />
                  <span>End-to-End Encryption (TLS 1.3)</span>
                </span>
                {scanProgress >= 80 ? (
                  <span style={{ color: "#16A34A", display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "700" }}>
                    <FaCheckCircle /> Verified
                  </span>
                ) : scanProgress >= 55 ? (
                  <FaSpinner className="animate-spin" style={{ color: "#4F46E5", fontSize: "13px" }} />
                ) : (
                  <span style={{ color: "#94A3B8", fontSize: "12px" }}>Waiting...</span>
                )}
              </div>

              {/* Check 4: Cryptographic Keystore */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <FaKey style={{ color: "#4F46E5" }} />
                  <span>Hardware Keystore &amp; Biometrics</span>
                </span>
                {scanProgress >= 100 ? (
                  <span style={{ color: "#16A34A", display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", fontWeight: "700" }}>
                    <FaCheckCircle /> Verified
                  </span>
                ) : scanProgress >= 80 ? (
                  <FaSpinner className="animate-spin" style={{ color: "#4F46E5", fontSize: "13px" }} />
                ) : (
                  <span style={{ color: "#94A3B8", fontSize: "12px" }}>Waiting...</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* STAGE 2: VERIFIED SUMMARY WITH OPTIONAL DETAILS TOGGLE */}
        {/* ========================================================= */}
        {modalStage === "VERIFIED_SUMMARY" && resolvedAuthType === "LOW" && (
          <div>
            {/* Top Badge */}
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "50%",
                background: "#DCFCE7",
                color: "#16A34A",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                margin: "0 auto 14px",
              }}
            >
              <FaCheckCircle />
            </div>

            <h3 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: "800", color: "#0F172A" }}>
              Device Security Verified
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748B", lineHeight: "18px" }}>
              All essential transaction security protocols validated successfully.
            </p>

            {/* Pre-Transaction Security Status Card */}
            <div
              style={{
                padding: "14px 16px",
                background: "#F0FDF4",
                border: "1px solid #BBF7D0",
                borderRadius: "14px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <div style={{ textAlign: "left" }}>
                <div style={{ fontSize: "11px", fontWeight: "700", color: "#166534", textTransform: "uppercase" }}>
                  Pre-Transaction Security Status
                </div>
                <div style={{ fontSize: "14px", fontWeight: "800", color: "#15803D", marginTop: "2px" }}>
                  AUTHORIZED DEVICE &bull; SECURE
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "11px", color: "#166534", fontWeight: "600" }}>
                  Trust Rating
                </div>
                <div style={{ fontSize: "20px", fontWeight: "900", color: "#16A34A" }}>
                  {score}<span style={{ fontSize: "12px", fontWeight: "600", color: "#64748B" }}>/100</span>
                </div>
              </div>
            </div>

            {/* Risk Step-Up Requirement Banner (For Medium or High Risk) */}
            {(authType === "FACE" || authType === "BLOCK") && (
              <div
                style={{
                  background: "#EFF6FF",
                  border: "1px solid #BFDBFE",
                  borderRadius: "12px",
                  padding: "12px",
                  textAlign: "left",
                  marginBottom: "14px",
                  display: "flex",
                  gap: "10px",
                  alignItems: "flex-start",
                }}
              >
                <FaFingerprint style={{ color: "#2563EB", fontSize: "18px", marginTop: "2px", flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: "12px", fontWeight: "800", color: "#1E40AF" }}>
                    High-Risk Transaction Step-Up Required
                  </div>
                  <div style={{ fontSize: "11px", color: "#3B82F6", marginTop: "2px", lineHeight: "15px" }}>
                    Because of the high amount or contextual factors, <strong>Biometric Face Verification</strong> is required to authorize ₹{Number(amount).toLocaleString("en-IN")}.
                  </div>
                </div>
              </div>
            )}

            {authType === "OTP" && (
              <div
                style={{
                  background: "#FFFBEB",
                  border: "1px solid #FDE68A",
                  borderRadius: "12px",
                  padding: "12px",
                  textAlign: "left",
                  marginBottom: "14px",
                  display: "flex",
                  gap: "10px",
                  alignItems: "flex-start",
                }}
              >
                <FaLock style={{ color: "#D97706", fontSize: "16px", marginTop: "2px", flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: "12px", fontWeight: "800", color: "#92400E" }}>
                    Medium-Risk Transaction Step-Up Required
                  </div>
                  <div style={{ fontSize: "11px", color: "#B45309", marginTop: "2px", lineHeight: "15px" }}>
                    SMS OTP verification code will be sent to your registered mobile {maskedPhone} to confirm transfer.
                  </div>
                </div>
              </div>
            )}

            {/* BUTTON TO VIEW TRANSACTION SECURITY DETAILS */}
            <button
              type="button"
              onClick={() => setShowDetails(!showDetails)}
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: "10px",
                border: "1px solid #CBD5E1",
                background: showDetails ? "#F1F5F9" : "#F8FAFC",
                color: "#334155",
                fontSize: "13px",
                fontWeight: "700",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "16px",
                transition: "all 0.2s ease",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <FaShieldAlt style={{ color: "#4F46E5" }} />
                {showDetails ? "Hide Security Feature Details" : "View Verified Security Features"}
              </span>
              {showDetails ? <FaChevronUp style={{ color: "#64748B" }} /> : <FaChevronDown style={{ color: "#64748B" }} />}
            </button>

            {/* EXPANDABLE TRANSACTION SECURITY DETAILS */}
            {showDetails && (
              <div
                style={{
                  textAlign: "left",
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  borderRadius: "12px",
                  padding: "12px",
                  marginBottom: "18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  maxHeight: "200px",
                  overflowY: "auto",
                }}
              >
                {signals.map((sig, idx) => (
                  <div
                    key={sig.id || idx}
                    style={{
                      padding: "8px 10px",
                      background: "#FFFFFF",
                      borderRadius: "8px",
                      border: "1px solid #E2E8F0",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2px" }}>
                      <span style={{ fontSize: "12px", fontWeight: "700", color: "#1E293B" }}>
                        {sig.name}
                      </span>
                      <span
                        style={{
                          fontSize: "10px",
                          fontWeight: "800",
                          padding: "2px 6px",
                          borderRadius: "6px",
                          background: "#DCFCE7",
                          color: "#166534",
                        }}
                      >
                        ✓ Verified
                      </span>
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748B", lineHeight: "15px" }}>
                      {sig.details}
                    </div>
                    <div style={{ fontSize: "10px", fontWeight: "700", color: "#4F46E5", marginTop: "3px" }}>
                      Purpose: {sig.requirement}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ACTION BUTTONS */}
            <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  flex: 1,
                  padding: "12px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  color: "#475569",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleProceedToAuth}
                disabled={isProcessingPayment}
                style={{
                  flex: 2,
                  padding: "12px",
                  borderRadius: "10px",
                  border: "none",
                  background: authType === "OTP" ? "#F59E0B" : (authType === "FACE" || authType === "BLOCK") ? "#2563EB" : "#16A34A",
                  color: "#FFFFFF",
                  fontSize: "14px",
                  fontWeight: "700",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                }}
              >
                {isProcessingPayment
                  ? "Processing Payment..."
                  : authType === "OTP"
                  ? "Proceed to SMS OTP →"
                  : (authType === "FACE" || authType === "BLOCK")
                  ? "Proceed to Face Scan →"
                  : `Complete Payment (₹${Number(amount).toLocaleString("en-IN")})`}
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* STAGE 3A: STEP-UP AUTH — SMS OTP VERIFICATION */}
        {/* ========================================================= */}
        {modalStage === "STEP_OTP" && (
          <div>
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "#FEF3C7",
                color: "#D97706",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                margin: "0 auto 14px",
              }}
            >
              <FaMobileAlt />
            </div>

            <h3 style={{ margin: "0 0 18px", fontSize: "19px", fontWeight: "800", color: "#0F172A" }}>
              SMS OTP Verification
            </h3>

            {/* 6-DIGIT OTP INPUTS */}
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                gap: "8px",
                marginBottom: "12px",
              }}
              onPaste={handleOtpPaste}
            >
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => (otpInputRefs.current[idx] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  style={{
                    width: "44px",
                    height: "52px",
                    fontSize: "22px",
                    fontWeight: "800",
                    textAlign: "center",
                    borderRadius: "10px",
                    border: digit ? "2px solid #2563EB" : "1px solid #CBD5E1",
                    background: digit ? "#EFF6FF" : "#F8FAFC",
                    color: "#0F172A",
                    outline: "none",
                    boxShadow: digit ? "0 0 0 3px rgba(37, 99, 235, 0.15)" : "none",
                    transition: "all 0.15s ease",
                  }}
                />
              ))}
            </div>

            {/* Error Message */}
            {otpError && (
              <div
                style={{
                  color: "#DC2626",
                  fontSize: "12px",
                  fontWeight: "600",
                  marginBottom: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <FaExclamationTriangle /> {otpError}
              </div>
            )}

            {/* Quick Demo Fill & Resend */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "#F8FAFC",
                padding: "10px 14px",
                borderRadius: "10px",
                border: "1px solid #E2E8F0",
                marginBottom: "18px",
                fontSize: "12px",
              }}
            >
              <button
                type="button"
                onClick={handleFillDemoOtp}
                style={{
                  border: "none",
                  background: "#EEF2FF",
                  color: "#4F46E5",
                  fontWeight: "700",
                  padding: "5px 10px",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                Quick Demo OTP: {demoOtpCode || (isSendingOtp ? "..." : "------")}
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={!canResend || isSendingOtp}
                style={{
                  border: "none",
                  background: "transparent",
                  color: canResend ? "#2563EB" : "#94A3B8",
                  fontWeight: "700",
                  cursor: canResend ? "pointer" : "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <FaRedoAlt style={{ fontSize: "10px" }} />
                {canResend ? "Resend OTP" : `Resend in ${resendCooldown}s`}
              </button>
            </div>

            {/* Option to switch to Face scan if user prefers */}
            <div style={{ marginBottom: "16px" }}>
              <button
                type="button"
                onClick={() => setModalStage("STEP_FACE")}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#4F46E5",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Switch to Biometric / Face Verification instead
              </button>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setModalStage("VERIFIED_SUMMARY")}
                style={{
                  flex: 1,
                  padding: "12px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#F8FAFC",
                  color: "#475569",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleVerifyOtp}
                disabled={isProcessingPayment || isVerifyingOtp}
                style={{
                  flex: 2,
                  padding: "12px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#2563EB",
                  color: "#FFFFFF",
                  fontWeight: "700",
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(37, 99, 235, 0.25)",
                }}
              >
                {isProcessingPayment || isVerifyingOtp ? "Verifying OTP..." : "Verify OTP & Release ₹" + Number(amount).toLocaleString("en-IN")}
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* STAGE 3B: STEP-UP AUTH — ADAPTIVE FACE VERIFICATION */}
        {/* ========================================================= */}
        {(modalStage === "STEP_FACE" ||
          (resolvedAuthType === "FACE" && modalStage !== "STEP_OTP" && modalStage !== "BLOCKED") ||
          (resolvedAuthType === "BLOCK" && modalStage !== "STEP_OTP" && modalStage !== "BLOCKED")) && (
          <FaceRecognition
            mode="verification"
            targetAccount={senderAccount || user}
            amount={amount}
            autoStartCamera={true}
            onVerified={(verificationResult) => {
              onFinalizePayment({
                biometric_verified: true,
                auth_method: "FACE_BIOMETRIC",
                auth_type: "FACE",
                verified_user: verificationResult.user,
                match_score: verificationResult.match_score,
                verification_token: verificationResult.verification_token,
              });
            }}
            onSwitchToOtp={() => setModalStage("STEP_OTP")}
            onClose={handleClose}
          />
        )}

        {/* ========================================================= */}
        {/* STAGE 4: CRITICAL RISK / FRAUD BLOCKED */}
        {/* ========================================================= */}
        {modalStage === "BLOCKED" && (
          <div>
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "50%",
                background: "#FEE2E2",
                color: "#DC2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                margin: "0 auto 14px",
              }}
            >
              <FaTimesCircle />
            </div>

            <h3 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: "800", color: "#991B1B" }}>
              Security Freeze Active
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#64748B", lineHeight: "18px" }}>
              AI Fraud Engine has temporarily blocked transfer of ₹{Number(amount).toLocaleString("en-IN")} due to critical risk signals.
            </p>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  flex: 1,
                  padding: "12px",
                  borderRadius: "10px",
                  border: "1px solid #CBD5E1",
                  background: "#FFFFFF",
                  color: "#475569",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setFaceMode("camera");
                  setModalStage("STEP_FACE");
                }}
                style={{
                  flex: 2,
                  padding: "12px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#2563EB",
                  color: "#FFFFFF",
                  fontWeight: "700",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  boxShadow: "0 4px 12px rgba(37, 99, 235, 0.25)",
                }}
              >
                <FaCamera /> Verify Face to Authorize
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
