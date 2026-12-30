const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");
const Groq = require("groq-sdk");

const app = express();

app.use(cors());
app.use(express.json());

// AI PROVIDER
const AI_PROVIDER = (process.env.AI_PROVIDER || "groq").trim().toLowerCase();

if (!["groq", "gemini"].includes(AI_PROVIDER)) {
  console.error(`Invalid AI_PROVIDER "${AI_PROVIDER}". Use "groq" or "gemini".`);
  process.exit(1);
}

// Gemini backup
const gemini = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    })
  : null;

// Groq setup (SDK retries are off because aiRoute does its own retries)
const groq = process.env.GROQ_API_KEY
  ? new Groq({
      apiKey: process.env.GROQ_API_KEY,
      maxRetries: 0,
    })
  : null;

if (AI_PROVIDER === "groq" && !groq) {
  console.error("GROQ_API_KEY is missing.");
  process.exit(1);
}

if (AI_PROVIDER === "gemini" && !gemini) {
  console.error("GEMINI_API_KEY is missing.");
  process.exit(1);
}

// Shared AI handler
const aiRoute = (path, buildPrompt, errorMessage, postProcess = (data) => data) => {
  app.post(path, async (req, res) => {
    const request = req.body?.request;

    if (typeof request !== "string" || !request.trim()) {
      return res.status(400).json({
        error: "A valid project request is required.",
      });
    }

    const prompt = buildPrompt(request.trim());
    const maxRetries = 2;
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        console.log(
          `AI request: ${path} | ${AI_PROVIDER} | Attempt ${attempt + 1}`
        );

        let text;

        if (AI_PROVIDER === "groq") {
          const response = await groq.chat.completions.create({
            model: "openai/gpt-oss-120b",
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
          });

          text = response.choices?.[0]?.message?.content;
        } else {
          const response = await gemini.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: prompt,
            config: { responseMimeType: "application/json" },
          });

          text = response.text;
        }

        // Empty or broken output throws SyntaxError and gets retried
        const data = JSON.parse(text || "");

        if (!data || typeof data !== "object" || Array.isArray(data)) {
          throw new SyntaxError("AI response is not a JSON object.");
        }

        const result = postProcess(data);

        console.log(`AI response successful: ${path}`);

        return res.json(result);
      } catch (error) {
        const status = Number(error.status || error.response?.status || error.code);
        const message = String(error.message || "");
        const details = `${error.code} ${error.cause?.code} ${message}`;

        const isTemporaryError =
          [429, 500, 502, 503, 504].includes(status) ||
          /RESOURCE_EXHAUSTED|UNAVAILABLE|ECONNRESET|ETIMEDOUT|Connection error|timed out|fetch failed/i.test(
            details
          );

        const isBadOutput =
          error instanceof SyntaxError || /json_validate_failed/i.test(details);

        console.error(`${path} failed on attempt ${attempt + 1}:`, message);

        if ((isTemporaryError || isBadOutput) && attempt < maxRetries) {
          attempt++;

          const delay = attempt * 2000;

          console.log(`Retrying in ${delay / 1000} seconds...`);

          await new Promise((resolve) => setTimeout(resolve, delay));

          continue;
        }

        return res.status(500).json({
          error: isTemporaryError
            ? "The AI service is temporarily busy. Please try again shortly."
            : errorMessage,
        });
      }
    }
  });
};

// Calculate totals in code instead of trusting the AI's arithmetic
const fixRealityScore = (data) => {
  const scores = ["budget", "timeline", "technical", "scope"].map((key) =>
    Number(data.score_breakdown?.[key]?.score ?? NaN)
  );

  if (scores.every(Number.isFinite)) {
    const average = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);

    data.overall_score = average;
    data.verdict =
      average >= 80
        ? "Feasible"
        : average >= 60
        ? "Mostly Feasible"
        : average >= 40
        ? "Challenging"
        : "Risky";
  }

  return data;
};

const fixContradictionCount = (data) => {
  if (Array.isArray(data.contradictions)) {
    data.total_contradictions = data.contradictions.length;
    data.has_contradictions = data.contradictions.length > 0;
  }

  return data;
};

