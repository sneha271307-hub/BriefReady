import { useState, useEffect } from "react";
import { jsPDF } from "jspdf";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const loadSaved = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
};

const clearSaved = () => {
  try {
    localStorage.removeItem("briefready_result");
    localStorage.removeItem("briefready_completed");
  } catch {
    /* Ignore storage errors */
  }
};

const REPORT_LISTS = [
  ["critical_risks", "Critical Risks"],
  ["potential_challenges", "Potential Challenges"],
  ["recommendations", "Recommendations"],
  ["suggested_scope_changes", "Suggested Scope Changes"],
];

const SCOPE_LISTS = [
  ["must_have", "🔴 Must Have"],
  ["should_have", "🟠 Should Have"],
  ["could_have", "🟢 Could Have"],
  ["future_scope", "🔵 Future Scope"],
];

const CAPABILITIES = [
  {
    number: "01",
    title: "Requirement Analysis",
    description:
      "Turn vague client messages into structured, evidence-based project requirements.",
    color: "mint",
  },
  {
    number: "02",
    title: "Project Reality Check",
    description:
      "Evaluate feasibility, timelines, budget constraints and potential challenges.",
    color: "coral",
  },
  {
    number: "03",
    title: "Smart Scope Generator",
    description:
      "Organize project features into Must Have, Should Have, Could Have and Future Scope.",
    color: "orange",
  },
  {
    number: "04",
    title: "AI Project Roadmap",
    description:
      "Generate project phases, estimated durations, tasks and important milestones.",
    color: "blue",
  },
  {
    number: "05",
    title: "Contradiction Detector",
    description:
      "Identify conflicting requirements and questions that need client clarification.",
    color: "purple",
  },
  {
    number: "06",
    title: "Completeness Checker",
    description:
      "Find missing project information and evaluate requirement completeness.",
    color: "yellow",
  },
  {
    number: "07",
    title: "Risk & Impact Analyzer",
    description:
      "Identify potential project risks and practical prevention strategies.",
    color: "pink",
  },
  {
    number: "08",
    title: "Editable Project Brief",
    description:
      "Edit your requirements, track deliverables and export your final project brief.",
    color: "mint",
  },
];

const postJSON = async (path, body, fallbackMessage) => {
  const startTime = performance.now();

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => null);

    const duration = ((performance.now() - startTime) / 1000).toFixed(2);

    console.log(`⏱️ BriefReady API: ${path} completed in ${duration}s`);

    if (!response.ok || !data) {
      throw new Error(
        data?.error || `${fallbackMessage} (${path}, status ${response.status})`
      );
    }

    return data;
  } catch (error) {
    const duration = ((performance.now() - startTime) / 1000).toFixed(2);

    console.error(
      `❌ BriefReady API: ${path} failed after ${duration}s`,
      error
    );

    throw error;
  }
};

const toLabel = (key) =>
  key.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

