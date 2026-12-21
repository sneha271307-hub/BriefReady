const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const app = express();

app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "BriefReady Backend is running!"
    });
});

// AI analysis route
app.post("/api/analyze", async (req, res) => {
    try {
        const { request } = req.body;

        if (!request || !request.trim()) {
            return res.status(400).json({
                error: "Please provide a project request."
            });
        }

        const prompt = `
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
`;

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: prompt,
            config: {
                responseMimeType: "application/json"
            }
        });

        const result = JSON.parse(response.text);

        res.json(result);

    } catch (error) {
        console.error("AI Analysis Error:", error);

        res.status(500).json({
            error: "Unable to analyze the request. Please try again."
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`BriefReady server running on port ${PORT}`);
});