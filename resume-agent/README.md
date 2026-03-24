# Resume Agent

An AI-powered resume tailoring tool. Paste your base resume and a job description — it analyses the fit, rewrites the resume targeting the role, and exports to LaTeX for Overleaf.

Supports **Claude** (Anthropic) and **ChatGPT** (OpenAI) as the LLM backend.

## Setup

```bash
npm install
cp .env.example .env   # add your API keys
npm run dev            # http://localhost:5173
```

`.env`:
```
VITE_ANTHROPIC_API_KEY=sk-ant-...
VITE_OPENAI_API_KEY=sk-...
```

## Workflow

```
┌─────────────────────────────────────────────────────────┐
│  1. INPUTS                                              │
│                                                         │
│  ┌─────────────────────┐   ┌─────────────────────────┐ │
│  │  base.md            │   │  Job description        │ │
│  │  (your resume)      │   │                         │ │
│  │                     │   │  Paste text             │ │
│  │  Paste text         │   │    or                   │ │
│  │    or               │   │  Fetch from URL ───────►│ │
│  │  Upload .md/.txt    │   │  (web search via LLM)   │ │
│  └─────────────────────┘   └─────────────────────────┘ │
└───────────────────────────┬─────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│  2. ANALYSE FIT                                         │
│                                                         │
│  LLM compares resume vs JD and outputs:                 │
│   • Role summary                                        │
│   • Fit score (Strong / Moderate / Partial)             │
│   • Strong matches  (JD requirement → your experience)  │
│   • Gaps or stretches                                   │
│   • ATS keywords to incorporate                         │
│   • Writing strategy                                    │
│                                                         │
│  ← Review and approve before continuing →               │
└───────────────────────────┬─────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│  3. WRITE RESUME                                        │
│                                                         │
│  LLM rewrites the resume using:                         │
│   • Only facts from base.md (no invention)              │
│   • ATS keywords from fit analysis                      │
│   • Strong action verbs, concrete outcomes              │
│   • JD-relevant bullets prioritised                     │
│                                                         │
│  Output is scanned for weasel words and flagged inline  │
│  ← Edit if needed, then convert →                       │
└───────────────────────────┬─────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│  4. LaTeX                                               │
│                                                         │
│  LLM converts plain text → Jake's Resume LaTeX template │
│                                                         │
│  [ Copy LaTeX ]  [ Open in Overleaf ↗ ]                 │
│                                                         │
│  "Open in Overleaf" creates a new project pre-filled    │
│  with your LaTeX — hit Recompile to get the PDF.        │
└─────────────────────────────────────────────────────────┘
```

## Content Rules

The LLM is instructed to:
- Never invent facts, metrics, or experience not present in `base.md`
- Incorporate ATS keywords only where they genuinely apply
- Use strong action verbs (built, reduced, shipped, automated…)
- Avoid weasel words — the UI flags any that slip through

## LLM Providers

| Feature | Claude | ChatGPT |
|---|---|---|
| Fit analysis | ✓ | ✓ |
| Write resume | ✓ | ✓ |
| LaTeX conversion | ✓ | ✓ |
| JD URL fetch | `web_search_20250305` tool | `gpt-4o-search-preview` |

Switch providers using the **Claude / ChatGPT** toggle in the top-right corner. Note: some JS-heavy job boards (LinkedIn, Workday) may not be fetchable via URL — paste the JD text directly in that case.
