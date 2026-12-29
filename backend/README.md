# BriefReady

### Turn vague client requests into clear, structured project briefs.

BriefReady is an AI-powered project clarity tool designed for freelancers, developers, and small teams. It transforms unstructured client requests into organized project briefs, helping teams understand project expectations before development begins.

## Problem

Clients often describe project ideas using vague, incomplete, or ambiguous language. This can lead to misunderstandings, unclear expectations, scope creep, and delays during development.

## Solution

BriefReady uses AI to analyse client requests and generate structured project briefs that distinguish confirmed requirements from unclear statements and missing decisions.

## Key Features

- Extracts confirmed project requirements with supporting evidence.
- Identifies vague or unclear requirements.
- Highlights missing project decisions.
- Generates a deliverables checklist.
- Creates prioritized questions for clients.
- Allows users to edit generated results.
- Supports copying the complete project brief.
- Provides an interactive deliverables checklist.
- Allows users to start a new analysis.

## Technology Stack

**Frontend**
- React
- JavaScript
- CSS
- Vite

**Backend**
- Node.js
- Express.js
- CORS

**AI**
- Google Gemini API
- @google/genai

**Deployment**
- Vercel
- Render
- GitHub

## How It Works

1. User pastes a client project request.
2. React frontend sends the request to the Express backend.
3. Backend sends the request to Google Gemini.
4. Gemini analyses the request and generates structured results.
5. Backend returns the analysis to the frontend.
6. User reviews, edits, copies, and tracks the generated brief.

## Live Application

https://brief-ready-black.vercel.app/

## Source Code

https://github.com/sneha271307-hub/BriefReady

## Local Installation

### Prerequisites

- Node.js
- npm
- Google Gemini API key

### Backend Setup

```bash
git clone https://github.com/sneha271307-hub/BriefReady.git
cd BriefReady/backend
npm install
```

Create a `.env` file inside the backend folder:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend:

```bash
npm start
```

### Frontend Setup

Open another terminal:

```bash
cd BriefReady/frontend
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL provided by Vite.

## Security

API keys are stored in environment variables and are not included in the public repository.

## Future Improvements

1. **Client Collaboration:** Enable clients and developers to review, discuss, and approve project briefs together.
2. **Smart Project Estimation:** Generate estimated project timelines, budgets, and development scope.
3. **Version History:** Track changes between project briefs and highlight modified requirements.

---

Built for CodeUnited India 2026.