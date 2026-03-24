import { useState } from "react";

const ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY ?? "";
const OPENAI_KEY = import.meta.env.VITE_OPENAI_API_KEY ?? "";

async function callClaude(messages, system) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4000,
      system,
      messages,
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content.map((b) => b.text || "").join("");
}

async function callGPT(messages, system, apiKey) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o",
      max_tokens: 4000,
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.choices[0].message.content;
}

async function callLLM(messages, system, provider, openaiKey) {
  if (provider === "openai") return callGPT(messages, system, openaiKey);
  return callClaude(messages, system);
}

function openInOverleaf(latex) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "https://www.overleaf.com/docs";
  form.target = "_blank";
  const snip = document.createElement("input");
  snip.type = "hidden"; snip.name = "snip"; snip.value = latex;
  const name = document.createElement("input");
  name.type = "hidden"; name.name = "snip_name"; name.value = "resume.tex";
  form.append(snip, name);
  document.body.appendChild(form);
  form.submit();
  document.body.removeChild(form);
}

async function fetchJdFromUrl(url, provider, openaiKey) {
  const prompt = `Fetch the job description from this URL and return ONLY the raw job description text — the full role summary, responsibilities, requirements, and qualifications. No commentary, no formatting, no preamble.\n\nURL: ${url}`;

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-search-preview",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error.message);
    return data.choices[0].message.content.trim();
  }

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 3000,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content.map((b) => b.text || "").join("").trim();
}

const WEASEL_WORDS = [
  "leveraged","synergized","utilized","facilitated","spearheaded",
  "pioneered","transformed","revolutionized","robust","scalable",
  "innovative","cutting-edge","best-in-class","world-class",
  "passionate","driven","dynamic","proactive","thought leader",
  "guru","ninja","rockstar","wizard","various","several","multiple",
  "significant","substantial","impactful","meaningful","strong",
];

function highlightWeasels(text) {
  if (!text) return [];
  const lines = text.split("\n");
  return lines.map((line, li) => {
    let parts = [line];
    WEASEL_WORDS.forEach(w => {
      parts = parts.flatMap(p => {
        if (typeof p !== "string") return [p];
        const re = new RegExp(`\\b(${w})\\b`, "gi");
        const chunks = [];
        let last = 0, m;
        while ((m = re.exec(p)) !== null) {
          if (m.index > last) chunks.push(p.slice(last, m.index));
          chunks.push({ word: m[0], key: `${li}-${m.index}` });
          last = m.index + m[0].length;
        }
        if (last < p.length) chunks.push(p.slice(last));
        return chunks.length ? chunks : [p];
      });
    });
    return { parts, key: li };
  });
}

const S = {
  label: {
    display: "block", fontSize: 11, fontWeight: 500,
    letterSpacing: "0.06em", textTransform: "uppercase",
    color: "var(--color-text-secondary)", marginBottom: 6,
  },
  textarea: {
    width: "100%", padding: "10px 12px", fontSize: 13,
    fontFamily: "var(--font-mono)",
    borderRadius: 8, border: "1px solid var(--color-border-secondary)",
    background: "var(--color-background-secondary)",
    color: "var(--color-text-primary)",
    resize: "vertical", boxSizing: "border-box", lineHeight: 1.6,
  },
  input: {
    width: "100%", padding: "10px 12px", fontSize: 13,
    fontFamily: "var(--font-sans)",
    borderRadius: 8, border: "1px solid var(--color-border-secondary)",
    background: "var(--color-background-secondary)",
    color: "var(--color-text-primary)",
    boxSizing: "border-box", lineHeight: 1.6, outline: "none",
  },
  card: {
    border: "1px solid var(--color-border-tertiary)",
    borderRadius: 10, padding: "16px 18px", marginBottom: 14,
    background: "var(--color-background-secondary)",
  },
  sectionTitle: {
    fontSize: 11, fontWeight: 500, letterSpacing: "0.06em",
    textTransform: "uppercase", color: "var(--color-text-secondary)",
    marginBottom: 8,
  },
  outlineBtn: {
    padding: "7px 16px", borderRadius: 7,
    border: "1px solid var(--color-border-secondary)",
    background: "transparent", color: "var(--color-text-primary)",
    fontSize: 12, cursor: "pointer", whiteSpace: "nowrap",
  },
  tabBtn: (active) => ({
    padding: "5px 14px", borderRadius: 6, fontSize: 12,
    border: "1px solid var(--color-border-secondary)",
    cursor: "pointer", fontWeight: active ? 500 : 400,
    background: active ? "var(--color-text-primary)" : "transparent",
    color: active ? "var(--color-background-primary)" : "var(--color-text-secondary)",
    transition: "all 0.15s",
  }),
};