const fixRiskCount = (data) => {
  if (Array.isArray(data.risks)) {
    data.total_risks = data.risks.length;
  }

  return data;
};

// AI analysis route
aiRoute("/api/analyze", (request) => `
You are BriefReady, an expert AI project brief analyst.

Your job is to convert vague, incomplete or contradictory client requests into clear, structured project briefs.

Analyze the following client request:

"${request}"

Return ONLY valid JSON with these exact fields:

{
  "original_request": "Original client request",
  "confirmed_requirements": [
    {
      "requirement": "Explicitly stated requirement",
      "evidence": "Exact phrase from original request"
    }
  ],
  "unclear_requirements": [
    {
      "requirement": "Unclear or contradictory statement",
      "evidence": "Exact phrase from original request",
      "reason": "Why it is unclear or contradictory"
    }
  ],
  "missing_decisions": [
    {
      "decision": "Information that needs clarification",
      "reason": "Why this decision matters"
    }
  ],
  "deliverables": [
    "Specific deliverable based on confirmed requirements"
  ],
  "client_questions": [
    {
      "question": "Clear question to ask the client",
      "priority": "High"
    }
  ]
}

ANALYSIS RULES:

1. REQUIREMENT EXTRACTION
- Extract all explicitly stated functional and non-functional requirements.
- Include platforms, features, budget, timeline and performance expectations.
- Every confirmed requirement must have exact supporting evidence.
- Never invent requirements.

2. CONTRADICTION DETECTION
- Identify conflicting statements explicitly.
- Do not silently choose one side of a contradiction.
- Do not treat a contradicted requirement as an agreed final decision.
- Explain the conflict and ask the client to resolve it.

3. UNCLEAR REQUIREMENTS
- Identify subjective terms such as modern, simple, fast, secure, unlimited and soon.
- Explain what information is needed to make each requirement measurable.
- Identify unrealistic or potentially conflicting expectations.

4. MISSING DECISIONS
Consider relevant missing information, including:
- Target users and expected user volume.
- User registration and authentication.
- Detailed feature behaviour.
- Design preferences and assets.
- Third-party services and integrations.
- Payment gateways and payment processes.
- Hosting, database and infrastructure.
- Security, privacy and data protection.
- Testing and deployment.
- Content management and administration.
- Maintenance and support.

Only include decisions relevant to the actual project.
Do not list everything automatically.

5. DELIVERABLES
- Convert confirmed requirements into specific, actionable deliverables.
- Include relevant implementation components directly needed to fulfil confirmed requirements.
- Consider frontend, backend, database, integrations and deployment where applicable.
- Do not turn missing decisions or possible features into confirmed deliverables.
- Keep each deliverable concise and understandable.

6. CLIENT QUESTIONS
- Generate specific questions that resolve important uncertainties.
- Cover important missing information, not just vague wording.
- Avoid repetitive questions.
- Ask neutral questions instead of leading the client.
- Use High priority for decisions that block scope, feasibility or core functionality.
- Use Medium priority for important implementation details.
- Use Low priority for optional preferences.
- Do not mark every question High.

7. FEASIBILITY
- Identify potential conflicts between budget, timeline, scope and technical expectations.
- Explain feasibility concerns without making unsupported claims.
- Where appropriate, ask the client whether they prefer reducing scope, increasing budget or extending the timeline.

8. QUALITY
- Keep the analysis clear, professional and concise.
- Use exact evidence from the original request.
- Never present assumptions as facts.
- Return empty arrays when no relevant items exist.
- Return valid JSON only, with no Markdown or additional commentary.
`, "Unable to analyze the request. Please try again.");

