# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # start Vite dev server at http://localhost:5173
npm run build    # production build
npm run preview  # preview production build
```

## Architecture

Vite + React project. The entire application logic lives in `resume_agent_v5.jsx` (single component file). `src/main.jsx` just mounts it; `src/index.css` defines the CSS variables the component relies on.

**4-step workflow:**
1. **Inputs** — User uploads/pastes base resume (MD/TXT) and provides a job description (paste or URL fetch)
2. **Analyse fit** — LLM compares resume vs JD and returns a structured fit analysis
3. **Write resume** — LLM generates a tailored plain-text resume based on the analysis
4. **LaTeX** — LLM converts the plain-text resume to Jake's Resume LaTeX template; "Open in Overleaf" button POSTs it directly to Overleaf

**Key functions in `resume_agent_v5.jsx`:**
- `callClaude(messages, system)` — Anthropic API wrapper (`claude-sonnet-4-20250514`, 4000 tokens)
- `callGPT(messages, system, apiKey)` — OpenAI API wrapper (`gpt-4o`, 4000 tokens)
- `callLLM(messages, system, provider, openaiKey)` — routes to Claude or GPT based on selected provider
- `fetchJdFromUrl(url, provider, openaiKey)` — fetches JD from a URL; uses Claude's `web_search_20250305` tool or OpenAI's `gpt-4o-search-preview` depending on provider
- `openInOverleaf(latex)` — form-POSTs LaTeX to `https://www.overleaf.com/docs` in a new tab
- `highlightWeasels(text)` — client-side flagging of weak/filler words inline
- `analyse()`, `writeResume()`, `convertLatex()` — the three LLM-powered pipeline steps

## Provider Selection

Users can switch between **Claude** and **ChatGPT** via a toggle in the header. When ChatGPT is selected, an OpenAI API key input appears (pre-filled from env). All three pipeline steps and URL fetching use the selected provider.

## Environment Variables

Defined in `.env` (gitignored):
```
VITE_ANTHROPIC_API_KEY=sk-ant-...
VITE_OPENAI_API_KEY=sk-...
```

Read at module level in `resume_agent_v5.jsx` via `import.meta.env`. The Anthropic key is used directly in request headers; the OpenAI key pre-fills the UI input and is passed through to `callGPT`.

## Content Integrity Rules (enforced in prompts)

- No invented metrics — all facts must come from the user's base resume
- Light ATS keyword incorporation from the JD
- Strong action verbs and concrete outcomes preferred
- Weasel words are flagged for the user (defined in `WEASEL_WORDS` constant)
