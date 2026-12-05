import { useContext, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import { db } from "../../firebase";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  onSnapshot,
} from "firebase/firestore";
import { formatTs } from "../../utils/auditMeta";
import { PieChart, PieSlice, PieCenter } from "../../components/ui/charts";
import { uploadDocument } from "../../utils/fileUpload";
import "./DashboardOverview.css";

export default function DashboardOverview() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [hoveredFilter, setHoveredFilter] = useState(null);
  const [drilledStatus, setDrilledStatus] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [showAlert, setShowAlert] = useState(true);
  const [profileCompletion, setProfileCompletion] = useState(0); // Default base percentage
  const [verificationStatus, setVerificationStatus] = useState({
    contact: false,
    bank: false,
    aadhaar: false,
  });

  const [applications, setApplications] = useState([]);
  const [auditEvents, setAuditEvents] = useState([]);
  const [activityFilter, setActivityFilter] = useState("All");

  // Avatar State
  const [avatarUrl, setAvatarUrl] = useState(user?.photoURL || null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  useEffect(() => {
    const fetchProfileData = async () => {
      if (user?.uid) {
        try {
          const docRef = doc(db, "users", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const userData = docSnap.data();

            let completedFields = 0;
            let totalFields = 0;

            const fieldsToCheck = [
              {
                section: "personalDetails",
                fields: [
                  "firstName",
                  "lastName",
                  "officialEmail",
                  "admissionCategory",
                  "caste",
                  "nationality",
                  "domicile",
                  "mobileNumber",
                  "birthPlace",
                  "birthCountry",
                  "birthState",
                  "birthDistrict",
                  "nativePlace",
                  "nativeCountry",
                  "nativeState",
                  "nativeDistrict",
                  "primaryEmail",
                  "bloodGroup",
                  "parentName",
                  "parentRelation",
                  "careerChoice",
                ],
              },
              { section: "contactDetails", fields: ["phoneNumber", "address"] },
              {
                section: "identityDetails",
                fields: ["aadhaarNumber", "panNumber"],
              },
            ];

            fieldsToCheck.forEach((group) => {
              group.fields.forEach((field) => {
                totalFields++;
                if (userData?.[group.section]?.[field]) {
                  completedFields++;
                }
              });
            });

            // Citizen Master Profile wizard contributes to completion
            const cp = userData?.citizenProfile;
            if (cp?.submitted) {
              completedFields += 15;
              totalFields += 15;
            } else if (cp?.basic?.fullName) {
              completedFields += 5;
              totalFields += 15;
            }

            const calculatedPercentage =
              totalFields > 0
                ? Math.round((completedFields / totalFields) * 100)
                : 0;
            setProfileCompletion(calculatedPercentage);

            // Check verifications
            const contactVerified = !!(
              userData?.personalDetails?.mobileNumber &&
              userData?.personalDetails?.primaryEmail
            );
            const bankAdded = !!userData?.documents?.passbook;
            const aadhaarVerified = !!userData?.identityDetails?.aadhaarNumber;

            setVerificationStatus({
              contact: contactVerified,
              bank: bankAdded,
              aadhaar: aadhaarVerified,
            });

            // Set Avatar from Firestore if available
            if (userData?.documents?.photo?.url) {
              setAvatarUrl(userData.documents.photo.url);
            } else if (user?.photoURL) {
              setAvatarUrl(user.photoURL);
            }
          } else {
            setProfileCompletion(0);
            setVerificationStatus({
              contact: false,
              bank: false,
              aadhaar: false,
            });
          }
        } catch (error) {
          console.error(
            "Error fetching profile for completion tracking:",
            error,
          );
        }
      }
    };

    const fetchApplications = async () => {
      if (user?.uid) {
        try {
          const appsRef = collection(db, "users", user.uid, "applications");
          const querySnapshot = await getDocs(appsRef);
          const appsData = [];
          querySnapshot.forEach((docSnap) => {
            appsData.push({ id: docSnap.id, ...docSnap.data() });
          });

          // Sort by timestamp if available
          appsData.sort((a, b) => {
            const timeA = a.timestamp?.toMillis?.() || 0;
            const timeB = b.timestamp?.toMillis?.() || 0;
            return timeB - timeA;
          });

          setApplications(appsData);
        } catch (error) {
          console.error("Error fetching applications:", error);
        }
      }
    };

    // Real-time listener for account audit events (consents, uploads, etc.)
    let unsubAudit;
    if (user?.uid) {
      unsubAudit = onSnapshot(
        collection(db, "users", user.uid, "dataAccessHistory"),
        (snap) => {
          const data = [];
          snap.forEach((docSnap) =>
            data.push({ id: docSnap.id, ...docSnap.data() }),
          );
          setAuditEvents(data);
        },
        (err) => console.error("Error loading audit events:", err),
      );
    }

    fetchProfileData();
    fetchApplications();
    return () => unsubAudit && unsubAudit();
  }, [user]);

  const totalCount = applications.length;

  // ---------- Recent Activities (schemes + account events) ----------
  const APPLICATION_ACTIVITY_META = {
    Approved: {
      label: "Scheme Approved",
      badge: "ra-badge-green",
      icon: "fa-circle-check",
    },
    Pending: {
      label: "Scheme Pending",
      badge: "ra-badge-amber",
      icon: "fa-hourglass-half",
    },
    Rejected: {
      label: "Scheme Rejected",
      badge: "ra-badge-red",
      icon: "fa-circle-xmark",
    },
    Applied: {
      label: "Scheme Applied",
      badge: "ra-badge-blue",
      icon: "fa-file-signature",
    },
  };

  const schemeActivities = applications.map((app) => ({
    id: `app-${app.id}`,
    kind: "scheme",
    type:
      app.status === "Approved"
        ? "Approved"
        : app.status === "Rejected"
          ? "Rejected"
          : "Applied",
    schemeName: app.schemeName || app.name || "Unknown Scheme",
    status: app.status,
    desc: app.desc || "Application submitted",
    progress:
      app.totalSteps && app.currentStep !== undefined
        ? Math.round((app.currentStep / app.totalSteps) * 100)
        : app.status === "Approved"
          ? 100
          : 50,
    appId: app.id,
    ts: app.timestamp || app.updatedAt || null,
  }));

  const accountActivities = auditEvents.map((e) => ({
    id: `evt-${e.id}`,
    kind: "account",
    type: e.type,
    meta: e,
    ts: e.createdAt || null,
  }));

  const activityCounts = [...schemeActivities, ...accountActivities].reduce(
    (acc, a) => {
      const k = a.kind === "scheme" ? `scheme-${a.status}` : a.type;
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    },
    {},
  );

  const ACTIVITY_FILTERS = [
    { key: "All", label: "All", icon: "fa-list-ul" },
    { key: "scheme-Applied", label: "Applied", icon: "fa-file-signature" },
    { key: "scheme-Approved", label: "Approved", icon: "fa-circle-check" },
    { key: "scheme-Pending", label: "Pending", icon: "fa-hourglass-half" },
    { key: "scheme-Rejected", label: "Rejected", icon: "fa-circle-xmark" },
    { key: "account", label: "Account", icon: "fa-user-shield" },
  ];

  const recentActivities = [...schemeActivities, ...accountActivities]
    .filter((a) => {
      if (activityFilter === "All") return true;
      if (activityFilter === "account") return a.kind === "account";
      return a.kind === "scheme" && `scheme-${a.status}` === activityFilter;
    })
    .sort((a, b) => {
      const ta = a.ts?.toMillis?.() || 0;
      const tb = b.ts?.toMillis?.() || 0;
      return tb - ta;
    })
    .slice(0, 8);

  const accountMetaFor = (type) => {
    const map = {
      "consent-granted": {
        label: "Consent Granted",
        badge: "ra-badge-green",
        icon: "fa-user-shield",
      },
      "consent-revoked": {
        label: "Consent Revoked",
        badge: "ra-badge-red",
        icon: "fa-user-slash",
      },
      "profile-submitted": {
        label: "Profile Submitted",
        badge: "ra-badge-blue",
        icon: "fa-id-card",
      },
      "otp-verified": {
        label: "OTP Verified",
        badge: "ra-badge-teal",
        icon: "fa-shield-halved",
      },
      "document-uploaded": {
        label: "Document Uploaded",
        badge: "ra-badge-violet",
        icon: "fa-file-arrow-up",
      },
      "draft-saved": {
        label: "Draft Saved",
        badge: "ra-badge-amber",
        icon: "fa-floppy-disk",
      },
    };
    return (
      map[type] || {
        label: "Activity",
        badge: "ra-badge-gray",
        icon: "fa-clock-rotate-left",
      }
    );
  };
  const approvedCount = applications.filter(
    (a) => a.status === "Approved",
  ).length;
  const pendingCount = applications.filter(
    (a) => a.status === "Pending",
  ).length;
  const rejectedCount = applications.filter(
    (a) => a.status === "Rejected",
  ).length;

  const effectiveFilter = hoveredFilter || selectedFilter;

  const filteredApps =
    effectiveFilter === "All"
      ? applications
      : applications.filter((app) => app.status === effectiveFilter);

  const itemsPerPage = 5;
  const totalPages = Math.ceil(filteredApps.length / itemsPerPage);
  const paginatedApps = filteredApps.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !user?.uid) return;

    setIsUploadingAvatar(true);
    try {
      const uploaded = await uploadDocument(file);
      const newUrl = uploaded.url;

      // Save to Firestore under documents.photo
      await setDoc(
        doc(db, "users", user.uid),
        {
          documents: { photo: { url: newUrl } },
        },
        { merge: true },
      );

      setAvatarUrl(newUrl);
    } catch (error) {
      console.error("Error uploading avatar:", error);
      alert("Failed to upload profile photo.");
    } finally {
      setIsUploadingAvatar(false);
      // Reset input
      event.target.value = "";
    }
  };

  return (
    <div className="dashboard-overview">
      {showAlert && (
        <div className="active-alerts-banner">
          <i className="fa-solid fa-bell"></i>
          <strong>Active Alerts</strong>
          <span className="alerts-divider"></span>
          <span className="alert-text">
            Deadline for PM-KISAN document correction: 25 Oct 2023. Schedule
            Mudra re-apply counseling.
          </span>
          <button
            className="close-alert-btn"
            onClick={() => setShowAlert(false)}
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      )}

      <div className="dashboard-grid">
        {/* Left Column */}
        <div className="left-column">
          <div className="profile-card">
            <div className="profile-header">
              <label className="profile-avatar" htmlFor="avatar-upload">
                {isUploadingAvatar ? (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <i
                      className="fa-solid fa-spinner fa-spin"
                      style={{ fontSize: "2rem" }}
                    ></i>
                  </div>
                ) : avatarUrl ? (
                  <img src={avatarUrl} alt="Profile" />
                ) : (
                  <i className="fa-solid fa-user"></i>
                )}
                {!isUploadingAvatar && (
                  <div className="avatar-overlay">
                    <i className="fa-solid fa-camera"></i>
                    <span>Update Photo</span>
                  </div>
                )}
                <input
                  type="file"
                  id="avatar-upload"
                  className="avatar-upload-input"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  disabled={isUploadingAvatar}
                />
              </label>
              <div className="profile-info">
                <h2>
                  {user?.name || "John Doe"}{" "}
                  <span className="farmer-id">
                    (User ID:{" "}
                    {user?.uid
                      ? user.uid.substring(0, 8).toUpperCase()
                      : "7890"}
                    )
                  </span>
                </h2>

                <div className="progress-section">
                  <div className="progress-header">
                    <span>Profile Status ({profileCompletion}%)</span>
                  </div>
                  <div className="progress-bar-container">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${profileCompletion}%` }}
                    ></div>
                  </div>
                </div>

                <div className="verification-badges">
                  <div className="ver-badge">
                    <i
                      className={`fa-${verificationStatus.contact ? "solid fa-square-check checked" : "regular fa-square unchecked"}`}
                    ></i>{" "}
                    Contact Info Verified
                  </div>
                  <div className="ver-badge">
                    <i
                      className={`fa-${verificationStatus.bank ? "solid fa-square-check checked" : "regular fa-square unchecked"}`}
                    ></i>{" "}
                    Bank Details Added
                  </div>
                  <div className="ver-badge">
                    <i
                      className={`fa-${verificationStatus.aadhaar ? "solid fa-square-check checked" : "regular fa-square unchecked"}`}
                    ></i>{" "}
                    Aadhaar e-KYC
                  </div>
                </div>

                <div
                  className="profile-completion-action"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "15px",
                    marginTop: "24px",
                    paddingTop: "16px",
                    borderTop: "1px solid #e2e8f0",
                  }}
                >
                  <button
                    className="btn-primary"
                    onClick={() => navigate("/dashboard/citizen-profile")}
                    style={{
                      padding: "12px 24px",
                      fontSize: "1rem",
                      letterSpacing: "0.5px",
                    }}
                  >
                    Complete Profile
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Activities timeline (scheme applications + account events) */}
          <div className="scheme-status-card recent-activities-card">
            <div className="ra-head">
              <div>
                <h3>Recent Activities</h3>
                <p className="ra-sub">
                  Scheme applications & account events, newest first.
                </p>
              </div>
              <span className="ra-live-badge" title="Updates in real time">
                <span className="ra-live-dot"></span> Live
              </span>
            </div>

            <div
              className="ra-filters"
              role="group"
              aria-label="Filter activities"
            >
              {ACTIVITY_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`ra-chip ${activityFilter === f.key ? "active" : ""}`}
                  onClick={() => setActivityFilter(f.key)}
                >
                  <i className={`fa-solid ${f.icon}`}></i> {f.label}
                  <span className="ra-chip-count">
                    {f.key === "All"
                      ? schemeActivities.length + accountActivities.length
                      : f.key === "account"
                        ? accountActivities.length
                        : activityCounts[f.key] || 0}
                  </span>
                </button>
              ))}
            </div>

            {recentActivities.length === 0 ? (
              <div className="ra-empty">
                <i className="fa-solid fa-folder-open"></i>
                <h4>No activities yet</h4>
                <p>
                  Apply for a scheme or update your profile and it will show up
                  here instantly.
                </p>
                <button
                  className="btn-primary"
                  onClick={() => navigate("/schemes")}
                >
                  Browse Schemes
                </button>
              </div>
            ) : (
              <div className="ra-timeline">
                {recentActivities.map((a) => {
                  const meta =
                    a.kind === "scheme"
                      ? APPLICATION_ACTIVITY_META[a.type] || {
                          label: "Scheme Activity",
                          badge: "ra-badge-gray",
                          icon: "fa-clock-rotate-left",
                        }
                      : accountMetaFor(a.type);

                  return (
                    <div className="ra-entry" key={a.id}>
                      <div className="ra-rail">
                        <span className={`ra-dot ${meta.badge}`}>
                          <i className={`fa-solid ${meta.icon}`}></i>
                        </span>
                      </div>
                      <div className="ra-card">
                        <div className="ra-card-head">
                          <div className="ra-card-title">
                            <span className={`ra-badge ${meta.badge}`}>
                              {meta.label}
                            </span>
                            <strong>
                              {a.kind === "scheme"
                                ? a.schemeName
                                : a.meta?.department || "System"}
                            </strong>
                          </div>
                          <span className="ra-time">
                            <i className="fa-regular fa-clock"></i>{" "}
                            {formatTs(a.ts)}
                          </span>
                        </div>

                        {a.kind === "scheme" ? (
                          <>
                            <div className="ra-card-body">
                              <div className="ra-field">
                                <span className="ra-key">Status</span>
                                <span className={`ra-badge ${meta.badge}`}>
                                  {a.status}
                                </span>
                              </div>
                              <div className="ra-field">
                                <span className="ra-key">Details</span>
                                <span className="ra-val">{a.desc}</span>
                              </div>
                              {a.status !== "Approved" &&
                                a.status !== "Rejected" && (
                                  <div className="ra-progress-row">
                                    <span className="ra-key">Progress</span>
                                    <div className="ra-progress-track">
                                      <div
                                        className="ra-progress-fill"
                                        style={{ width: `${a.progress}%` }}
                                      ></div>
                                    </div>
                                    <span className="ra-progress-label">
                                      {a.progress}%
                                    </span>
                                  </div>
                                )}
                            </div>
                            <div className="ra-actions">
                              {a.status === "Rejected" && (
                                <button
                                  className="btn-sm btn-primary-sm"
                                  onClick={() =>
                                    navigate("/dashboard/applications", {
                                      state: { expandAppId: a.appId },
                                    })
                                  }
                                >
                                  Re-apply
                                </button>
                              )}
                              <button
                                className="btn-sm btn-outline"
                                onClick={() =>
                                  navigate("/dashboard/applications", {
                                    state: { expandAppId: a.appId },
                                  })
                                }
                              >
                                Track
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="ra-card-body">
                            {a.meta?.purpose && (
                              <div className="ra-field">
                                <span className="ra-key">Purpose</span>
                                <span className="ra-val">{a.meta.purpose}</span>
                              </div>
                            )}
                            {a.meta?.requested && (
                              <div className="ra-field">
                                <span className="ra-key">Data</span>
                                <span className="ra-val">
                                  {a.meta.requested}
                                </span>
                              </div>
                            )}
                            {a.meta?.status && (
                              <div className="ra-field">
                                <span className="ra-key">Status</span>
                                <span className={`ra-badge ${meta.badge}`}>
                                  {a.meta.status}
                                </span>
                              </div>
                            )}
                            <button
                              className="ra-expand-btn"
                              onClick={() => navigate("/dashboard/audit-log")}
                            >
                              View full log{" "}
                              <i className="fa-solid fa-arrow-right"></i>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="right-column">
          <div className="sidebar-card">
            <h3>My Performance Snapshot</h3>
            <div
              className="donut-chart-container"
              style={{
                display: "flex",
                justifyContent: "center",
                margin: "20px 0",
                position: "relative",
              }}
            >
              <svg width="0" height="0">
                <defs>
                  <pattern
                    id="lines"
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="8" height="8" fill="#fee2e2" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="#ef4444"
                      strokeWidth="2"
                    />
                  </pattern>
                  <pattern
                    id="vertical-lines"
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="6" height="6" fill="#fef3c7" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="6"
                      stroke="#f59e0b"
                      strokeWidth="1"
                    />
                  </pattern>
                  <pattern
                    id="horizontal-lines"
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="6" height="6" fill="#d1fae5" />
                    <line
                      x1="0"
                      y1="3"
                      x2="6"
                      y2="3"
                      stroke="#10b981"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
              </svg>
              {drilledStatus && (
                <button
                  onClick={() => {
                    setDrilledStatus(null);
                    setSelectedFilter("All");
                    setCurrentPage(1);
                  }}
                  style={{
                    position: "absolute",
                    top: "0",
                    left: "10px",
                    background: "var(--card-bg)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "6px",
                    padding: "4px 8px",
                    fontSize: "0.8rem",
                    color: "var(--text-main)",
                    cursor: "pointer",
                    zIndex: 10,
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                >
                  <i className="fa-solid fa-arrow-left"></i> Back
                </button>
              )}
              <PieChart
                data={(() => {
                  if (drilledStatus) {
                    return applications
                      .filter((app) => app.status === drilledStatus)
                      .map((app) => ({
                        id: app.id,
                        label: app.schemeName || app.name || "Application",
                        value: 1,
                        status: app.status,
                        color:
                          app.status === "Approved"
                            ? "#10b981"
                            : app.status === "Rejected"
                              ? "#ef4444"
                              : "#f59e0b",
                        fill:
                          app.status === "Approved"
                            ? "url(#horizontal-lines)"
                            : app.status === "Rejected"
                              ? "url(#lines)"
                              : "url(#vertical-lines)",
                      }));
                  }
                  return [
                    {
                      label: "Approved",
                      value: approvedCount,
                      color: "#10b981",
                      fill: "url(#horizontal-lines)",
                    },
                    {
                      label: "Pending",
                      value: pendingCount,
                      color: "#f59e0b",
                      fill: "url(#vertical-lines)",
                    },
                    {
                      label: "Rejected",
                      value: rejectedCount,
                      color: "#ef4444",
                      fill: "url(#lines)",
                    },
                  ].filter((d) => d.value > 0);
                })()}
                size={220}
                innerRadius={70}
                padAngle={0.03}
                cornerRadius={4}
              >
                {(() => {
                  const currentData = drilledStatus
                    ? applications.filter((app) => app.status === drilledStatus)
                    : [
                        { label: "Approved", value: approvedCount },
                        { label: "Pending", value: pendingCount },
                        { label: "Rejected", value: rejectedCount },
                      ].filter((d) => d.value > 0);

                  if (currentData.length > 0) {
                    return currentData.map((item, index) => (
                      <PieSlice
                        key={drilledStatus ? item.id : item.label}
                        index={index}
                        hoverEffect="none"
                        onMouseEnter={() => {
                          if (!drilledStatus) setHoveredFilter(item.label);
                        }}
                        onMouseLeave={() => {
                          if (!drilledStatus) setHoveredFilter(null);
                        }}
                        onClick={() => {
                          if (!drilledStatus) {
                            setDrilledStatus(item.label);
                            setSelectedFilter(item.label);
                            setCurrentPage(1);
                          } else {
                            navigate("/dashboard/applications", {
                              state: { expandAppId: item.id },
                            });
                          }
                        }}
                      />
                    ));
                  }
                  return (
                    <div
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        width: "140px",
                        height: "140px",
                        borderRadius: "50%",
                        border: "40px solid var(--border-color)",
                        boxSizing: "border-box",
                      }}
                    ></div>
                  );
                })()}
                <PieCenter>
                  {({ activeItem }) => {
                    if (activeItem) {
                      if (!drilledStatus) {
                        return (
                          <div style={{ textAlign: "center" }}>
                            <div
                              style={{
                                fontSize: "2.5rem",
                                fontWeight: "bold",
                                color: "var(--text-main)",
                                lineHeight: "1",
                              }}
                            >
                              {activeItem.value}
                            </div>
                            <div
                              style={{
                                fontSize: "1rem",
                                color: activeItem.color,
                                marginTop: "4px",
                              }}
                            >
                              {activeItem.label}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div style={{ textAlign: "center", padding: "0 10px" }}>
                          <div
                            style={{
                              fontSize: "0.95rem",
                              fontWeight: "bold",
                              color: "var(--text-main)",
                              lineHeight: "1.2",
                              display: "-webkit-box",
                              WebkitLineClamp: 3,
                              WebkitBoxOrient: "vertical",
                              overflow: "hidden",
                            }}
                          >
                            {activeItem.label}
                          </div>
                          <div
                            style={{
                              fontSize: "0.85rem",
                              color: activeItem.color,
                              marginTop: "4px",
                            }}
                          >
                            {activeItem.status}
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div style={{ textAlign: "center" }}>
                        <div
                          style={{
                            fontSize: "2.5rem",
                            fontWeight: "bold",
                            color: "var(--text-main)",
                            lineHeight: "1",
                          }}
                        >
                          {drilledStatus
                            ? applications.filter(
                                (app) => app.status === drilledStatus,
                              ).length
                            : totalCount}
                        </div>
                        <div
                          style={{
                            fontSize: "1rem",
                            color: "var(--text-muted)",
                            marginTop: "4px",
                          }}
                        >
                          {drilledStatus ? drilledStatus : "Total"}
                        </div>
                      </div>
                    );
                  }}
                </PieCenter>
              </PieChart>
            </div>

            <div
              style={{
                marginTop: "20px",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <button
                className="btn-primary"
                onClick={() => navigate("/dashboard/applications")}
                style={{ width: "100%", padding: "12px", fontSize: "1rem" }}
              >
                <i
                  className="fa-solid fa-file-lines"
                  style={{ marginRight: "8px" }}
                ></i>
                View All Applications
              </button>
            </div>
            <div className="filtered-schemes-list">
              <h4>
                {effectiveFilter === "All" ? "All" : effectiveFilter}{" "}
                Applications
              </h4>

              {paginatedApps.map((app) => (
                <div
                  key={app.id}
                  className="mini-scheme-item"
                  style={{ marginBottom: "8px" }}
                >
                  <div className="mini-scheme-header">
                    <strong>{app.schemeName || app.name}</strong>
                    <span
                      className={`status-badge status-${app.status.toLowerCase()}`}
                    >
                      {app.status}
                    </span>
                  </div>
                  <p>{app.desc}</p>
                </div>
              ))}

              {totalPages > 1 && (
                <div className="pagination-controls">
                  <span className="pagination-text">
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="pagination-buttons">
                    <button
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
                      disabled={currentPage === 1}
                      className="pagination-btn"
                    >
                      <i className="fa-solid fa-chevron-left"></i>
                    </button>
                    <button
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                      }
                      disabled={currentPage === totalPages}
                      className="pagination-btn"
                    >
                      <i className="fa-solid fa-chevron-right"></i>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="sidebar-card">
            <h3>Scheme Recommendations</h3>
            <div className="rec-card">
              <div className="rec-header">
                <div className="rec-icon">
                  <i className="fa-solid fa-file-contract"></i>
                </div>
                <div className="rec-info">
                  <h4>PM-SY Mandaan</h4>
                  <p>
                    Hom uploood application Verificaton
                    <br />
                    Ayushman applications application modinating application.
                  </p>
                </div>
              </div>
              <div className="rec-actions">
                <button
                  className="btn-sm btn-primary-sm"
                  onClick={() => navigate("/dashboard/apply/SCH-007")}
                >
                  Apply Now
                </button>
                <button
                  className="btn-sm btn-outline"
                  onClick={() => navigate("/schemes/SCH-007")}
                >
                  Learn More
                </button>
              </div>
            </div>
            <div className="rec-card">
              <div className="rec-header">
                <div
                  className="rec-icon"
                  style={{ backgroundColor: "#fef3c7", color: "#d97706" }}
                >
                  <i className="fa-solid fa-credit-card"></i>
                </div>
                <div className="rec-info">
                  <h4>Kisan Credit Card</h4>
                  <p>
                    Your name certificity for Aapliman Bhent
                    <br />
                    Kisan Credit Card is mplood certificastors for mavination
                    narivats.
                  </p>
                </div>
              </div>
              <div className="rec-actions">
                <button
                  className="btn-sm btn-primary-sm"
                  onClick={() => navigate("/dashboard/apply/SCH-008")}
                >
                  Apply Now
                </button>
                <button
                  className="btn-sm btn-outline"
                  onClick={() => navigate("/schemes/SCH-008")}
                >
                  Learn More
                </button>
              </div>
            </div>
          </div>

          <div className="sidebar-card">
            <h3>My Documents Vault</h3>
            <div className="doc-list">
              <div className="doc-item">
                <i className="fa-regular fa-file-pdf"></i>
                <span>Aadhaar Card.pdf</span>
              </div>
              <div className="doc-item">
                <i className="fa-regular fa-file-pdf"></i>
                <span>Income Certificate.pdf</span>
              </div>
            </div>
            <button
              className="btn-outline"
              onClick={() =>
                navigate("/dashboard/profile", {
                  state: { tab: "UPLOAD_DOCUMENTS" },
                })
              }
              style={{ width: "100%", padding: "10px" }}
            >
              Manage Documents
            </button>
          </div>

          <div className="sidebar-card">
            <h3>Help and Support</h3>
            <div className="help-grid">
              <div
                className="help-item"
                onClick={() => navigate("/faqs")}
                style={{ cursor: "pointer" }}
              >
                <i className="fa-regular fa-circle-question"></i>
                <span>FAQs</span>
              </div>
              <div
                className="help-item"
                onClick={() => window.dispatchEvent(new Event("openChatbot"))}
                style={{ cursor: "pointer" }}
              >
                <i className="fa-regular fa-comments"></i>
                <span>Contact Support Chat</span>
              </div>
              <div className="help-item">
                <i className="fa-solid fa-phone-volume"></i>
                <span>Call Helpline</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