// AI Project Reality Check
aiRoute("/api/reality-check", (request) => `
You are BriefReady's AI Project Feasibility Analyst.

Evaluate the following project request:

"${request}"

Return ONLY valid JSON in this structure:

{
  "overall_score": 0,
  "verdict": "Risky",
  "score_breakdown": {
    "budget": { "score": 0, "explanation": "" },
    "timeline": { "score": 0, "explanation": "" },
    "technical": { "score": 0, "explanation": "" },
    "scope": { "score": 0, "explanation": "" }
  },
  "critical_risks": [],
  "potential_challenges": [],
  "recommendations": [],
  "suggested_scope_changes": []
}

RULES:

1. Give each category a score from 0 to 100.
2. Calculate the overall score as the average of the four category scores.
3. Use these verdicts:
   80-100: Feasible
   60-79: Mostly Feasible
   40-59: Challenging
   0-39: Risky
4. Evaluate budget against the actual project scope.
5. Evaluate whether the timeline is realistic.
6. Evaluate technical complexity and dependencies.
7. Evaluate whether the requested scope is achievable.
8. Never invent budget or timeline information.
9. If information is missing, clearly mention that the assessment is uncertain.
10. Explain why each identified risk matters.
11. Give practical recommendations.
12. Suggest which features should be reduced, postponed or prioritised.
13. Never guarantee project success or failure.
14. The four list fields must contain plain text strings, not objects.
15. Return valid JSON only.
`, "Unable to perform project reality check.", fixRealityScore);

// AI Smart Scope Generator
aiRoute("/api/scope-generator", (request) => `
You are BriefReady's AI Scope Planning Expert.

Analyze this project request:

"${request}"

Divide the project features into four categories.

Return ONLY valid JSON in this structure:

{
  "must_have": [{ "feature": "", "reason": "" }],
  "should_have": [{ "feature": "", "reason": "" }],
  "could_have": [{ "feature": "", "reason": "" }],
  "future_scope": [{ "feature": "", "reason": "" }]
}

RULES:

1. MUST HAVE: Essential features required for the core product to function.
2. SHOULD HAVE: Important features that improve usability, quality or reliability.
3. COULD HAVE: Optional features that add value but are not essential.
4. FUTURE SCOPE: Advanced features that can reasonably be postponed to later versions.
5. Base feature suggestions on the actual project request.
6. Never present optional suggestions as confirmed client requirements.
7. Do not invent client-approved features.
8. Explain briefly why each feature belongs in its category.
9. Avoid duplicating features across categories.
10. Return empty arrays when a category has no relevant items.
11. Return valid JSON only, without Markdown.
`, "Unable to generate project scope.");

// AI Project Roadmap Generator
aiRoute("/api/roadmap-generator", (request) => `
You are BriefReady's AI Project Roadmap Planner.

Create a realistic development roadmap for the following project:

"${request}"

Return ONLY valid JSON in this structure:

{
  "project_summary": "",
  "total_duration": "",
  "phases": [
    {
      "phase_name": "",
      "objective": "",
      "duration": "",
      "tasks": [
        {
          "task": "",
          "description": "",
          "estimated_duration": "",
          "depends_on": []
        }
      ],
      "milestone": ""
    }
  ],
  "important_dependencies": [],
  "potential_delays": [],
  "final_recommendations": []
}

RULES:

1. Divide the project into logical development phases.
2. Include planning, design, development, testing and deployment where relevant.
3. Break each phase into actionable tasks.
4. Mention dependencies between tasks.
5. Provide realistic time estimates.
6. Consider the budget and timeline if provided.
7. Do not invent client-approved requirements.
8. Identify potential delays and bottlenecks.
9. Keep the roadmap practical for a small development team.
10. Return valid JSON only.
`, "Unable to generate project roadmap.");

// Contradiction Detector
aiRoute("/api/contradiction-detector", (request) => `
You are an expert software project requirement analyst.

Analyze the following client project request and identify contradictions.

PROJECT REQUEST:
"${request}"

IMPORTANT RULES:
1. A contradiction means two or more requirements directly conflict.
2. Do not label a low budget or short deadline as a contradiction.
3. Separate actual contradictions from feasibility concerns.
4. Never invent requirements that are not present.
5. Explain every detected contradiction using evidence from the request.
6. If no contradictions exist, clearly say so.
7. Provide practical clarification questions for the client.
8. client_questions must contain plain text strings.

Return ONLY valid JSON in this exact structure:

{
  "has_contradictions": false,
  "total_contradictions": 0,
  "contradictions": [
    {
      "issue": "",
      "requirement_one": "",
      "requirement_two": "",
      "explanation": "",
      "severity": "High"
    }
  ],
  "feasibility_concerns": [
    {
      "concern": "",
      "reason": "",
      "suggestion": ""
    }
  ],
  "client_questions": [],
  "overall_assessment": ""
}
`, "Unable to detect requirement contradictions.", fixContradictionCount);

