import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { diffLines } from "diff";

const ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY ?? "";
const OPENAI_KEY = import.meta.env.VITE_OPENAI_API_KEY ?? "";

// Pricing per million tokens
const PRICING = {
  claude: { input: 3.0, output: 15.0 },   // claude-sonnet-4
  openai: { input: 2.5, output: 10.0 },   // gpt-4o
};

async function callClaude(messages, system, apiKey) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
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
  return {
    text: data.content.map((b) => b.text || "").join(""),
    inputTokens: data.usage?.input_tokens ?? 0,
    outputTokens: data.usage?.output_tokens ?? 0,
  };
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
  return {
    text: data.choices[0].message.content,
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
}

async function callLLM(messages, system, provider, claudeKey, openaiKey) {
  if (provider === "openai") return callGPT(messages, system, openaiKey);
  return callClaude(messages, system, claudeKey);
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

async function fetchJdFromUrl(url, provider, claudeKey, openaiKey) {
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
      "x-api-key": claudeKey,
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

function JdInput({ jobDesc, setJobDesc, provider, claudeKey, openaiKey }) {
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
      const text = await fetchJdFromUrl(url.trim(), provider, claudeKey, openaiKey);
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

function ApiKeyInput({ label, storageKey, envFallback, value, onChange, onClear }) {
  const [visible, setVisible] = useState(false);
  const isFromEnv = !localStorage.getItem(storageKey) && !!envFallback;

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "var(--color-text-secondary)", marginBottom: 4, display: "flex", justifyContent: "space-between" }}>
        <span>{label}</span>
        {isFromEnv && <span style={{ color: "var(--color-text-tertiary)", fontWeight: 400 }}>.env</span>}
      </div>
      <div style={{ display: "flex", gap: 4 }}>
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={isFromEnv ? "Using key from .env" : "Paste API key…"}
          style={{
            flex: 1, minWidth: 0,
            fontSize: 11, padding: "4px 7px",
            border: "1px solid var(--color-border-secondary)",
            borderRadius: 5, background: "var(--color-background-primary)",
            color: "var(--color-text-primary)", fontFamily: "var(--font-mono)",
          }}
        />
        <button
          onClick={() => setVisible(v => !v)}
          title={visible ? "Hide" : "Show"}
          style={{ fontSize: 11, padding: "4px 7px", border: "1px solid var(--color-border-secondary)", borderRadius: 5, background: "var(--color-background-primary)", cursor: "pointer", color: "var(--color-text-secondary)", whiteSpace: "nowrap" }}
        >
          {visible ? "Hide" : "Show"}
        </button>
        <button
          onClick={onClear}
          title="Clear stored key"
          style={{ fontSize: 11, padding: "4px 7px", border: "1px solid var(--color-border-secondary)", borderRadius: 5, background: "var(--color-background-primary)", cursor: "pointer", color: "var(--color-text-danger)", whiteSpace: "nowrap" }}
        >
          Clear
        </button>
      </div>
    </div>
  );
}