function App() {
  const [request, setRequest] = useState("");
  const [activeFeature, setActiveFeature] = useState("brief");

  const [result, setResult] = useState(() =>
    loadSaved("briefready_result", null)
  );

  const [completedDeliverables, setCompletedDeliverables] = useState(() =>
    loadSaved("briefready_completed", [])
  );

  const [realityCheck, setRealityCheck] = useState(null);
  const [realityLoading, setRealityLoading] = useState(false);
  const [realityError, setRealityError] = useState("");

  const [projectScope, setProjectScope] = useState(null);
  const [scopeLoading, setScopeLoading] = useState(false);
  const [scopeError, setScopeError] = useState("");

  const [roadmap, setRoadmap] = useState(null);
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [roadmapError, setRoadmapError] = useState("");

  const [contradictions, setContradictions] = useState(null);
  const [contradictionLoading, setContradictionLoading] = useState(false);
  const [contradictionError, setContradictionError] = useState("");

  const [completeness, setCompleteness] = useState(null);
  const [completenessLoading, setCompletenessLoading] = useState(false);
  const [completenessError, setCompletenessError] = useState("");

  const [riskAnalysis, setRiskAnalysis] = useState(null);
  const [riskLoading, setRiskLoading] = useState(false);
  const [riskError, setRiskError] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState({
    visible: false,
    message: "",
    type: "success",
  });

  const showToast = (message, type = "success") => {
    setToast({ visible: true, message, type });

    setTimeout(() => {
      setToast((previous) => ({ ...previous, visible: false }));
    }, 3000);
  };

  // WAKE UP BACKEND WHEN BRIEFREADY OPENS
  useEffect(() => {
    const warmUpBackend = async () => {
      try {
        const startTime = performance.now();

        await fetch(`${API_URL}/`, {
          method: "GET",
          cache: "no-store",
        });

        console.log(
          `BriefReady backend warm-up completed in ${(
            performance.now() - startTime
          ).toFixed(0)}ms`
        );
      } catch (error) {
        console.warn("Backend warm-up pending:", error.message);
      }
    };

    warmUpBackend();
  }, []);

  // SAVE PROJECT BRIEF
  useEffect(() => {
    try {
      if (result) {
        localStorage.setItem("briefready_result", JSON.stringify(result));
      }
    } catch {
      /* Ignore storage errors */
    }
  }, [result]);

  // SAVE CHECKLIST
  useEffect(() => {
    try {
      localStorage.setItem(
        "briefready_completed",
        JSON.stringify(completedDeliverables)
      );
    } catch {
      /* Ignore storage errors */
    }
  }, [completedDeliverables]);

  // EDIT RESULT ITEMS
  const updateItem = (section, index, field, value) => {
    const updated = [...(result[section] || [])];
    updated[index] = { ...updated[index], [field]: value };
    setResult({ ...result, [section]: updated });
  };

  // RESET ANALYSIS
  const resetAnalysis = () => {
    setActiveFeature("brief");
    setResult(null);
    setError("");
    setCompletedDeliverables([]);
    setRealityCheck(null);
    setRealityError("");
    setProjectScope(null);
    setScopeError("");
    setRoadmap(null);
    setRoadmapError("");
    setContradictions(null);
    setContradictionError("");
    setCompleteness(null);
    setCompletenessError("");
    setRiskAnalysis(null);
    setRiskError("");
    clearSaved();
  };

  const handleNewAnalysis = () => {
    resetAnalysis();
    setRequest("");
  };

  // COPY COMPLETE BRIEF
  const handleCopyBrief = async () => {
    if (!result) return;

    const brief = `
BRIEFREADY - PROJECT BRIEF

ORIGINAL REQUEST
${result.original_request}

CONFIRMED REQUIREMENTS
${(result.confirmed_requirements || [])
  .map((item) => `- ${item.requirement}\n  Evidence: ${item.evidence}`)
  .join("\n")}

UNCLEAR REQUIREMENTS
${(result.unclear_requirements || [])
  .map(
    (item) =>
      `- ${item.requirement}\n  Evidence: ${item.evidence}\n  Reason: ${item.reason}`
  )
  .join("\n")}

MISSING DECISIONS
${(result.missing_decisions || [])
  .map((item) => `- ${item.decision}\n  Reason: ${item.reason}`)
  .join("\n")}

DELIVERABLES CHECKLIST
${(result.deliverables || [])
  .map(
    (item, i) => `- [${completedDeliverables.includes(i) ? "x" : " "}] ${item}`
  )
  .join("\n")}

QUESTIONS FOR CLIENT
${(result.client_questions || [])
  .map((item) => `- ${item.question} (Priority: ${item.priority})`)
  .join("\n")}
`;

    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      showToast("Your project brief has been copied successfully! ✨");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy. Please try again.");
    }
  };

  // DOWNLOAD PDF
  const handleDownloadPDF = () => {
    if (!result) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let y = 20;

    const writeText = (text, gap = 4) => {
      doc.splitTextToSize(text, pageWidth - 30).forEach((line) => {
        if (y > pageHeight - 15) {
          doc.addPage();
          y = 20;
        }
        doc.text(line, 15, y);
        y += 6;
      });
      y += gap;
    };

    const addSection = (title, items) => {
      if (!items.length) return;

      if (y > pageHeight - 30) {
        doc.addPage();
        y = 20;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text(title, 15, y);
      y += 10;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      items.forEach((item) => writeText(item));
      y += 5;
    };

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.text("BriefReady - Project Brief", 15, y);
    y += 15;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Original Request", 15, y);
    y += 7;
    writeText(result.original_request || "", 10);

    addSection(
      "Confirmed Requirements",
      (result.confirmed_requirements || []).map(
        (item) => `${item.requirement}\nEvidence: ${item.evidence}`
      )
    );

    addSection(
      "Unclear Requirements",
      (result.unclear_requirements || []).map(
        (item) => `${item.requirement}\nReason: ${item.reason}`
      )
    );

    addSection(
      "Missing Decisions",
      (result.missing_decisions || []).map(
        (item) => `${item.decision}\nReason: ${item.reason}`
      )
    );

    addSection(
      "Deliverables Checklist",
      (result.deliverables || []).map(
        (item, index) =>
          `${completedDeliverables.includes(index) ? "[Completed]" : "[Pending]"} ${item}`
      )
    );

    addSection(
      "Questions for the Client",
      (result.client_questions || []).map(
        (item) => `${item.question} (Priority: ${item.priority})`
      )
    );

    doc.save("BriefReady-Project-Brief.pdf");
  };

  // SHARED HANDLER FOR THE SIX AI TOOLS
  const runTool = async (path, fallback, setData, setBusy, setFail, featureId) => {
    setActiveFeature(featureId);
    if (!result?.original_request) {
      setFail("Please analyze a project request first.");
      return;
    }

    setBusy(true);
    setFail("");
    setData(null);

    try {
      setData(
        await postJSON(path, { request: result.original_request }, fallback)
      );
    } catch (err) {
      console.error(path, err);
      setFail(err.message || fallback);
    } finally {
      setBusy(false);
    }
  };

  const handleRealityCheck = () =>
    runTool("/api/reality-check", "Reality check failed.",
      setRealityCheck, setRealityLoading, setRealityError, "reality");

  const handleGenerateScope = () =>
    runTool("/api/scope-generator", "Scope generation failed.",
      setProjectScope, setScopeLoading, setScopeError, "scope");

  const handleGenerateRoadmap = () =>
    runTool("/api/roadmap-generator", "Roadmap generation failed.",
      setRoadmap, setRoadmapLoading, setRoadmapError, "roadmap");

  const handleDetectContradictions = () =>
    runTool("/api/contradiction-detector", "Contradiction detection failed.",
      setContradictions, setContradictionLoading, setContradictionError, "contradictions");

  const handleCheckCompleteness = () =>
    runTool("/api/completeness-checker", "Requirement completeness check failed.",
      setCompleteness, setCompletenessLoading, setCompletenessError, "completeness");

  const handleAnalyzeRisks = () =>
    runTool("/api/risk-analyzer", "Risk analysis failed.",
      setRiskAnalysis, setRiskLoading, setRiskError, "risk");

  // MAIN REQUIREMENT ANALYSIS
  const handleAnalyze = async () => {
    if (!request.trim()) {
      setError("Please enter a project request first.");
      return;
    }

    resetAnalysis();
    setLoading(true);

    try {
      setResult(await postJSON("/api/analyze", { request }, "Analysis failed."));
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Cannot reach the server. Make sure the backend is running on port 5000."
          : err.message || "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  };

  // EDITABLE INPUT FIELD
  const editField = (section, index, field, Tag = "input") => (
    <Tag
      className="edit-field"
      value={result[section][index][field] ?? ""}
      onChange={(e) => updateItem(section, index, field, e.target.value)}
    />
  );

  const bulletList = (items) => (
    <ul>
      {(items || []).map((item, i) => <li key={i}>{toText(item)}</li>)}
    </ul>
  );

  // Safely show AI list items, even if the backend sends objects
  const toText = (item) =>
    item && typeof item === "object"
      ? Object.entries(item)
          .map(([key, value]) => `${toLabel(key)}: ${value}`)
          .join(" | ")
      : item;

  const errorBox = (message) =>
    message && <div className="error-message">{message}</div>;

  const toggleDeliverable = (index) =>
    setCompletedDeliverables((previous) =>
      previous.includes(index)
        ? previous.filter((id) => id !== index)
        : [...previous, index]
    );

  const updateDeliverable = (index, value) => {
    const updated = [...result.deliverables];
    updated[index] = value;
    setResult({ ...result, deliverables: updated });
  };

  const actions = [
    [handleGenerateScope, scopeLoading, "Generate Smart Project Scope", "Generating Scope...", "scope"],
    [handleGenerateRoadmap, roadmapLoading, "Generate AI Project Roadmap", "Generating Roadmap...", "roadmap"],
    [handleDetectContradictions, contradictionLoading, "Detect Requirement Contradictions", "Checking Requirements...", "contradictions"],
    [handleCheckCompleteness, completenessLoading, "Check Requirement Completeness", "Checking Completeness...", "completeness"],
    [handleAnalyzeRisks, riskLoading, "Analyze Project Risks & Impact", "Analyzing Project Risks...", "risk"],
    [handleRealityCheck, realityLoading, "Run Project Reality Check", "Checking Feasibility...", "reality"],
  ];

  const editableSections = [
    ["confirmed_requirements", "✓ Confirmed Requirements", "confirmed-title", "requirement"],
    ["unclear_requirements", "? Unclear Requirements", "unclear-title", "requirement", "reason"],
    ["missing_decisions", "+ Missing Decisions", "missing-title", "decision", "reason"],
  ];

  return (
    <div className="app">
      <div className="sakura-decoration" aria-hidden="true">
        <span>🌸</span><span>🌸</span><span>🌸</span><span>✿</span><span>🌸</span>
      </div>

      <nav className="navbar anime-navbar">
        <a href="#" className="brand">⚔️ Brief<span>Ready.</span></a>
        <div className="nav-links">
          <a href="#workspace">Workspace</a>
          <a href="#capabilities">Eight Powers</a>
          <a href="#analysis">Project Analysis</a>
        </div>
        <a href="#workspace" className="nav-cta">Enter the Corps ↗</a>
      </nav>

      <main>
        <section className="hero">
          <div className="tag">AI-POWERED REQUIREMENT INTELLIGENCE</div>
          <h1 className="anime-hero-title">Turn Chaos Into<span> Clarity.</span></h1>
          <p className="subtitle">
            Every great project begins with a clear mission. Transform vague
            client requests into structured, actionable project briefs with AI.
          </p>

          <div className="input-card" id="workspace">
            <label>Tell us about your project</label>
            <textarea
              placeholder="Example: Build a modern website for my clothing business. Customers should be able to browse products, add items to their cart and place orders..."
              value={request}
              onChange={(e) => {
                setRequest(e.target.value);
                if (error) setError("");
              }}
            />
            <div className="input-footer">
              <span>Describe your idea. Let AI handle the clarity.</span>
              <button onClick={handleAnalyze} disabled={loading}>
                {loading ? "Analyzing..." : "Analyze My Project ↗"}
              </button>
            </div>
          </div>

          {error && <p className="error">{error}</p>}

          <div className="features">
            <div><span>✓</span> Evidence-based requirements</div>
            <div><span>✦</span> AI-powered insights</div>
            <div><span>＋</span> Clear project decisions</div>
          </div>
        </section>

        <section className="capabilities-section" id="capabilities">
          <div className="capabilities-heading">
            <span className="section-eyebrow">WHAT BRIEFREADY CAN DO</span>
            <h2>Everything your project<span> needs to get started.</span></h2>
            <p>Eight powerful capabilities designed to turn uncertainty into actionable project intelligence.</p>
          </div>
          <div className="capabilities-grid">
            {CAPABILITIES.map((c, i) => (
              <article className={`capability-card ${c.color}`} key={c.number}>
                <span className="capability-number">{c.number}</span>
                <div className="capability-symbol">
                  {["✦", "◈", "▤", "⌁", "⚡", "✓", "◉", "▣"][i]}
                </div>
                <h3>{c.title}</h3>
                <p>{c.description}</p>
              </article>
            ))}
          </div>
        </section>

        {result && (
          <section className="results" id="analysis">
            <div className="analysis-heading">
              <span className="section-eyebrow">YOUR PROJECT INTELLIGENCE</span>
              <h2>Project Brief Analysis</h2>
              <p>Your project request has been transformed into structured, actionable information.</p>
            </div>

            <div className="result-actions">
              <button
                className={activeFeature === "brief" ? "active-feature-button" : ""}
                onClick={() => setActiveFeature("brief")}
              >
                View Editable Project Brief
              </button>
              {actions.map(([onClick, busy, label, busyLabel, featureId]) => (
                <button
                  key={label}
                  className={activeFeature === featureId ? "active-feature-button" : ""}
                  onClick={onClick}
                  disabled={busy}
                >
                  {busy ? busyLabel : label}
                </button>
              ))}
              <button onClick={handleCopyBrief}>
                {copied ? "Copied ✓" : "Copy Complete Brief"}
              </button>
              <button onClick={handleDownloadPDF}>Download PDF ↓</button>
              <button onClick={handleNewAnalysis}>+ New Analysis</button>
            </div>

            {activeFeature === "reality" && errorBox(realityError)}
            {activeFeature === "reality" && realityLoading && <div className="feature-loading">Evaluating project feasibility...</div>}
            {activeFeature === "reality" && realityCheck && (
              <section className="reality-check">
                <h2>Project Reality Check</h2>
                <div className="feasibility-score">
                  <h3>Overall Feasibility Score</h3>
                  <h1>{realityCheck.overall_score}/100</h1>
                  <h3>{realityCheck.verdict}</h3>
                </div>
                <h3>Feasibility Breakdown</h3>
                <div className="score-breakdown">
                  {Object.entries(realityCheck.score_breakdown || {}).map(([name, d]) => (
                    <div className="score-card" key={name}>
                      <h4>{name.toUpperCase()}</h4>
                      <h2>{d?.score}/100</h2>
                      <p>{d?.explanation}</p>
                    </div>
                  ))}
                </div>
                {REPORT_LISTS.map(([key, title]) => (
                  <div key={key}><h3>{title}</h3>{bulletList(realityCheck[key])}</div>
                ))}
              </section>
            )}

            {activeFeature === "scope" && errorBox(scopeError)}
            {activeFeature === "scope" && scopeLoading && <div className="feature-loading">Generating your project scope...</div>}
            {activeFeature === "scope" && projectScope && (
              <section className="smart-scope">
                <h2>Smart Project Scope</h2>
                <p>AI-generated scope suggestions based on your project request. These are recommendations, not confirmed client decisions.</p>
                {SCOPE_LISTS.map(([key, title]) => (
                  <div className="scope-category" key={key}>
                    <h3>{title}</h3>
                    {(projectScope[key] || []).map((item, i) => (
                      <div className="scope-card" key={i}>
                        <h4>{item.feature}</h4>
                        <p>{item.reason}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </section>
            )}

            {activeFeature === "roadmap" && errorBox(roadmapError)}
            {activeFeature === "roadmap" && roadmapLoading && <div className="feature-loading">Building your project roadmap...</div>}
            {activeFeature === "roadmap" && roadmap && (
              <section className="smart-scope roadmap-section">
                <h2>AI Project Roadmap</h2>
                <p>{roadmap.project_summary}</p>
                <div className="roadmap-duration">
                  <strong>Total Estimated Duration:</strong> {roadmap.total_duration}
                </div>
                {(roadmap.phases || []).map((phase, i) => (
                  <div className="scope-category roadmap-phase" key={i}>
                    <h3>Phase {i + 1}: {phase.phase_name}</h3>
                    <p>{phase.objective}</p>
                    <p><strong>Duration:</strong> {phase.duration}</p>
                    <h4>Tasks</h4>
                    {(phase.tasks || []).map((task, j) => (
                      <div className="scope-card" key={j}>
                        <h4>{task.task}</h4>
                        <p>{task.description}</p>
                        <p><strong>Estimated Time:</strong> {task.estimated_duration}</p>
                        {task.depends_on?.length > 0 && (
                          <p><strong>Dependencies:</strong> {[].concat(task.depends_on).join(", ")}</p>
                        )}
                      </div>
                    ))}
                    <div className="roadmap-milestone">
                      <strong>Milestone:</strong> {phase.milestone}
                    </div>
                  </div>
                ))}
                <h3>Important Dependencies</h3>
                {bulletList(roadmap.important_dependencies)}
                <h3>Potential Delays</h3>
                {bulletList(roadmap.potential_delays)}
                <h3>Final Recommendations</h3>
                {bulletList(roadmap.final_recommendations)}
              </section>
            )}

            {activeFeature === "contradictions" && errorBox(contradictionError)}
            {activeFeature === "contradictions" && contradictionLoading && <div className="feature-loading">Checking for conflicting requirements...</div>}
            {activeFeature === "contradictions" && contradictions && (
              <section className="smart-scope contradiction-section">
                <h2>⚡ AI Requirement Contradiction Analysis</h2>

                <div className="contradiction-summary">
                  <div className="contradiction-stat">
                    <h3>{contradictions.total_contradictions ?? 0}</h3>
                    <p>Contradictions Found</p>
                  </div>

                  <div className="contradiction-stat">
                    <h3>{contradictions.has_contradictions ? "⚠️ Yes" : "✓ No"}</h3>
                    <p>Conflicting Requirements</p>
                  </div>
                </div>

                <h3>
                  {contradictions.has_contradictions
                    ? "Conflicting Requirements Detected"
                    : "No Direct Contradictions Found"}
                </h3>

                {(contradictions.contradictions || []).map((item, i) => (
                  <div className="contradiction-card" key={i}>
                    <h4>⚔️ {item.issue}</h4>
                    <p><strong>Requirement 1:</strong> {item.requirement_one}</p>
                    <p><strong>Requirement 2:</strong> {item.requirement_two}</p>
                    <p>{item.explanation}</p>
                    <span className="contradiction-severity">
                      Severity: {item.severity}
                    </span>
                  </div>
                ))}

                <h3>🔍 Feasibility Concerns</h3>
                {(contradictions.feasibility_concerns || []).map((item, i) => (
                  <div className="contradiction-card" key={i}>
                    <h4>{item.concern}</h4>
                    <p>{item.reason}</p>
                    <p><strong>Suggested Solution:</strong> {item.suggestion}</p>
                  </div>
                ))}

                <h3>💬 Questions to Ask the Client</h3>
                {bulletList(contradictions.client_questions)}

                <h3>📋 Overall Assessment</h3>
                <div className="contradiction-card">
                  <p>{contradictions.overall_assessment}</p>
                </div>
              </section>
            )}

            {activeFeature === "risk" && errorBox(riskError)}
            {activeFeature === "risk" && riskLoading && <div className="feature-loading">Analyzing project risks...</div>}
            {activeFeature === "risk" && riskAnalysis && (
              <section className="risk-section">
                <div className="risk-header">
                  <span className="risk-eyebrow">⚡ BREATHING STYLE: RISK DETECTION</span>
                  <h2>🛡️ AI Risk & Impact Analyzer</h2>
                  <p>Identify potential project threats before they become real problems.</p>
                </div>

                <div className="risk-summary">
                  <div className="risk-stat">
                    <span>Overall Risk</span>
                    <h3>{riskAnalysis.overall_risk_level || "Not specified"}</h3>
                  </div>

                  <div className="risk-stat">
                    <span>Risk Score</span>
                    <h3>{riskAnalysis.risk_score ?? 0}<small>/100</small></h3>
                  </div>

                  <div className="risk-stat">
                    <span>Total Risks</span>
                    <h3>{riskAnalysis.total_risks ?? riskAnalysis.risks?.length ?? 0}</h3>
                  </div>
                </div>

                <div className="risk-project-summary">
                  <h3>📜 Project Risk Overview</h3>
                  <p>{riskAnalysis.project_summary || "No project summary available."}</p>
                </div>

                <h3 className="risk-subheading">⚔️ Identified Project Risks</h3>

                {(riskAnalysis.risks || []).map((risk, index) => (
                  <div className="risk-card" key={index}>
                    <div className="risk-card-top">
                      <span className="risk-number">RISK #{index + 1}</span>
                      <span className={`risk-severity ${String(risk.severity || "").toLowerCase()}`}>
                        {risk.severity || "Unspecified"}
                      </span>
                    </div>

                    <h3>{risk.title}</h3>
                    <span className="risk-category">{risk.category || "General"}</span>
                    <p>{risk.description}</p>

                    <div className="risk-details">
                      <div>
                        <strong>Probability</strong>
                        <p>{risk.probability || "Not specified"}</p>
                      </div>
                      <div>
                        <strong>Impact</strong>
                        <p>{risk.impact || "Not specified"}</p>
                      </div>
                    </div>

                    <div className="risk-explanation">
                      <strong>Why it matters</strong>
                      <p>{risk.why_it_matters}</p>
                    </div>

                    <div className="risk-prevention">
                      <strong>🛡️ Prevention Strategy</strong>
                      <p>{risk.prevention_strategy}</p>
                    </div>

                    <div className="risk-action">
                      <strong>⚡ Recommended Action</strong>
                      <p>{risk.recommended_action}</p>
                    </div>
                  </div>
                ))}

                <div className="risk-action-panel">
                  <h3>🔥 Critical Actions to Take</h3>
                  {bulletList(riskAnalysis.critical_actions)}
                </div>

                <div className="risk-recommendations">
                  <h3>✨ Final Recommendations</h3>
                  {bulletList(riskAnalysis.final_recommendations)}
                </div>

                <div className="risk-assessment">
                  <h3>📋 Overall Assessment</h3>
                  <p>{riskAnalysis.overall_assessment}</p>
                </div>
              </section>
            )}

            {activeFeature === "completeness" && errorBox(completenessError)}
            {activeFeature === "completeness" && completenessLoading && <div className="feature-loading">Checking requirement completeness...</div>}
            {activeFeature === "completeness" && completeness && (
              <section className="smart-scope completeness-section">
                <div className="completeness-header">
                  <span className="section-eyebrow">PROJECT INTELLIGENCE · 06</span>
                  <h2>Requirement Completeness Check</h2>
                  <p>Discover how much information your project brief contains.</p>
                </div>

                <div className="completeness-score-card">
                  <div>
                    <span>COMPLETENESS SCORE</span>
                    <h1>
                      {completeness.completeness_score ?? completeness.score ?? 0}
                      <small>/100</small>
                    </h1>
                    <strong>{completeness.completeness_level ?? "Assessment"}</strong>
                  </div>

                  <div className="completeness-progress">
                    <div
                      className="completeness-progress-fill"
                      style={{
                        width: `${Math.min(100, Math.max(0, Number(
                          completeness.completeness_score ?? completeness.score ?? 0
                        )))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="completeness-summary">
                  <h3>Project Summary</h3>
                  <p>{completeness.project_summary}</p>
                </div>

                <div className="completeness-grid">
                  <div className="completeness-card completed-card">
                    <h3>✓ Completed Areas</h3>
                    {(completeness.completed_areas || []).map((item, i) => (
                      <div className="completeness-item" key={i}>
                        <span>✓</span>
                        <p>{toText(item)}</p>
                      </div>
                    ))}
                  </div>

                  <div className="completeness-card missing-card">
                    <h3>✦ Missing Information</h3>
                    {(completeness.missing_information || []).map((item, i) => (
                      <div className="completeness-item" key={i}>
                        <h4>{item.area}</h4>
                        <p>{item.missing_detail}</p>
                        <span className={`importance-badge ${String(item.importance || "").toLowerCase()}`}>
                          {item.importance} Importance
                        </span>
                        <p>{item.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="completeness-card">
                  <h3>⚡ Unclear Requirements</h3>
                  {(completeness.unclear_requirements || []).map((item, i) => (
                    <div className="completeness-item" key={i}>
                      <span>?</span>
                      <p>{toText(item)}</p>
                    </div>
                  ))}
                </div>

                <div className="completeness-card">
                  <h3>💬 Questions for the Client</h3>
                  {(completeness.client_questions || []).map((item, i) => (
                    <div className="completeness-item" key={i}>
                      <h4>{item.question}</h4>
                      <span className={`importance-badge ${String(item.priority || "").toLowerCase()}`}>
                        {item.priority} Priority
                      </span>
                      <p>{item.reason}</p>
                    </div>
                  ))}
                </div>

                <div className="completeness-card">
                  <h3>✧ Recommendations</h3>
                  {bulletList(completeness.recommendations)}
                </div>

                <div className="completeness-summary">
                  <h3>Overall Assessment</h3>
                  <p>{completeness.overall_assessment}</p>
                </div>
              </section>
            )}

            {activeFeature === "brief" && (
              <div className="editable-brief-view">
                <section>
                  <h3>Original Request</h3>
                  <p>{result.original_request}</p>
                </section>

                {editableSections.map(([key, title, titleClass, field, extra]) => (
                  <section key={key}>
                    <h3 className={`section-title ${titleClass}`}>{title}</h3>
                    {result[key]?.map((item, i) => (
                      <div key={i} className="result-item">
                        {editField(key, i, field)}
                        {item.evidence !== undefined && key !== "missing_decisions" && (
                          <p>Evidence: "{item.evidence}"</p>
                        )}
                        {extra && editField(key, i, extra, "textarea")}
                      </div>
                    ))}
                  </section>
                ))}

                <section>
                  <h3 className="section-title">Deliverables Checklist</h3>
                  {result.deliverables?.map((item, i) => (
                    <div className="checklist-item" key={i}>
                      <input
                        type="checkbox"
                        checked={completedDeliverables.includes(i)}
                        onChange={() => toggleDeliverable(i)}
                      />
                      <input
                        className={`edit-field ${completedDeliverables.includes(i) ? "completed" : ""}`}
                        value={item}
                        onChange={(e) => updateDeliverable(i, e.target.value)}
                      />
                    </div>
                  ))}
                </section>

                <section>
                  <h3 className="section-title">Questions for the Client</h3>
                  {result.client_questions?.map((item, i) => (
                    <div key={i} className="result-item">
                      {editField("client_questions", i, "question")}
                      {editField("client_questions", i, "priority")}
                    </div>
                  ))}
                </section>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="footer">
        <h2>Brief<span>Ready.</span></h2>
        <p>Turning vague ideas into clear, actionable project requirements.</p>
        <div className="footer-bottom">© 2026 BriefReady. Built with clarity.</div>
      </footer>

      {toast.visible && (
        <div className={`magic-toast ${toast.type}`}>
          <div className="toast-glow"></div>
          <div className="toast-icon">{toast.type === "success" ? "✦" : "⚡"}</div>
          <div className="toast-content">
            <strong>BriefReady</strong>
            <p>{toast.message}</p>
          </div>
          <button
            className="toast-close"
            onClick={() => setToast((p) => ({ ...p, visible: false }))}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

export default App;