function PrimaryBtn({ onClick, disabled, children }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: "9px 22px", borderRadius: 8, border: "none",
      fontSize: 13, fontWeight: 500,
      cursor: disabled ? "not-allowed" : "pointer",
      background: disabled ? "var(--color-background-tertiary)" : "var(--color-text-primary)",
      color: disabled ? "var(--color-text-tertiary)" : "var(--color-background-primary)",
    }}>{children}</button>
  );
}

function StepBar({ active }) {
  const steps = ["Inputs", "Analyse fit", "Write resume", "LaTeX"];
  return (
    <div style={{ display: "flex", alignItems: "center", marginBottom: 24 }}>
      {steps.map((label, i) => {
        const done = active > i;
        const current = active === i && active > 0;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", flex: i < steps.length - 1 ? 1 : "none" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
              <div style={{
                width: 24, height: 24, borderRadius: "50%", fontSize: 11, fontWeight: 500,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: done || current ? "var(--color-text-info)" : "var(--color-background-tertiary)",
                color: done || current ? "#fff" : "var(--color-text-tertiary)",
                border: `1.5px solid ${done || current ? "var(--color-text-info)" : "var(--color-border-secondary)"}`,
                transition: "all 0.3s",
              }}>{i}</div>
              <span style={{ fontSize: 10, whiteSpace: "nowrap", color: done || current ? "var(--color-text-primary)" : "var(--color-text-tertiary)" }}>{label}</span>
            </div>
            {i < steps.length - 1 && (
              <div style={{ flex: 1, height: 1.5, margin: "0 6px", marginBottom: 14, transition: "background 0.4s", background: done ? "var(--color-text-info)" : "var(--color-border-secondary)" }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function WeaselHighlight({ text }) {
  const lines = highlightWeasels(text);
  const count = lines.reduce((acc, l) => acc + l.parts.filter(p => typeof p === "object").length, 0);
  return (
    <div>
      {count > 0 && (
        <div style={{ marginBottom: 8, fontSize: 12, color: "var(--color-text-warning)", display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--color-text-warning)", display: "inline-block" }} />
          {count} weasel word{count > 1 ? "s" : ""} flagged — consider replacing with data points
        </div>
      )}
      <div style={{
        ...S.textarea, minHeight: 320, whiteSpace: "pre-wrap",
        overflowY: "auto", display: "block", lineHeight: 1.7, fontSize: 13,
      }}>
        {lines.map(({ parts, key }) => (
          <div key={key}>
            {parts.map((p, pi) =>
              typeof p === "object"
                ? <mark key={p.key} style={{ background: "var(--color-background-warning)", color: "var(--color-text-warning)", borderRadius: 3, padding: "0 2px" }}>{p.word}</mark>
                : <span key={pi}>{p}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CopyBtn({ text, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  return (
    <button style={S.outlineBtn} onClick={() => {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }}>{copied ? "Copied!" : label}</button>
  );
}

function BaseMdInput({ baseMd, setBaseMd }) {
  const [mode, setMode] = useState("paste");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.match(/\.(md|txt|text)$/i)) {
      setFileError("Please upload a .md or .txt file."); return;
    }
    setFileError("");
    const reader = new FileReader();
    reader.onload = (ev) => { setBaseMd(ev.target.result); setFileName(file.name); };
    reader.readAsText(file);
    e.target.value = "";
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.name.match(/\.(md|txt|text)$/i)) {
      setFileError("Please drop a .md or .txt file."); return;
    }
    setFileError("");
    const reader = new FileReader();
    reader.onload = (ev) => { setBaseMd(ev.target.result); setFileName(file.name); };
    reader.readAsText(file);
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <label style={S.label}>base.md — your resume</label>
        <div style={{ display: "flex", gap: 6 }}>
          <button style={S.tabBtn(mode === "paste")} onClick={() => { setMode("paste"); setFileError(""); }}>Paste text</button>
          <button style={S.tabBtn(mode === "file")} onClick={() => { setMode("file"); setFileError(""); }}>Upload file</button>
        </div>
      </div>

      {mode === "file" && (
        <div
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => document.getElementById("base-md-file-input").click()}
          style={{
            border: "1.5px dashed var(--color-border-secondary)",
            borderRadius: 8, padding: "24px 16px", textAlign: "center",
            marginBottom: baseMd ? 10 : 0,
            background: "var(--color-background-tertiary)", cursor: "pointer",
          }}
        >
          <input id="base-md-file-input" type="file" accept=".md,.txt,.text"
            style={{ display: "none" }} onChange={handleFile} />
          {fileName ? (
            <div>
              <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 4 }}>{fileName}</div>
              <div style={{ fontSize: 12, color: "var(--color-text-success)" }}>Loaded — {baseMd.length} chars</div>
              <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 4 }}>Click or drop to replace</div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginBottom: 4 }}>Drop your .md or .txt file here</div>
              <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>or click to browse</div>
            </div>
          )}
        </div>
      )}

      {fileError && <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 8, marginTop: 6 }}>{fileError}</div>}

      {(mode === "paste" || baseMd) && (
        <textarea
          style={{ ...S.textarea, minHeight: mode === "file" && baseMd ? 80 : 160, marginTop: mode === "file" && baseMd ? 0 : 0 }}
          placeholder="Paste your full base resume here. This is the only source of truth — nothing will be added that isn't here."
          value={baseMd}
          onChange={e => { setBaseMd(e.target.value); setFileName(""); }}
        />
      )}
    </div>
  );
}

function JdInput({ jobDesc, setJobDesc, provider, openaiKey }) {
  const [mode, setMode] = useState("paste"); // "paste" | "url"
  const [url, setUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [fetched, setFetched] = useState(false);

  async function handleFetch() {
    if (!url.trim()) { setFetchError("Enter a URL first."); return; }
    if (!/^https?:\/\//i.test(url.trim())) { setFetchError("URL must start with http:// or https://"); return; }
    setFetching(true); setFetchError(""); setFetched(false); setJobDesc("");
    try {
      const text = await fetchJdFromUrl(url.trim(), provider, openaiKey);
      if (!text || text.length < 100) throw new Error("Could not extract enough content from that URL. Try pasting the text directly.");
      setJobDesc(text);
      setFetched(true);
    } catch (e) {
      setFetchError(e.message);
    } finally {
      setFetching(false);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <label style={S.label}>Job description</label>
        <div style={{ display: "flex", gap: 6 }}>
          <button style={S.tabBtn(mode === "paste")} onClick={() => { setMode("paste"); setFetchError(""); }}>Paste text</button>
          <button style={S.tabBtn(mode === "url")} onClick={() => { setMode("url"); setFetchError(""); }}>URL</button>
        </div>
      </div>

      {mode === "url" && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              style={S.input}
              type="url"
              placeholder="https://jobs.example.com/role/12345"
              value={url}
              onChange={e => { setUrl(e.target.value); setFetchError(""); setFetched(false); }}
              onKeyDown={e => e.key === "Enter" && handleFetch()}
            />
            <button
              style={{ ...S.outlineBtn, minWidth: 80 }}
              onClick={handleFetch}
              disabled={fetching}
            >
              {fetching ? "Fetching…" : "Fetch"}
            </button>
          </div>
          {fetchError && (
            <div style={{ marginTop: 6, fontSize: 12, color: "var(--color-text-danger)" }}>{fetchError}</div>
          )}
          {fetched && !fetchError && (
            <div style={{ marginTop: 6, fontSize: 12, color: "var(--color-text-success)", display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--color-text-success)", display: "inline-block" }} />
              Fetched — review below before continuing
            </div>
          )}
        </div>
      )}

      <textarea
        style={{ ...S.textarea, minHeight: mode === "url" && !jobDesc ? 60 : 140 }}
        placeholder={mode === "url"
          ? (jobDesc ? "" : "Job description will appear here after fetching. You can also edit it manually.")
          : "Paste the full job description here..."}
        value={jobDesc}
        onChange={e => { setJobDesc(e.target.value); setFetched(false); }}
      />
    </div>
  );
}

export default function ResumeAgent() {
  const [baseMd, setBaseMd] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [fitAnalysis, setFitAnalysis] = useState("");
  const [plainText, setPlainText] = useState("");
  const [latex, setLatex] = useState("");
  const [activeStep, setActiveStep] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [provider, setProvider] = useState("claude");
  const [openaiKey, setOpenaiKey] = useState(OPENAI_KEY);

  async function analyse() {
    if (!baseMd.trim() || !jobDesc.trim()) {
      setError("Both inputs are required."); return;
    }
    if (provider === "openai" && !openaiKey.trim()) {
      setError("Enter your OpenAI API key to use ChatGPT."); return;
    }
    setError(""); setFitAnalysis(""); setPlainText(""); setLatex("");
    setActiveStep(1);
    setStatus("Analysing fit between your experience and the job...");
    try {
      const result = await callLLM([{
        role: "user",
        content: `Compare my resume with this job description and produce a fit analysis.

## My resume (base.md):
${baseMd}

## Job description:
${jobDesc}

## Output format (use exactly these sections):

### Role summary
One sentence: what this role actually does day-to-day.

### Fit score
Rate overall fit as Strong / Moderate / Partial, with a one-line reason.

### Strong matches
List 3-5 concrete matches between my experience and the JD requirements.
For each: state the JD requirement, then cite the specific experience/metric from my resume that matches it.
Format: "JD requires X → I have Y [with metric if available]"

### Gaps or stretches
List any JD requirements I don't clearly cover. Be honest — don't invent coverage.
If a gap exists, note whether it's a dealbreaker or minor.

### ATS keywords to incorporate
List 8-12 exact keywords/phrases from the JD that are likely in their ATS filter.
Only include ones genuinely applicable to my background — don't pad.

### Writing strategy
2-3 sentences: how the resume should be framed given this fit — what to lead with, what to de-emphasise, what NOT to overstate.`,
      }],
        "You are a senior recruiter and career strategist. Provide an honest, precise fit analysis. Do not flatter. Point out real gaps. Use specific evidence from both documents.",
        provider, openaiKey
      );
      setFitAnalysis(result);
      setActiveStep(1);
      setStatus("");
    } catch (e) {
      setError("Error: " + e.message);
      setActiveStep(0);
    }
  }

  async function writeResume() {
    setActiveStep(2);
    setStatus("Writing tailored resume...");
    setPlainText(""); setLatex("");
    try {
      const result = await callLLM([{
        role: "user",
        content: `Write a tailored resume following strict rules.

## My base resume (source of truth — do not invent anything not here):
${baseMd}

## Job description:
${jobDesc}

## Fit analysis (use this to guide emphasis):
${fitAnalysis}

## Rules — follow all of these:

### Content integrity
- Every fact, role, company, date, and metric must come directly from the base resume
- Do not invent, extrapolate, or embellish any experience
- If a metric isn't in the base resume, do not add one
- This is MY resume — keep it experience-centered, not JD-centered

### ATS optimisation (light touch)
- Naturally incorporate the ATS keywords from the fit analysis where they genuinely apply
- Do not keyword-stuff or force keywords where they don't fit
- Section headings should use standard names (Experience, Skills, Education, Projects)

### Writing quality — hard rules
- NEVER use these weasel words: leveraged, utilized, synergized, facilitated, spearheaded, pioneered, transformed, revolutionized, robust, scalable, innovative, cutting-edge, passionate, driven, dynamic, proactive, thought leader, various, several, multiple, significant, substantial, impactful, meaningful
- Lead every bullet with a strong action verb (built, reduced, shipped, designed, automated, analysed, etc.)
- Include data points and metrics wherever the base resume has them — do not omit numbers
- If no metric exists for a bullet, describe the concrete outcome or scope instead
- Keep bullets concise: one clear action + one clear result per bullet

### Structure
- Mirror the exact section order from base.md
- Do not add sections that don't exist in base.md
- Reorder bullets within sections to put JD-relevant items first

Output: complete plain-text resume only. No commentary, no preamble.`,
      }],
        "You are a precise resume writer. You only use facts from the provided resume. You never invent experience. You write tight, data-driven bullets with no weasel words.",
        provider, openaiKey
      );
      setPlainText(result);
      setActiveStep(2);
      setStatus("");
    } catch (e) {
      setError("Error: " + e.message);
      setActiveStep(1);
    }
  }

  async function convertLatex() {
    setActiveStep(3);
    setStatus("Converting to LaTeX...");
    try {
      const result = await callLLM([{
        role: "user",
        content: `Convert this resume to a complete, compilable LaTeX document using Jake's Resume template (standard on Overleaf).

Resume:
${plainText}

Requirements:
- Use \\documentclass[letterpaper,11pt]{article} with standard Jake's Resume packages (latexsym, fullpage, titlesec, marvosym, color, verbatim, enumitem, hyperref, fancyhdr, babel, tabularx)
- Include all standard custom commands: \\resumeItem, \\resumeProjectHeading, \\resumeSubHeadingListStart/End, \\resumeItemListStart/End
- Match section order from the resume exactly
- Output ONLY raw LaTeX — no markdown fences, no explanation
- Start with \\documentclass

CRITICAL — Work experience entry format:
Each job must use a SINGLE-LINE layout with company name, job title, and date all on one line using this exact custom command:

\\newcommand{\\resumeSubheading}[3]{
  \\vspace{-2pt}\\item
  \\begin{tabular*}{0.97\\textwidth}[t]{l@{\\extracolsep{\\fill}}r}
    \\textbf{#1} $|$ \\textit{\\small #2} & \\small #3 \\\\
  \\end{tabular*}\\vspace{-7pt}
}

Usage: \\resumeSubheading{Company Name}{Job Title}{Start – End}

Example:
\\resumeSubheading{Acme Corp}{Senior Software Engineer}{Jan 2021 – Present}

Do NOT use a two-row tabular layout that puts company+date on one line and title on the next. Everything must be on a single line: Company | Title on the left, Date on the right.`,
      }],
        "You are a LaTeX expert. Convert resumes to clean, immediately compilable LaTeX. Output only raw LaTeX.",
        provider, openaiKey
      );
      setLatex(result.replace(/```latex|```/g, "").trim());
      setActiveStep(4);
      setStatus("Done.");
    } catch (e) {
      setError("Error: " + e.message);
      setActiveStep(2);
    }
  }

  function reset() {
    setActiveStep(0); setStatus(""); setError("");
    setFitAnalysis(""); setPlainText(""); setLatex("");
  }

  function newJob() {
    setJobDesc(""); setFitAnalysis(""); setPlainText(""); setLatex("");
    setActiveStep(0); setStatus(""); setError("");
  }

  return (
    <div style={{ maxWidth: 740, margin: "0 auto", padding: "20px 0 48px" }}>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 500, margin: "0 0 4px" }}>Resume agent</h2>
          <p style={{ fontSize: 13, color: "var(--color-text-secondary)", margin: 0 }}>
            Compares your base resume against the JD, shows fit analysis for approval, then writes a data-driven tailored version.
          </p>
        </div>
        <div style={{ display: "flex", gap: 6, flexShrink: 0, marginLeft: 16 }}>
          <button style={S.tabBtn(provider === "claude")} onClick={() => setProvider("claude")}>Claude</button>
          <button style={S.tabBtn(provider === "openai")} onClick={() => setProvider("openai")}>ChatGPT</button>
        </div>
      </div>

      {provider === "openai" && (
        <div style={{ ...S.card, marginBottom: 16 }}>
          <label style={S.label}>OpenAI API key</label>
          <input
            style={S.input}
            type="password"
            placeholder="sk-..."
            value={openaiKey}
            onChange={e => setOpenaiKey(e.target.value)}
          />
          <p style={{ fontSize: 11, color: "var(--color-text-tertiary)", margin: "6px 0 0" }}>
            Used only for the three pipeline steps. Job description URL fetching still uses Claude.
          </p>
        </div>
      )}

      <StepBar active={activeStep} />

      {/* Inputs */}
      <div style={S.card}>
        <BaseMdInput baseMd={baseMd} setBaseMd={setBaseMd} />
      </div>

      <div style={S.card}>
        <JdInput jobDesc={jobDesc} setJobDesc={setJobDesc} provider={provider} openaiKey={openaiKey} />
      </div>

      {error && (
        <div style={{ padding: "10px 14px", background: "var(--color-background-danger)", border: "1px solid var(--color-border-danger)", borderRadius: 8, fontSize: 13, color: "var(--color-text-danger)", marginBottom: 14 }}>
          {error}
        </div>
      )}

      {activeStep === 0 && (
        <PrimaryBtn onClick={analyse}>Analyse fit</PrimaryBtn>
      )}

      {/* Fit analysis */}
      {fitAnalysis && (
        <div style={{ marginTop: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={S.sectionTitle}>Fit analysis</div>
            <div style={{ display: "flex", gap: 8 }}>
              <CopyBtn text={fitAnalysis} />
              <button style={S.outlineBtn} onClick={analyse}>Re-analyse</button>
            </div>
          </div>
          <div style={{
            padding: "14px 16px",
            background: "var(--color-background-info)",
            border: "1px solid var(--color-border-info)",
            borderRadius: 8, fontSize: 13,
            color: "var(--color-text-primary)",
            whiteSpace: "pre-wrap", lineHeight: 1.75,
            marginBottom: 14,
          }}>
            {fitAnalysis}
          </div>

          {!plainText && (
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <PrimaryBtn onClick={writeResume} disabled={activeStep === 2}>
                Looks good — write resume
              </PrimaryBtn>
              <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
                Review the analysis above before proceeding
              </span>
            </div>
          )}
        </div>
      )}

      {/* Plain text */}
      {plainText && (
        <div style={{ marginTop: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={S.sectionTitle}>Plain text resume — review &amp; check weasel words</div>
            <div style={{ display: "flex", gap: 8 }}>
              <CopyBtn text={plainText} />
              <button style={S.outlineBtn} onClick={writeResume}>Rewrite</button>
            </div>
          </div>
          <WeaselHighlight text={plainText} />

          {!latex && (
            <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12 }}>
              <PrimaryBtn onClick={convertLatex} disabled={activeStep === 3}>
                Convert to LaTeX
              </PrimaryBtn>
              <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
                Make sure you're happy with the content first
              </span>
            </div>
          )}
        </div>
      )}

      {/* LaTeX */}
      {latex && (
        <div style={{ marginTop: 24 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <div style={S.sectionTitle}>LaTeX</div>
            <div style={{ display: "flex", gap: 8 }}>
              <CopyBtn text={latex} label="Copy LaTeX" />
              <button style={S.outlineBtn} onClick={convertLatex}>Reconvert</button>
              <button style={S.outlineBtn} onClick={() => openInOverleaf(latex)}>Open in Overleaf ↗</button>
            </div>
          </div>
          <textarea
            readOnly value={latex}
            style={{ ...S.textarea, minHeight: 400, fontSize: 12 }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
            <button style={S.outlineBtn} onClick={newJob}>New job description</button>
            <button style={{ ...S.outlineBtn, fontSize: 11 }} onClick={reset}>Start over</button>
          </div>
        </div>
      )}

      {status && (
        <p style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 12 }}>{status}</p>
      )}
    </div>
  );
}