function DiffView({ oldText, newText, onClose }) {
  const hunks = diffLines(oldText, newText);
  let oldLine = 1;
  let newLine = 1;

  // Build rows with line numbers
  const rows = [];
  for (const part of hunks) {
    const lines = part.value.replace(/\n$/, "").split("\n");
    for (const line of lines) {
      if (part.added) {
        rows.push({ type: "add", old: null, new: newLine++, text: line });
      } else if (part.removed) {
        rows.push({ type: "remove", old: oldLine++, new: null, text: line });
      } else {
        rows.push({ type: "context", old: oldLine++, new: newLine++, text: line });
      }
    }
  }

  const added   = rows.filter(r => r.type === "add").length;
  const removed = rows.filter(r => r.type === "remove").length;

  const bg    = { add: "#0d2b0d", remove: "#2b0d0d", context: "transparent" };
  const color = { add: "#4ade80", remove: "#f87171", context: "var(--color-text-primary)" };
  const gutter = { add: "#1a4d1a", remove: "#4d1a1a", context: "var(--color-background-tertiary)" };
  const prefix = { add: "+", remove: "−", context: " " };

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Diff — base.md vs tailored</div>
          <span style={{ fontSize: 12, color: "#4ade80" }}>+{added}</span>
          <span style={{ fontSize: 12, color: "#f87171" }}>−{removed}</span>
        </div>
        <button style={{ fontSize: 12, background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)" }} onClick={onClose}>✕ Close</button>
      </div>
      <div style={{
        border: "1px solid var(--color-border-secondary)",
        borderRadius: 8, overflow: "hidden",
        fontSize: 12, fontFamily: "var(--font-mono)",
      }}>
        {/* Header bar */}
        <div style={{ background: "var(--color-background-tertiary)", padding: "6px 12px", fontSize: 11, color: "var(--color-text-tertiary)", borderBottom: "1px solid var(--color-border-secondary)", display: "flex", gap: 16 }}>
          <span>base.md</span>
          <span style={{ color: "var(--color-text-tertiary)" }}>→</span>
          <span>tailored resume</span>
        </div>
        <div style={{ overflowX: "auto", maxHeight: 560, overflowY: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} style={{ background: bg[row.type] }}>
                  {/* Old line number */}
                  <td style={{
                    width: 40, textAlign: "right", padding: "1px 8px",
                    color: "var(--color-text-tertiary)", userSelect: "none",
                    background: gutter[row.type], borderRight: "1px solid var(--color-border-secondary)",
                    fontSize: 11,
                  }}>
                    {row.old ?? ""}
                  </td>
                  {/* New line number */}
                  <td style={{
                    width: 40, textAlign: "right", padding: "1px 8px",
                    color: "var(--color-text-tertiary)", userSelect: "none",
                    background: gutter[row.type], borderRight: "1px solid var(--color-border-secondary)",
                    fontSize: 11,
                  }}>
                    {row.new ?? ""}
                  </td>
                  {/* Prefix */}
                  <td style={{
                    width: 20, textAlign: "center", padding: "1px 4px",
                    color: color[row.type], userSelect: "none",
                    background: gutter[row.type], borderRight: "1px solid var(--color-border-secondary)",
                  }}>
                    {prefix[row.type]}
                  </td>
                  {/* Content */}
                  <td style={{
                    padding: "1px 12px", color: color[row.type],
                    whiteSpace: "pre", lineHeight: 1.6,
                  }}>
                    {row.text}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function calcCost(u, providerKey) {
  const p = PRICING[providerKey];
  return (u.inputTokens / 1_000_000) * p.input + (u.outputTokens / 1_000_000) * p.output;
}

function UsagePanel({ usage }) {
  const claudeCost = calcCost(usage.claude, "claude");
  const openaiCost = calcCost(usage.openai, "openai");
  const totalCost  = claudeCost + openaiCost;
  const totalCalls = usage.claude.calls + usage.openai.calls;

  const divider = <div style={{ borderTop: "1px solid var(--color-border-tertiary)", margin: "8px 0" }} />;

  const providerBlock = (label, model, u, cost) => {
    if (u.calls === 0) return null;
    return (
      <div style={{ marginBottom: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 3 }}>
          <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
          <span style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}>${cost.toFixed(4)}</span>
        </div>
        <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginBottom: 2 }}>{model}</div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--color-text-secondary)" }}>
          <span>{u.calls} call{u.calls !== 1 ? "s" : ""}</span>
          <span>{(u.inputTokens + u.outputTokens).toLocaleString()} tok</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--color-text-tertiary)" }}>
          <span>↑ {u.inputTokens.toLocaleString()}</span>
          <span>↓ {u.outputTokens.toLocaleString()}</span>
        </div>
      </div>
    );
  };

  return (
    <div style={{
      background: "var(--color-background-secondary)",
      border: "1px solid var(--color-border-tertiary)",
      borderRadius: 8, padding: "12px 14px",
    }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--color-text-tertiary)", marginBottom: 10 }}>
        Usage
      </div>

      {totalCalls === 0 ? (
        <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>No calls yet</div>
      ) : (
        <>
          {providerBlock("Claude", "claude-sonnet-4", usage.claude, claudeCost)}
          {usage.claude.calls > 0 && usage.openai.calls > 0 && divider}
          {providerBlock("ChatGPT", "gpt-4o", usage.openai, openaiCost)}
          {divider}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 600 }}>
            <span>Total</span>
            <span>${totalCost.toFixed(4)}</span>
          </div>
          <div style={{ fontSize: 11, color: "var(--color-text-tertiary)", marginTop: 2 }}>
            {totalCalls} call{totalCalls !== 1 ? "s" : ""} this session
          </div>
        </>
      )}
    </div>
  );
}