// Completeness Checker
aiRoute("/api/completeness-checker", (request) => `
You are an expert software business analyst and requirement engineering specialist.

Analyze the completeness of the following client project request.

PROJECT REQUEST:
"${request}"

YOUR OBJECTIVES:

1. Identify important project information that is missing.
2. Evaluate whether the requirements are sufficiently detailed for development.
3. Calculate a Requirement Completeness Score between 0 and 100.
4. Identify unclear or insufficiently defined requirements.
5. Generate practical questions that should be asked before development.
6. Provide recommendations to improve the project brief.

EVALUATION AREAS:
- Project goals and objectives
- Target users
- Functional requirements
- User roles and permissions
- UI/UX expectations
- Technology preferences
- Security and privacy
- Integrations and external services
- Budget and timeline
- Hosting and deployment
- Testing and acceptance criteria
- Maintenance and support

IMPORTANT RULES:
- Do not assume missing information is confirmed.
- Do not mark optional details as mandatory without justification.
- Consider the actual project type when evaluating completeness.
- A short request should not automatically receive a very low score.
- Explain why important information is missing.
- Keep questions specific and useful.
- completed_areas, unclear_requirements and recommendations must contain plain text strings.

Return ONLY valid JSON in this structure:

{
  "completeness_score": 0,
  "completeness_level": "",
  "project_summary": "",
  "completed_areas": [],
  "missing_information": [
    {
      "area": "",
      "missing_detail": "",
      "importance": "High",
      "reason": ""
    }
  ],
  "unclear_requirements": [],
  "client_questions": [
    {
      "question": "",
      "priority": "High",
      "reason": ""
    }
  ],
  "recommendations": [],
  "overall_assessment": ""
}
`, "Unable to check requirement completeness.");

// Risk Analyzer
aiRoute("/api/risk-analyzer", (request) => `
You are an expert software project risk management analyst.

Analyze the following client project request and identify potential risks.

PROJECT REQUEST:
"${request}"

Analyze these risk categories:

1. Technical Risks
2. Budget Risks
3. Timeline Risks
4. Resource Risks
5. External Dependency Risks

For every risk, identify:
- Risk title
- Risk category
- Description
- Probability (Low, Medium, High)
- Impact (Low, Medium, High)
- Severity (Low, Medium, High, Critical)
- Why it matters
- Prevention strategy
- Recommended action

IMPORTANT RULES:
- Identify realistic risks based on the actual request.
- Do not invent project details.
- Distinguish confirmed risks from potential risks.
- Do not duplicate ordinary feasibility concerns unnecessarily.
- Provide practical mitigation strategies.
- If information is missing, explain how that uncertainty creates risk.
- Keep recommendations useful for small development teams.
- risk_score is from 0 to 100, where a higher score means higher risk.
- critical_actions and final_recommendations must contain plain text strings.

Return ONLY valid JSON in this structure:

{
  "project_summary": "",
  "overall_risk_level": "",
  "risk_score": 0,
  "total_risks": 0,
  "risks": [
    {
      "title": "",
      "category": "",
      "description": "",
      "probability": "Medium",
      "impact": "High",
      "severity": "High",
      "why_it_matters": "",
      "prevention_strategy": "",
      "recommended_action": ""
    }
  ],
  "critical_actions": [],
  "final_recommendations": [],
  "overall_assessment": ""
}
`, "Unable to analyze project risks.", fixRiskCount);

// Return JSON (not an HTML error page) for bad request bodies
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  console.error("Request error:", error.message);

  const status = error.status || 500;

  res.status(status).json({
    error:
      status === 413
        ? "The project request is too large."
        : status < 500
        ? "Invalid request body."
        : "Something went wrong on the server.",
  });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT);

server.on("listening", () => {
  console.log(`BriefReady server running on port ${PORT}`);
});

server.on("error", (error) => {
  console.error("Server failed to start:", error.message);
  process.exit(1);
});