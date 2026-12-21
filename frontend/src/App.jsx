import { useState, useEffect } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function App() {
  const [request, setRequest] = useState("");
  const [result, setResult] = useState(() => {
    try {
      const saved = localStorage.getItem("briefready_result");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [completedDeliverables, setCompletedDeliverables] = useState(() => {
    try {
      const saved = localStorage.getItem("briefready_completed");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Save result whenever it changes
  useEffect(() => {
    try {
      if (result) {
        localStorage.setItem("briefready_result", JSON.stringify(result));
      }
    } catch {
      /* storage full or blocked, ignore */
    }
  }, [result]);

  // Save ticked deliverables whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(
        "briefready_completed",
        JSON.stringify(completedDeliverables)
      );
    } catch {
      /* ignore */
    }
  }, [completedDeliverables]);

  // Update one field of one item inside a section
  const updateItem = (section, index, field, value) => {
    const updated = [...(result[section] || [])];
    updated[index] = { ...updated[index], [field]: value };
    setResult({ ...result, [section]: updated });
  };

  const handleNewAnalysis = () => {
    setResult(null);
    setRequest("");
    setError("");
    setCompletedDeliverables([]);
    localStorage.removeItem("briefready_result");
    localStorage.removeItem("briefready_completed");
  };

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
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      setError("Unable to copy. Please try again.");
    }
  };

  const handleAnalyze = async () => {
    if (!request.trim()) {
      setError("Please enter a project request first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setCompletedDeliverables([]);
    localStorage.removeItem("briefready_result");
    localStorage.removeItem("briefready_completed");

    try {
      const response = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ request }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Analysis failed.");
      }

      setResult(data);
    } catch (err) {
      if (err instanceof TypeError) {
        setError(
          "Cannot reach the server. Make sure the backend is running on port 5000."
        );
      } else {
        setError(err.message || "Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <nav className="navbar">
        <h2>
          Brief<span>Ready</span>
        </h2>
        <p>Turn ideas into clear project plans.</p>
      </nav>

      <main className="hero">
        <div className="tag">AI-POWERED PROJECT CLARITY</div>

        <h1>
          Turn vague requests into
          <span> clear project briefs.</span>
        </h1>

        <p className="subtitle">
          Stop guessing what your client wants. Let AI identify requirements,
          missing details, and questions before you start building.
        </p>

        <div className="input-card">
          <label>Paste your client's project request</label>

          <textarea
            placeholder="Example: Build a modern website for my clothing business quickly..."
            value={request}
            onChange={(e) => {
              setRequest(e.target.value);
              if (error) setError("");
            }}
          />

          <div className="input-footer">
            <span>AI will analyze your request</span>

            <button onClick={handleAnalyze} disabled={loading}>
              {loading ? "Analyzing..." : "Analyze Request →"}
            </button>
          </div>
        </div>

        {error && <p className="error">{error}</p>}

        {result && (
          <div className="results">
            <h2>Project Brief Analysis</h2>

            <div className="result-actions">
              <button onClick={handleCopyBrief}>
                {copied ? "Copied ✓" : "Copy Complete Brief"}
              </button>

              <button onClick={handleNewAnalysis}>+ New Analysis</button>
            </div>

            <section>
              <h3>Original Request</h3>
              <p>{result.original_request}</p>
            </section>

            <section>
              <h3 className="section-title confirmed-title">
                ✓ Confirmed Requirements
              </h3>

              {result.confirmed_requirements?.map((item, index) => (
                <div key={index} className="result-item">
                  <input
                    className="edit-field"
                    value={item.requirement}
                    onChange={(e) =>
                      updateItem(
                        "confirmed_requirements",
                        index,
                        "requirement",
                        e.target.value
                      )
                    }
                  />

                  <p>Evidence: "{item.evidence}"</p>
                </div>
              ))}
            </section>

            <section>
              <h3 className="section-title unclear-title">
                ? Unclear Requirements
              </h3>

              {result.unclear_requirements?.map((item, index) => (
                <div key={index} className="result-item">
                  <input
                    className="edit-field"
                    value={item.requirement}
                    onChange={(e) =>
                      updateItem(
                        "unclear_requirements",
                        index,
                        "requirement",
                        e.target.value
                      )
                    }
                  />

                  <p>Evidence: "{item.evidence}"</p>

                  <textarea
                    className="edit-field"
                    value={item.reason}
                    onChange={(e) =>
                      updateItem(
                        "unclear_requirements",
                        index,
                        "reason",
                        e.target.value
                      )
                    }
                  />
                </div>
              ))}
            </section>

            <section>
              <h3 className="section-title missing-title">
                + Missing Decisions
              </h3>

              {result.missing_decisions?.map((item, index) => (
                <div key={index} className="result-item">
                  <input
                    className="edit-field"
                    value={item.decision}
                    onChange={(e) =>
                      updateItem(
                        "missing_decisions",
                        index,
                        "decision",
                        e.target.value
                      )
                    }
                  />

                  <textarea
                    className="edit-field"
                    value={item.reason}
                    onChange={(e) =>
                      updateItem(
                        "missing_decisions",
                        index,
                        "reason",
                        e.target.value
                      )
                    }
                  />
                </div>
              ))}
            </section>

            <section>
              <h3 className="section-title">Deliverables Checklist</h3>

              {result.deliverables?.map((item, index) => (
                <div className="checklist-item" key={index}>
                  <input
                    type="checkbox"
                    checked={completedDeliverables.includes(index)}
                    onChange={() => {
                      setCompletedDeliverables((previous) =>
                        previous.includes(index)
                          ? previous.filter((id) => id !== index)
                          : [...previous, index]
                      );
                    }}
                  />

                  <input
                    className={`edit-field ${
                      completedDeliverables.includes(index) ? "completed" : ""
                    }`}
                    value={item}
                    onChange={(e) => {
                      const updated = [...result.deliverables];
                      updated[index] = e.target.value;

                      setResult({
                        ...result,
                        deliverables: updated,
                      });
                    }}
                  />
                </div>
              ))}
            </section>

            <section>
              <h3 className="section-title">Questions for the Client</h3>

              {result.client_questions?.map((item, index) => (
                <div key={index} className="result-item">
                  <input
                    className="edit-field"
                    value={item.question}
                    onChange={(e) =>
                      updateItem(
                        "client_questions",
                        index,
                        "question",
                        e.target.value
                      )
                    }
                  />

                  <input
                    className="edit-field"
                    value={item.priority}
                    onChange={(e) =>
                      updateItem(
                        "client_questions",
                        index,
                        "priority",
                        e.target.value
                      )
                    }
                  />
                </div>
              ))}
            </section>
          </div>
        )}

        <div className="features">
          <div>
            <span>✓</span> Confirmed requirements
          </div>
          <div>
            <span>?</span> Unclear details
          </div>
          <div>
            <span>＋</span> Missing decisions
          </div>
        </div>
      </main>

      <footer>BriefReady © 2026 | Build with clarity.</footer>
    </div>
  );
}

export default App;