export default function ResumeAgent() {
  const [baseMd, setBaseMdRaw] = useState(() => localStorage.getItem("baseMd") ?? "");
  function setBaseMd(val) { setBaseMdRaw(val); localStorage.setItem("baseMd", val); }
  const [jobDesc, setJobDesc] = useState("");
  const [fitAnalysis, setFitAnalysis] = useState("");
  const [plainText, setPlainText] = useState("");
  const [latex, setLatex] = useState("");
  const [activeStep, setActiveStep] = useState(0);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [provider, setProvider] = useState("claude");
  const [claudeKeyInput, setClaudeKeyInput] = useState(() => localStorage.getItem("claudeKey") ?? "");
  const [openaiKeyInput, setOpenaiKeyInput] = useState(() => localStorage.getItem("openaiKey") ?? "");
  const claudeKey = claudeKeyInput.trim() || ANTHROPIC_KEY;
  const openaiKey = openaiKeyInput.trim() || OPENAI_KEY;

  function saveClaudeKey(v) { setClaudeKeyInput(v); if (v.trim()) localStorage.setItem("claudeKey", v); else localStorage.removeItem("claudeKey"); }
  function saveOpenaiKey(v) { setOpenaiKeyInput(v); if (v.trim()) localStorage.setItem("openaiKey", v); else localStorage.removeItem("openaiKey"); }
  function clearClaudeKey() { setClaudeKeyInput(""); localStorage.removeItem("claudeKey"); }
  function clearOpenaiKey() { setOpenaiKeyInput(""); localStorage.removeItem("openaiKey"); }
  const emptyUsage = () => ({ inputTokens: 0, outputTokens: 0, calls: 0 });
  const [usage, setUsage] = useState({ claude: emptyUsage(), openai: emptyUsage() });
  const [showDiff, setShowDiff] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [rewriteInstructions, setRewriteInstructions] = useState("");
  const [originalStrategy, setOriginalStrategy] = useState("");

  function addUsage({ inputTokens, outputTokens }) {
    setUsage(u => ({
      ...u,
      [provider]: {
        inputTokens: u[provider].inputTokens + inputTokens,
        outputTokens: u[provider].outputTokens + outputTokens,
        calls: u[provider].calls + 1,
      },
    }));
  }

  async function analyse() {
    if (!baseMd.trim() || !jobDesc.trim()) {
      setError("Both inputs are required."); return;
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
        provider, claudeKey, openaiKey
      );
      addUsage(result);
      const strategyMatch = result.text.match(/###\s*Writing strategy\s*\n([\s\S]*?)(?=\n###|$)/i);
      const strategy = strategyMatch ? strategyMatch[1].trim() : "";
      const fitText = result.text.replace(/\n?###\s*Writing strategy[\s\S]*$/i, "").trim();
      setFitAnalysis(fitText);
      setOriginalStrategy(strategy);
      setRewriteInstructions(strategy);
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
    setPlainText(""); setLatex(""); setShowDiff(false);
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
${rewriteInstructions.trim() ? `\n## Rewrite instructions (follow these above all else):\n${rewriteInstructions.trim()}` : ""}
## Rules — follow all of these:

### Content integrity
- Every fact, role, company, date, and metric must come directly from the base resume
- Do not invent, extrapolate, or embellish any experience
- If a metric isn't in the base resume, do not add one
- This is MY resume — keep it experience-centered, not JD-centered

### ATS optimisation
- Rewrite bullet phrasing to naturally mirror the exact terminology and keywords from the job description where the underlying experience genuinely matches
- Prioritise keywords from the fit analysis's "matched skills" and "ATS keywords" sections — weave them into bullet wording, not just appended
- Section headings must use standard ATS-safe names (Experience, Skills, Education, Projects)
- Do not keyword-stuff or force keywords where the experience doesn't support it

### Rewriting — this is a rewrite, not a copy-paste
- Actively rephrase bullets to foreground the aspects most relevant to the JD
- If the base resume describes an outcome generically (e.g. "improved performance"), reframe it using the JD's vocabulary where accurate (e.g. "reduced API latency" if the JD cares about latency)
- Reorder bullets within a role to lead with the most JD-relevant accomplishments
- You may restructure sentence phrasing entirely as long as facts, numbers, and scope come from the base resume
- Combine or split bullets from the base resume if it makes the experience clearer or more impactful

### Writing quality — hard rules
- NEVER use these weasel words: leveraged, utilized, synergized, facilitated, spearheaded, pioneered, transformed, revolutionized, robust, scalable, innovative, cutting-edge, passionate, driven, dynamic, proactive, thought leader, various, several, multiple, significant, substantial, impactful, meaningful
- Lead every bullet with a strong action verb (built, reduced, shipped, designed, automated, analysed, etc.)
- Include data points and metrics wherever the base resume has them — do not omit numbers
- If no metric exists for a bullet, describe the concrete outcome or scope instead
- Keep bullets concise: one clear action + one clear result per bullet

### Structure
- Mirror the exact section order from base.md
- Do not add sections that don't exist in base.md

Output: complete plain-text resume only. No commentary, no preamble.`,
      }],
        "You are an expert resume writer. You actively rewrite bullets to match the job description's language and keywords — using only facts from the provided resume. You never invent experience or metrics. You write tight, ATS-optimised, data-driven bullets with no weasel words.",
        provider, claudeKey, openaiKey
      );
      addUsage(result);
      setPlainText(result.text);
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
        provider, claudeKey, openaiKey
      );
      addUsage(result);
      setLatex(result.text.replace(/```latex|```/g, "").trim());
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
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "20px 0 48px", display: "flex", gap: 24, alignItems: "flex-start" }}>
    <div style={{ flex: 1, minWidth: 0 }}>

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

<StepBar active={activeStep} />

      {/* Inputs */}
      <div style={S.card}>
        <BaseMdInput baseMd={baseMd} setBaseMd={setBaseMd} />
      </div>

      <div style={S.card}>
        <JdInput jobDesc={jobDesc} setJobDesc={setJobDesc} provider={provider} claudeKey={claudeKey} openaiKey={openaiKey} />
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
          <div className="fit-analysis-md" style={{
            padding: "14px 16px",
            background: "var(--color-background-info)",
            border: "1px solid var(--color-border-info)",
            borderRadius: 8, fontSize: 13,
            color: "var(--color-text-primary)",
            lineHeight: 1.75,
            marginBottom: 14,
          }}>
            <ReactMarkdown>{fitAnalysis}</ReactMarkdown>
          </div>

          {!plainText && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label style={S.label}>Rewrite instructions</label>
                {originalStrategy && rewriteInstructions !== originalStrategy && (
                  <button style={{ ...S.outlineBtn, fontSize: 11 }} onClick={() => setRewriteInstructions(originalStrategy)}>Reset to model suggestion</button>
                )}
              </div>
              <textarea
                style={{ ...S.textarea, minHeight: 80, marginBottom: 12 }}
                placeholder="e.g. Emphasize backend systems work, lead with the infra migration project, de-emphasize management experience."
                value={rewriteInstructions}
                onChange={e => setRewriteInstructions(e.target.value)}
              />
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <PrimaryBtn onClick={writeResume} disabled={activeStep === 2}>
                  Looks good — write resume
                </PrimaryBtn>
                <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
                  Edit instructions above before proceeding
                </span>
              </div>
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
              <button style={S.outlineBtn} onClick={() => setShowDiff(d => !d)}>
                {showDiff ? "Hide diff" : "See diff"}
              </button>
              <button style={S.outlineBtn} onClick={writeResume}>Rewrite</button>
            </div>
          </div>
          <WeaselHighlight text={plainText} />

          {showDiff && (
            <DiffView oldText={baseMd} newText={plainText} onClose={() => setShowDiff(false)} />
          )}

          <div style={{ marginTop: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <label style={S.label}>Rewrite instructions</label>
              {originalStrategy && rewriteInstructions !== originalStrategy && (
                <button style={{ ...S.outlineBtn, fontSize: 11 }} onClick={() => setRewriteInstructions(originalStrategy)}>Reset to model suggestion</button>
              )}
            </div>
            <textarea
              style={{ ...S.textarea, minHeight: 60 }}
              placeholder="e.g. Emphasize backend systems work, lead with the infra migration project."
              value={rewriteInstructions}
              onChange={e => setRewriteInstructions(e.target.value)}
            />
          </div>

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
          </div>
        </div>
      )}

      {status && (
        <p style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 12 }}>{status}</p>
      )}
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 220, flexShrink: 0 }}>
      <div style={{
        background: "var(--color-background-secondary)",
        border: "1px solid var(--color-border-tertiary)",
        borderRadius: 8, padding: "12px 14px",
        position: "sticky", top: 20,
      }}>
        <button
          onClick={() => setKeysOpen(o => !o)}
          style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "none", border: "none", padding: 0, cursor: "pointer", marginBottom: keysOpen ? 10 : 0 }}
        >
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--color-text-tertiary)" }}>API Keys</span>
          <span style={{ fontSize: 10, color: "var(--color-text-tertiary)" }}>{keysOpen ? "▲" : "▼"}</span>
        </button>
        {keysOpen && (
          <>
            <ApiKeyInput
              label="Anthropic"
              storageKey="claudeKey"
              envFallback={ANTHROPIC_KEY}
              value={claudeKeyInput}
              onChange={saveClaudeKey}
              onClear={clearClaudeKey}
            />
            <ApiKeyInput
              label="OpenAI"
              storageKey="openaiKey"
              envFallback={OPENAI_KEY}
              value={openaiKeyInput}
              onChange={saveOpenaiKey}
              onClear={clearOpenaiKey}
            />
          </>
        )}
      </div>
      <UsagePanel usage={usage} />
    </div>
    </div>
  );
}
