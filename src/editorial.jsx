/* global React */
const { useState: useState2, useEffect: useEffect2, useRef: useRef2 } = React;

const WORKFLOWS_2 = window.OPENSOP_WORKFLOWS;
const STEP_TYPES_2 = window.OPENSOP_STEP_TYPES;
const RECIPES = window.OPENSOP_RECIPES || [];

function highlightYaml2(src) {
  return src
    .replace(/(#.*)$/gm, '<span class="ec-com">$1</span>')
    .replace(/^(\s*-?\s*)([a-zA-Z_][\w-]*)(\s*:)/gm, '$1<span class="ec-key">$2</span>$3')
    .replace(/(:\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '$1<span class="ec-str">$2</span>')
    .replace(/(:\s*)(true|false|null)\b/g, '$1<span class="ec-bool">$2</span>')
    .replace(/(:\s*)(\d+(?:\.\d+)?[a-z]*)\b/g, '$1<span class="ec-num">$2</span>');
}

function highlightJson(src) {
  return src
    .replace(/("(?:[^"\\]|\\.)*")(\s*:)/g, '<span class="ec-key">$1</span>$2')
    .replace(/:\s*("(?:[^"\\]|\\.)*")/g, ': <span class="ec-str">$1</span>')
    .replace(/:\s*(true|false|null)\b/g, ': <span class="ec-bool">$1</span>')
    .replace(/:\s*(\d+(?:\.\d+)?)\b/g, ': <span class="ec-num">$1</span>');
}

function useGitHubStars(repo) {
  const [count, setCount] = useState2(null);
  useEffect2(() => {
    const cacheKey = "gh-stars:" + repo;
    const ttl = 60 * 60 * 1000;
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached && typeof cached.n === "number" && Date.now() - cached.t < ttl) {
        setCount(cached.n);
        return;
      }
    } catch (e) {}
    fetch("https://api.github.com/repos/" + repo)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.stargazers_count === "number") {
          setCount(d.stargazers_count);
          try {
            localStorage.setItem(cacheKey, JSON.stringify({ n: d.stargazers_count, t: Date.now() }));
          } catch (e) {}
        }
      })
      .catch(() => {});
  }, [repo]);
  return count;
}

function formatStars(n) {
  if (n == null) return null;
  if (n < 1000) return String(n);
  if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return Math.round(n / 1000) + "k";
}

// Animated harness diagram with travelling tokens
function HarnessDiagram({ workflow }) {
  const canvasRef = useRef2(null);
  useEffect2(() => {
    const c = canvasRef.current; if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      const r = c.getBoundingClientRect();
      c.width = r.width * dpr; c.height = r.height * dpr;
    };
    resize(); window.addEventListener("resize", resize);
    const ctx = c.getContext("2d");
    let raf, t0;
    const sources = ["agent", "human", "cron", "webhook"];
    const sinks   = ["github", "stripe", "docusign", "postgres", "smtp", "slack"];
    const tokens = [];
    const spawn = () => {
      const fromSrc = Math.random() < 0.7;
      tokens.push({
        from: fromSrc ? "src" : "sink",
        idx: Math.floor(Math.random() * (fromSrc ? sources.length : sinks.length)),
        sinkIdx: Math.floor(Math.random() * sinks.length),
        srcIdx: Math.floor(Math.random() * sources.length),
        t: 0,
        speed: 0.45 + Math.random() * 0.4
      });
      if (tokens.length > 30) tokens.shift();
    };
    const interval = setInterval(spawn, 350);
    const draw = (now) => {
      if (!t0) t0 = now;
      const r = c.getBoundingClientRect();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      const W = r.width, H = r.height;
      const leftX = 90, midX = W / 2, rightX = W - 90;
      const srcY = (i) => 30 + i * ((H - 60) / (sources.length - 1));
      const sinkY = (i) => 30 + i * ((H - 60) / (sinks.length - 1));

      // edges
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(20, 16, 10, 0.08)";
      sources.forEach((_, i) => {
        ctx.beginPath();
        ctx.moveTo(leftX, srcY(i));
        ctx.bezierCurveTo(midX - 60, srcY(i), midX - 80, H/2, midX - 8, H/2);
        ctx.stroke();
      });
      sinks.forEach((_, i) => {
        ctx.beginPath();
        ctx.moveTo(midX + 8, H/2);
        ctx.bezierCurveTo(midX + 80, sinkY(i), midX + 60, sinkY(i), rightX, sinkY(i));
        ctx.stroke();
      });

      // tokens
      tokens.forEach((tok) => {
        tok.t += 0.012 * tok.speed;
        if (tok.t > 1.2) return;
        let x, y;
        if (tok.from === "src") {
          // src -> hub -> sink
          if (tok.t < 0.5) {
            const u = tok.t / 0.5;
            const sx = leftX, sy = srcY(tok.srcIdx);
            const ex = midX, ey = H/2;
            const cx1 = midX - 60, cx2 = midX - 80;
            x = bezier(u, sx, cx1, cx2, ex);
            y = bezier(u, sy, sy, H/2, ey);
          } else {
            const u = (tok.t - 0.5) / 0.5;
            const sx = midX, sy = H/2;
            const ex = rightX, ey = sinkY(tok.sinkIdx);
            const cx1 = midX + 80, cx2 = midX + 60;
            x = bezier(u, sx, cx1, cx2, ex);
            y = bezier(u, sy, ey, ey, ey);
          }
        } else {
          // sink response back to src
          const u = tok.t / 1.0;
          if (u < 0.5) {
            const v = u / 0.5;
            x = bezier(v, rightX, midX + 60, midX + 80, midX);
            y = bezier(v, sinkY(tok.idx), sinkY(tok.idx), H/2, H/2);
          } else {
            const v = (u - 0.5) / 0.5;
            x = bezier(v, midX, midX - 80, midX - 60, leftX);
            y = bezier(v, H/2, H/2, srcY(tok.srcIdx), srcY(tok.srcIdx));
          }
        }
        ctx.beginPath();
        ctx.fillStyle = tok.from === "src" ? "#d24c2a" : "#0a0a0a";
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); clearInterval(interval); window.removeEventListener("resize", resize); };
  }, [workflow.id]);

  function bezier(t, p0, p1, p2, p3) {
    const u = 1 - t;
    return u*u*u*p0 + 3*u*u*t*p1 + 3*u*t*t*p2 + t*t*t*p3;
  }

  return (
    <div className="ed-harness">
      <div className="ed-harness-col ed-harness-left">
        <div className="ed-harness-h">callers</div>
        {["agent", "human", "cron", "webhook"].map((s) => (
          <div className="ed-harness-pill" key={s}>{s}</div>
        ))}
      </div>
      <div className="ed-harness-mid">
        <canvas ref={canvasRef} className="ed-harness-canvas" />
        <div className="ed-harness-hub">
          <div className="ed-harness-hub-tag">opensop</div>
          <div className="ed-harness-hub-id">{workflow.id}</div>
          <div className="ed-harness-hub-v">v{(workflow.yaml.match(/version: "(.+?)"/) || [,"1.0"])[1]}</div>
          <div className="ed-harness-hub-trace">trace 0x9f3a4c</div>
        </div>
      </div>
      <div className="ed-harness-col ed-harness-right">
        <div className="ed-harness-h">systems</div>
        {["github", "stripe", "docusign", "postgres", "smtp", "slack"].map((s) => (
          <div className="ed-harness-pill" key={s}>{s}</div>
        ))}
      </div>
    </div>
  );
}

function ProcessRibbon({ workflow }) {
  const [t, setT] = useState2(0);
  const total = workflow.steps.reduce((m, s) => Math.max(m, s.ms + s.dur), 0) + 600;
  useEffect2(() => {
    let raf, start;
    const tick = (now) => {
      if (!start) start = now;
      setT(((now - start) % total));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [workflow.id, total]);

  return (
    <div className="ed-ribbon">
      {workflow.steps.map((s, i) => {
        const status = t < s.ms ? "pending" : t < s.ms + s.dur ? "running" : "done";
        const color = STEP_TYPES_2[s.type].color;
        return (
          <div className={`ed-ribbon-step ed-ribbon-${status}`} key={s.id}>
            <div className="ed-ribbon-num">{String(i + 1).padStart(2, "0")}</div>
            <div className="ed-ribbon-type" style={{ color }}>{STEP_TYPES_2[s.type].label}</div>
            <div className="ed-ribbon-name">{s.name}</div>
            <div className="ed-ribbon-bar"><div className="ed-ribbon-fill" style={{ width: status === "done" ? "100%" : status === "running" ? `${((t - s.ms) / s.dur) * 100}%` : "0%", background: color }} /></div>
          </div>
        );
      })}
    </div>
  );
}

const HERO_INSTALL_CMD = `# Install (bash 4+ and jq required; read the file before you run it)
curl -fsSL https://raw.githubusercontent.com/Chosen9115/opensop/main/cli/bin/opensop \\
  -o opensop && chmod +x opensop

# Turn a process you already run into an OpenSOP process
./opensop onboard`;

function HeroPaste() {
  const [copied, setCopied] = useState2(false);
  const onCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(HERO_INSTALL_CMD).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  return (
    <div className="ed-hero-paste">
      <div className="ed-paste-eb">
        <span className="ed-paste-arrow">&#9655;</span> Install the CLI -- one file, no server, no account
        <span className="ed-paste-hint">-- then opensop onboard</span>
      </div>
      <div className="ed-paste-body">
        <pre className="ed-paste-code">{HERO_INSTALL_CMD}</pre>
        <button className={`ed-paste-copy ${copied ? "is-copied" : ""}`} onClick={onCopy} aria-label="Copy install command">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

const HERO_BENCH_CMD = `opensop bench
# Runs the same task three ways and scores each arm.
# Task: extract action items from meeting notes.
# n=10 runs, 3 arms: skill / json-only / openSOP
# Add ANTHROPIC_API_KEY for a live run, or use --stub offline.`;

function HeroCli() {
  const [copied, setCopied] = useState2(false);
  const onCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText("opensop bench").then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  return (
    <div className="ed-hero-cli">
      <div className="ed-paste-eb">
        <span className="ed-paste-arrow">&#9655;</span> Run the 3-arm reliability benchmark yourself
        <span className="ed-paste-hint">-- opensop bench, ~minutes, your machine</span>
      </div>
      <div className="ed-paste-body">
        <pre className="ed-paste-code">{HERO_BENCH_CMD}</pre>
        <button className={`ed-paste-copy ${copied ? "is-copied" : ""}`} onClick={onCopy} aria-label="Copy bench command">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function RecipeCard({ recipe }) {
  const [copied, setCopied] = useState2(false);
  const onCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(recipe.pull).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  // Convert slug to display name: "daily-standup-notes" -> "Daily Standup Notes"
  const displayName = recipe.name
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <div className="ed-recipe-card">
      <div className="ed-recipe-head">
        <span className="ed-recipe-name">{displayName}</span>
        <span className="ed-recipe-v">v{recipe.version}</span>
      </div>
      <p className="ed-recipe-desc">{recipe.description}</p>
      <div className="ed-recipe-tags">
        {recipe.tags.map((tag) => (
          <span className="ed-recipe-tag" key={tag}>{tag}</span>
        ))}
        {recipe.needs_api_key ? (
          <span className="ed-recipe-badge" title="Has an llm step — set ANTHROPIC_API_KEY to run">needs API key</span>
        ) : null}
      </div>
      <div className="ed-recipe-pull">
        <code className="ed-recipe-cmd">{recipe.pull}</code>
        <button
          className={`ed-paste-copy ed-recipe-copy ${copied ? "is-copied" : ""}`}
          onClick={onCopy}
          aria-label={`Copy ${recipe.pull}`}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="ed-recipe-foot">
        <a
          href={recipe.github_url}
          target="_blank"
          rel="noopener noreferrer"
          className="ed-recipe-gh"
        >
          View on GitHub &rarr;
        </a>
      </div>
    </div>
  );
}

function EditorialPage({ tweaks, setTweak }) {
  const [wfId, setWfId] = useState2(tweaks.workflow);
  useEffect2(() => setWfId(tweaks.workflow), [tweaks.workflow]);
  const stars = useGitHubStars("Chosen9115/opensop");
  const starsLabel = formatStars(stars);
  const wf = WORKFLOWS_2.find((w) => w.id === wfId) || WORKFLOWS_2[0];

  const heroes = {
    yaml:    "yaml",
    harness: "harness",
    graph:   "graph"
  };
  const heroId = heroes[tweaks.hero] || "harness";

  return (
    <div className={`ed ed-${tweaks.density}`} data-screen-label="V2 Editorial">
      <header className="ed-nav">
        <div className="ed-nav-l">
          <span className="ed-logo">
            <svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" strokeWidth="1.4"/><path d="M5 11h12 M5 7h8 M5 15h6" stroke="currentColor" strokeWidth="1.4"/></svg>
            <span className="ed-logo-word">OpenSOP</span>
          </span>
        </div>
        <nav className="ed-nav-c">
          <a href="#problems">Problems</a>
          <a href="#for-you">Who it's for</a>
          <a href="#why-not">Why not X</a>
          <a href="#proof">Proof</a>
          <a href="#recipes">Recipes</a>
          <a href="https://github.com/Chosen9115/opensop/blob/main/SPEC.md" target="_blank" rel="noopener noreferrer">Spec v0.7</a>
          <a href="https://github.com/Chosen9115/opensop/tree/main/docs" target="_blank" rel="noopener noreferrer">Docs</a>
        </nav>
        <div className="ed-nav-r">
          <a className="ed-nav-link" href="#runtimes">CLI vs server</a>
          <a className="ed-nav-cta" href="https://github.com/Chosen9115/opensop" target="_blank" rel="noopener noreferrer">&#9733; Star{starsLabel ? " · " + starsLabel : ""}</a>
        </div>
      </header>

      {/* HERO */}
      <section className="ed-hero">
        <img
          className="ed-hero-illu"
          src="./assets/hero-illustration.jpg"
          alt=""
          width="1600"
          height="1066"
          loading="eager"
          decoding="async"
          aria-hidden="true"
        />
        <div className="ed-hero-eyebrow">
          <span className="ed-eb-num">No. 01</span>
          <span className="ed-eb-sep">/</span>
          <span>Process as Infrastructure for agentic processes</span>
          <span className="ed-eb-sep">/</span>
          <span>SPEC v0.7 · Apache 2.0</span>
        </div>
        <h1 className="ed-hero-h">
          Make your agents <span className="ed-italic">reliable</span>.
        </h1>
        <p className="ed-hero-sub">
          OpenSOP packages an agent's process as a <strong>file in your repo</strong> — same steps, same output contract, a receipt for every run. Version it, fork it, run it anywhere. One bash file, no server, no account.
        </p>
        <p className="ed-hero-sub">
          <strong>Docker did this for environments; OpenSOP does it for procedures.</strong> Docker pins the bits — OpenSOP pins the <strong>steps, the output schema, and the audit trail</strong>. And when a step can't meet its contract, the run <strong>stops and says so</strong> instead of improvising.
        </p>
        <div className="ed-hero-row">
          <a className="ed-btn ed-btn-dark" href="https://github.com/Chosen9115/opensop" target="_blank" rel="noopener noreferrer">&#9733; Standard + CLI on GitHub</a>
          <a className="ed-btn ed-btn-ghost" href="https://github.com/Chosen9115/opensop/blob/main/SPEC.md" target="_blank" rel="noopener noreferrer">Read spec v0.7 &rarr;</a>
          <span className="ed-hero-meta">
            <span className="ed-pulse" /> Apache 2.0 · local-first · pre-1.0
          </span>
        </div>

        <HeroPaste />
        <HeroCli />

        <div className="ed-hero-figure">
          <div className="ed-hero-fig-tabs">
            {[["harness","Process diagram"],["yaml","Process file"],["graph","Live run"]].map(([k,l]) => (
              <button key={k} className={`ed-fig-tab ${heroId===k?"is-on":""}`} onClick={() => setTweak("hero", k)}>{l}</button>
            ))}
          </div>
          <div className="ed-hero-fig-body">
            {heroId === "harness" && <HarnessDiagram workflow={wf} />}
            {heroId === "yaml" && (
              <div className="ed-yaml-pair">
                <div className="ed-yaml-pane">
                  <div className="ed-yaml-head">
                    <span>{wf.id}.sop.json</span>
                    <span className="ed-yaml-meta">v{(wf.json.match(/"version":\s*"(.+?)"/) || [,"1.0"])[1]}</span>
                  </div>
                  <pre className="ed-yaml-code" dangerouslySetInnerHTML={{ __html: highlightJson(wf.json) }} />
                </div>
                <div className="ed-yaml-pane">
                  <div className="ed-yaml-head">
                    <span>server endpoints (optional)</span>
                    <span className="ed-yaml-meta ed-live">when hosted</span>
                  </div>
                  <div className="ed-yaml-endpoints">
                    {wf.endpoints.map((e) => {
                      const [m, ...r] = e.split(/\s+/);
                      return (
                        <div className="ed-ep" key={e}>
                          <span className={`ed-ep-m ed-ep-${m.toLowerCase()}`}>{m}</span>
                          <span className="ed-ep-p">{r.join(" ")}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
            {heroId === "graph" && <ProcessRibbon workflow={wf} />}
          </div>
        </div>
      </section>

      {/* 3 PROBLEMS */}
      <section className="ed-section ed-section-why" id="problems">
        <div className="ed-sec-head">
          <span className="ed-sec-num">01</span>
          <h2 className="ed-sec-h">Three things are biting you.</h2>
          <p className="ed-sec-sub">You're building on agents. These problems don't go away by upgrading the model.</p>
        </div>
        <div className="ed-why-scene">
          <div className="ed-why-col">
            <h3>Reliability.</h3>
            <p>The demo worked. The 400th run gave a different answer, a different shape, or a confident lie. You can't put your name on output that changes every run.</p>
            <p><strong>OpenSOP's answer:</strong> A process declares its steps; each declares what it requires and returns; outputs validate against a schema. When a step can't meet its contract, the runtime <strong>stops</strong> — it never asks the LLM to launder the gap. Prove the gain yourself: <code>opensop bench</code>.</p>
          </div>
          <div className="ed-why-col">
            <h3>Portability.</h3>
            <p>The "skill" is trapped in a prompt and a specific setup. Move it and you rebuild everything. It isn't a file you can ship.</p>
            <p><strong>OpenSOP's answer:</strong> It's a <strong>plain file in your repo.</strong> Nothing to export, nothing to migrate — <strong>git is the versioning.</strong> Fork it, ship it in a commit. Runs on the local CLI with no account; the server is optional.</p>
          </div>
          <div className="ed-why-col">
            <h3>Auditability.</h3>
            <p>An agent did something wrong in production and there's no trace of which step. No receipts, no way to prove what happened.</p>
            <p><strong>OpenSOP's answer:</strong> Every run writes <strong>append-only receipts</strong> (<code>manifest.json</code> / <code>audit.jsonl</code> / <code>context.json</code>) to your repo — not another dashboard. <code>opensop ps</code> and <code>opensop watch</code> show what's running, scheduled, and last-status, in your terminal.</p>
          </div>
        </div>
        <p className="ed-sample-meta" style={{ marginTop: "1.5rem" }}>
          OpenSOP fixes the <em>procedure</em>, the <em>output contract</em>, and the <em>audit trail</em> — not the laws of nondeterminism. An LLM step still calls a model; what changes is that its output must conform, the step stops if it can't, and every run leaves a receipt.
        </p>
      </section>

      {/* 3 AVATARS */}
      <section className="ed-section ed-section-worker" id="for-you">
        <div className="ed-sec-head">
          <span className="ed-sec-num">02</span>
          <h2 className="ed-sec-h">Who it's for.</h2>
          <p className="ed-sec-sub">Three scenarios where the problems above become expensive.</p>
        </div>
        <div className="ed-three">
          <div className="ed-three-col">
            <h3>You sell agents.</h3>
            <p>Your customers don't churn because your agent is dumb — they churn because it's <em>unreliable</em>: it worked in the demo and drifted in production, and one day an ops lead pasted the wrong output into a shared channel.</p>
            <p>Ship processes that are reproducible and auditable, and that <strong>stop instead of lying</strong> when a step can't meet its contract.</p>
            <p><strong>Prove reliability before you ship: <code>opensop bench</code>.</strong></p>
          </div>
          <div className="ed-three-col">
            <h3>You run an AI-transformation practice.</h3>
            <p>You take a client's messy skill and make it real. <code>opensop onboard</code> it, <code>opensop bench</code> it, and hand the client a <strong>before/after reliability report</strong> you can invoice against.</p>
            <p>What you leave behind is a <strong>file the client owns</strong> — a process in their repo that survives your handoff — not a prompt that rots after you're gone.</p>
          </div>
          <div className="ed-three-col">
            <h3>You're a CTO or AI director already running agents.</h3>
            <p>It's 2am, an agent misfired in prod, and there's no trace of which step. OpenSOP <strong>wraps what you already run</strong> — it's a format + contract, not another orchestrator or dashboard to migrate to.</p>
            <p>Receipts land in your repo. <code>opensop onboard</code> an existing skill and bench it in ~10 minutes. One auditable file, checksum-verified install, no daemon.</p>
          </div>
        </div>
      </section>

      {/* WHY NOT X */}
      <section className="ed-section ed-section-vs" id="why-not">
        <div className="ed-sec-head">
          <span className="ed-sec-num">03</span>
          <h2 className="ed-sec-h">Why not X / how it fits.</h2>
          <p className="ed-sec-sub">OpenSOP is a <strong>format + a contract + receipts</strong> — not an orchestrator, not a canvas, not a SaaS. It <strong>wraps</strong> what you already have.</p>
        </div>

        <div className="ed-three">
          <div className="ed-three-col">
            <h3>vs LangGraph / CrewAI / AutoGen</h3>
            <p>Those decide <em>how an agent thinks</em>. OpenSOP defines <em>what a process is allowed to do</em> — typed steps, an output contract, receipts — and <strong>wraps</strong> your agent or orchestrator. It doesn't replace it.</p>
          </div>
          <div className="ed-three-col">
            <h3>vs n8n / Zapier</h3>
            <p>Those wire SaaS together in a canvas. OpenSOP is the <em>contract for the process itself</em>, versioned in your repo, run by your agents.</p>
          </div>
          <div className="ed-three-col">
            <h3>vs a dashboard</h3>
            <p>Langfuse and similar tools observe calls in their own UI. With OpenSOP, the receipt lives in your repo — <code>opensop ps</code> and <code>opensop watch</code> read it in your terminal.</p>
          </div>
        </div>

        <div className="ed-vs-eb" style={{ marginTop: "64px" }}>Common objections</div>
        <div className="ed-three">
          <div className="ed-three-col">
            <h3>"My agents already work."</h3>
            <p>Great — <code>opensop onboard</code> one and <code>opensop bench</code> it. If it's already reliable, you lose ten minutes; if it isn't, you found out before your customer did.</p>
          </div>
          <div className="ed-three-col">
            <h3>"curl-installed bash in my stack?"</h3>
            <p>It's one file you can read before you run it (that's the point), checksum-verified on install and upgrade, no daemon, no account. See <a href="https://github.com/Chosen9115/opensop/blob/main/cli/README.md" target="_blank" rel="noopener noreferrer">install verification</a>.</p>
          </div>
          <div className="ed-three-col">
            <h3>Standard or one repo?</h3>
            <p>Pre-1.0, but the spec is open (<a href="https://github.com/Chosen9115/opensop/blob/main/SPEC.md" target="_blank" rel="noopener noreferrer">SPEC v0.7</a>, Apache-2.0) and a <code>.sop.json</code> is a plain file. Worst case: you keep the file and drop the tool.</p>
          </div>
        </div>
      </section>

      {/* PROOF: 3-ARM BENCH */}
      <section className="ed-section ed-section-sample" id="proof">
        <div className="ed-sec-head">
          <span className="ed-sec-num">04</span>
          <h2 className="ed-sec-h">Proof: run it yourself.</h2>
          <p className="ed-sec-sub">
            <code>opensop bench</code> runs the same task three ways and scores it. Task: <em>extract the action items from a set of meeting notes.</em> Three arms, <strong>n=10 runs each, on Claude Haiku and Sonnet</strong>:
          </p>
        </div>

        <div className="ed-three">
          <div className="ed-three-col">
            <strong>skill</strong>
            <p>The naive prompt a person writes: "extract all action items… list what you found."</p>
          </div>
          <div className="ed-three-col">
            <strong>json-only</strong>
            <p>The same ask, but demanding JSON with the schema in the prompt. Isolates <em>format</em> from <em>scope</em>.</p>
          </div>
          <div className="ed-three-col">
            <strong>openSOP</strong>
            <p>The encoded process: JSON schema <strong>+ an explicit scope rule</strong> + field rules.</p>
          </div>
        </div>

        <div className="ed-sample-wrap">
          <table className="ed-sample-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Arm</th>
                <th>Recall (found 3 real)</th>
                <th>Valid JSON</th>
                <th>Exact &amp; usable</th>
                <th>Phantom items</th>
                <th>Median time</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Haiku</td>
                <td>skill</td>
                <td>3/3</td>
                <td>0/10</td>
                <td>0/10</td>
                <td>+4</td>
                <td>2.69 s</td>
              </tr>
              <tr>
                <td>Haiku</td>
                <td>json-only</td>
                <td>3/3</td>
                <td>10/10</td>
                <td>0/10</td>
                <td>+4</td>
                <td>2.51 s</td>
              </tr>
              <tr>
                <td><strong>Haiku</strong></td>
                <td><strong>openSOP</strong></td>
                <td><strong>3/3</strong></td>
                <td><strong>10/10</strong></td>
                <td><strong>10/10</strong></td>
                <td><strong>+0</strong></td>
                <td><strong>1.56 s</strong></td>
              </tr>
              <tr>
                <td>Sonnet</td>
                <td>skill</td>
                <td>3/3</td>
                <td>0/10</td>
                <td>0/10</td>
                <td>+5</td>
                <td>5.49 s</td>
              </tr>
              <tr>
                <td>Sonnet</td>
                <td>json-only</td>
                <td>3/3</td>
                <td>10/10</td>
                <td>0/10</td>
                <td>+3</td>
                <td>3.85 s</td>
              </tr>
              <tr>
                <td><strong>Sonnet</strong></td>
                <td><strong>openSOP</strong></td>
                <td><strong>3/3</strong></td>
                <td><strong>10/10</strong></td>
                <td><strong>10/10</strong></td>
                <td><strong>+0</strong></td>
                <td><strong>2.68 s</strong></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="ed-why-scene" style={{ marginTop: "2rem" }}>
          <div className="ed-why-col">
            <h3>Read it honestly.</h3>
            <p><strong>Recall is 3/3 in every arm.</strong> The model is <em>not</em> the problem — it always finds the three real action items. This isn't a strawman where the naive prompt "can't read."</p>
            <p><strong>The failure is scope-creep.</strong> Every naive run inflates 3 real items into 6-8 by promoting informal commitments — a <em>different set every run</em>.</p>
          </div>
          <div className="ed-why-col">
            <h3>The control that matters.</h3>
            <p>The <strong>json-only arm</strong> is the point: asking for JSON gives 10/10 valid structure and <strong>still 0/10 exact</strong> — it keeps inventing 3-5 phantom items. <strong>Format alone doesn't buy reliability.</strong> Only the encoded scope rule does.</p>
            <p>openSOP: 10/10 exact, zero phantoms, ~2x faster. Its schema-constrained output was <strong>byte-identical across all 10 runs</strong> in this benchmark — a measured result on this task, not a promise about every LLM step.</p>
          </div>
          <div className="ed-why-col">
            <h3>One failing vs. one passing output.</h3>
            <p style={{ fontSize: "0.75rem", opacity: 0.7, marginBottom: "0.3rem" }}>skill (naive) — prose, 6 items, different set next run:</p>
            <pre className="ed-yaml-code" style={{ fontSize: "0.7rem", marginBottom: "0.75rem" }}>{`Action Items
1. Bob -- Fix CSV export race condition before 2026-08-12.
2. Carol -- Complete accessibility audit by 2026-08-15.
3. Dave -- Write integration tests by 2026-08-14.
4. Bob -- File planning ticket for data-grid sprint.
5. Alice -- Follow up on batch-import escalations.
6. Alice -- Raise staging reliability as P1.`}</pre>
            <p style={{ fontSize: "0.75rem", opacity: 0.7, marginBottom: "0.3rem" }}>openSOP -- exactly the three, structured, identical every run:</p>
            <pre className="ed-yaml-code" style={{ fontSize: "0.7rem" }} dangerouslySetInnerHTML={{ __html: highlightJson('{"action_items":[\n  {"owner":"Bob","task":"Fix CSV export race condition"},\n  {"owner":"Carol","task":"Complete accessibility audit"},\n  {"owner":"Dave","task":"Write integration tests"}]}') }} />
          </div>
        </div>

        <p className="ed-sample-meta">n=10 is a demo sample, not a statistical claim — the point is the shape. Same model. Same notes. <strong>Reliability 0 to 10/10.</strong></p>

        <figure className="ed-demo-figure">
          <video
            className="ed-demo-video"
            controls
            preload="metadata"
            playsInline
            width="100%"
            aria-label="Terminal recording of opensop bench: the same action-item task run three ways (skill, json-only, openSOP), replaying the measured 3-arm comparison."
          >
            <source src="assets/media/bench-comparison.mp4" type="video/mp4" />
            Your browser can&rsquo;t play the recording — <a href="https://github.com/Chosen9115/opensop/tree/main/cli/bench/demo" target="_blank" rel="noopener noreferrer">watch it in cli/bench/demo/</a>.
          </video>
          <figcaption className="ed-sample-meta">
            The 3-arm comparison, recorded (press play) — replayed from the <strong>real measured runs</strong>, no live API calls. Regenerate it yourself: <code>make demo</code> in <a href="https://github.com/Chosen9115/opensop/tree/main/cli/bench/demo" target="_blank" rel="noopener noreferrer">cli/bench/demo/</a>.
          </figcaption>
          <details className="ed-demo-transcript">
            <summary>Text transcript of the recording</summary>
            <p><strong>Setup.</strong> Same model (Claude Haiku), same meeting-notes fixture, same task. 10 runs per arm; every output below is replayed from a real measured run, not simulated. The three <em>real</em> action items in the notes&rsquo; ACTION ITEMS section are: (1) Bob Navarro — fix the CSV export race condition; (2) Carol Singh — complete the WCAG 2.1 AA accessibility audit; (3) Dave Wu — write integration tests for payments-flow edge cases.</p>

            <p><strong>Act 1 — skill-only (naive prompt).</strong> Prompt (abbreviated from <code>cli/bench/prompts/raw.txt</code>): &ldquo;Read the following meeting notes and extract all action items. For each action item, identify the person responsible (owner) and what they need to do (task). … List the action items you found.&rdquo; Run 3&times;, recorded from 10 measured haiku runs:</p>
            <ul>
              <li><strong>Run 1/3 · 2.85s — 6 items.</strong> Items 1–3 are the three real items above. Phantom items 4–6 (not in the ACTION ITEMS section): Alice Chen — raise staging environment as P1 in infrastructure backlog; Bob Navarro — file a planning ticket for the data-grid library upgrade; Alice Chen — follow up with customers on batch-import escalations.</li>
              <li><strong>Run 2/3 · 2.96s — 8 items.</strong> Real items, reworded with invented dates: (1) Bob Navarro — fix the CSV export race condition before August 12; (2) Carol Singh — complete the WCAG 2.1 AA accessibility audit by August 15; (3) Dave Wu — write additional integration tests for payments-flow. 5 phantom items: Alice Chen — raise the staging environment reliability as a P1 issue; Bob Navarro — file a ticket for the data-grid library upgrade sprint; Carol Singh — review the UX flow for batch-import edge cases; Alice Chen — follow up with the two customers on escalations; Carol Chen — review PRs within 24 hours going forward.</li>
              <li><strong>Run 3/3 · 2.69s — 7 items.</strong> Items 1–3 real. 4 phantom items: Alice Chen — follow up with escalation customers; Alice Chen — raise staging P1 in infrastructure backlog; Bob Navarro — file data-grid upgrade ticket; Carol Singh — review batch-import UX flow.</li>
            </ul>
            <p>Three runs → three different answers, unstructured prose, inventing 3–5 phantom action items each time. (The json-only variant returns valid JSON 10/10 but is still 0/10 exact — format alone doesn&rsquo;t fix scope.)</p>

            <p><strong>Act 2 — openSOP.</strong> Process: <code>cli/bench/processes/extract-action-items.sop.json</code>; key additions are a scope rule (ACTION ITEMS heading only) plus a strict JSON schema. Command: <code>opensop run extract-action-items.sop.json</code>. Run 3&times;, recorded from 10 measured haiku runs — Run 1 (1.56s), Run 2 (1.49s), Run 3 (1.63s) each return byte-identical JSON:</p>
            <pre className="ed-demo-transcript-pre">{`{"action_items":[
  {"owner":"Bob Navarro","task":"Fix the CSV export race condition"},
  {"owner":"Carol Singh","task":"Complete the WCAG 2.1 AA accessibility audit"},
  {"owner":"Dave Wu","task":"Write integration tests for payments-flow edge cases"}
]}`}</pre>
            <p>Three runs → identical, valid JSON, exactly the three real items, zero phantoms.</p>

            <p><strong>Act 3 — scoreboard</strong>, from the 60-run <code>opensop bench</code> (3 arms &times; 2 models &times; 10):</p>
            <table className="ed-demo-transcript-table">
              <thead>
                <tr><th scope="col">Metric</th><th scope="col">skill</th><th scope="col">json-only</th><th scope="col">openSOP</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">Reliability (exact)</th><td>0/10</td><td>0/10</td><td>10/10</td></tr>
                <tr><th scope="row">Recall (3 real)</th><td>3/3</td><td>3/3</td><td>3/3</td></tr>
                <tr><th scope="row">Phantom items</th><td>+4 median</td><td>+4 median</td><td>+0</td></tr>
                <tr><th scope="row">Valid JSON</th><td>0/10</td><td>10/10</td><td>10/10</td></tr>
                <tr><th scope="row">Output tokens &asymp;</th><td>~174</td><td>~190</td><td>~69 (2.5&times; fewer)</td></tr>
                <tr><th scope="row">Speed (median)</th><td>2.69s</td><td>2.51s</td><td>1.56s (1.7&times; faster)</td></tr>
                <tr><th scope="row">Consistent on</th><td>Haiku+Sonnet</td><td>Haiku+Sonnet</td><td>Haiku+Sonnet</td></tr>
              </tbody>
            </table>
            <p>Scoreboard notes shown on screen: recall is 3/3 in every arm — the model always finds the real items; the failure is scope-creep, where naive prompts promote informal commitments to action items; json-only proves format alone doesn&rsquo;t fix it — only the encoded scope rule does.</p>
            <p>Closing card: &ldquo;A process is a file. Declare it, run it, get the same result every time. — OpenSOP&rdquo; (opensop.ai · github.com/Chosen9115/opensop).</p>
          </details>
        </figure>

        <p className="ed-sample-meta">Run it on your machine — <code>opensop bench</code> (add <code>ANTHROPIC_API_KEY</code> for a live run, or <code>--stub</code> offline). Full numbers in <a href="https://github.com/Chosen9115/opensop/tree/main/cli/bench" target="_blank" rel="noopener noreferrer">cli/bench/</a>.</p>
      </section>

      {/* A PROCESS IS A FILE */}
      <section className="ed-section ed-section-worker" id="workflows">
        <div className="ed-sec-head">
          <span className="ed-sec-num">05</span>
          <h2 className="ed-sec-h">A process is a file.</h2>
          <p className="ed-sec-sub">One model, two serializations (SPEC v0.7). The <code>.sop.json</code> is the local format the CLI runs; <code>.sop.yaml</code> is what a server registers. The gate below is the mechanical guarantee that "the agent can't launder missing data."</p>
        </div>

        <pre className="ed-api-block">{`opensop: "0.7"
process:
  name: morning-briefing
  version: "1.0"
  inputs:
    - { name: date, type: string, format: date, required: true }
  steps:
    - id: fetch-calendar
      type: automated
      run: ./scripts/fetch-calendar.sh
      outputs:
        - { name: success, type: boolean }
        - { name: events,  type: object  }

    - id: synthesize
      type: llm
      model: claude-haiku-4-5
      # The gate: if fetch returned success:false, the LLM is never asked.
      condition: "steps.fetch-calendar.outputs.success == true"
      expected_output_schema: { brief: string }
      prompt: "Synthesize a 200-word brief from these sources..."
      outputs:
        - { name: brief, type: string }`}</pre>

        <p className="ed-sample-meta" style={{ marginTop: "1rem" }}>If Calendar times out, the run stops at the gate. It does <strong>not</strong> hand the LLM a blank calendar and let it say <em>"your schedule looks clear this morning."</em> You get back exactly what was collected — with a receipt.</p>

        <div className="ed-wf-pills" style={{ marginTop: "2rem" }}>
          {WORKFLOWS_2.map((w) => (
            <button key={w.id}
                    className={`ed-wf-pill ${wfId === w.id ? "is-on" : ""}`}
                    onClick={() => { setWfId(w.id); setTweak("workflow", w.id); }}>
              {w.name}
            </button>
          ))}
        </div>

        <div className="ed-wf-stats-grid">
          <div><span>runs</span><b>{wf.runs}</b></div>
          <div><span>p50</span><b>{wf.p50}</b></div>
          <div><span>success</span><b>{wf.success}</b></div>
          <div><span>server endpoints (optional)</span><b>{wf.endpoints.length}</b></div>
          <div><span>steps</span><b>{wf.steps.length}</b></div>
        </div>

        <p className="ed-wf-blurb-2">{wf.blurb}</p>

        <ProcessRibbon workflow={wf} />

        <div className="ed-yaml-pair ed-yaml-pair-block">
          <div className="ed-yaml-pane">
            <div className="ed-yaml-head">
              <span>{wf.id}.sop.json</span>
              <span className="ed-yaml-meta">v{(wf.json.match(/"version":\s*"(.+?)"/) || [,"1.0"])[1]}</span>
            </div>
            <pre className="ed-yaml-code" dangerouslySetInnerHTML={{ __html: highlightJson(wf.json) }} />
          </div>
          <div className="ed-yaml-pane">
            <div className="ed-yaml-head">
              <span>server endpoints (when hosted)</span>
              <span className="ed-yaml-meta ed-live">optional</span>
            </div>
            <div className="ed-yaml-endpoints">
              {wf.endpoints.map((e) => {
                const [m, ...r] = e.split(/\s+/);
                return (
                  <div className="ed-ep" key={e}>
                    <span className={`ed-ep-m ed-ep-${m.toLowerCase()}`}>{m}</span>
                    <span className="ed-ep-p">{r.join(" ")}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* AUDIT / LEDGER */}
      <section className="ed-section ed-section-ledger" id="audit">
        <div className="ed-sec-head">
          <span className="ed-sec-num">06</span>
          <h2 className="ed-sec-h">Audit, diff, replay.</h2>
          <p className="ed-sec-sub">Every run writes append-only receipts to your repo — not a third-party dashboard. <code>opensop ps</code> and <code>opensop watch</code> show status in your terminal. <code>opensop heal &lt;run_id&gt;</code> turns a failed step into an agent-actionable fix prompt. <code>opensop show &lt;run_id&gt;</code> shows the full receipt.</p>
        </div>
        <div className="ed-ledger">
          <div className="ed-ledger-head">
            <span>instance_id</span><span>v</span><span>status</span><span>at_step</span><span>duration</span><span>actor</span><span></span>
          </div>
          {[
            ["i_9f3a4c", "v1.4", "running",    "step.review",     "+02m 14s", "agent"],
            ["i_8b21de", "v1.4", "completed",  "--",              "+04m 12s", "human"],
            ["i_7c10aa", "v1.3", "completed",  "--",              "+05m 31s", "agent"],
            ["i_6a09c1", "v1.3", "escalated",  "step.compliance", "+03m 02s", "human"],
            ["i_5d99a0", "v1.2", "completed",  "--",              "+06m 48s", "agent"],
            ["i_4e8801", "v1.2", "failed",     "step.verify",     "+01m 09s", "system"]
          ].map((r) => (
            <div className="ed-ledger-row" key={r[0]}>
              <span className="ed-ledger-id">{r[0]}</span>
              <span className="ed-ledger-v">{r[1]}</span>
              <span className={`ed-ledger-st ed-ledger-${r[2]}`}>{r[2]}</span>
              <span className="ed-ledger-stp">{r[3]}</span>
              <span className="ed-ledger-dur">{r[4]}</span>
              <span className="ed-ledger-actor">{r[5]}</span>
              <span className="ed-ledger-replay">&#8635; replay on v1.4</span>
            </div>
          ))}
        </div>

        <div className="ed-diff">
          <div className="ed-diff-pane ed-diff-old">
            <div className="ed-diff-h">v1.2</div>
            <pre>{`steps:
  - id: review
    type: judgment
    judgment:
      confidence_threshold: 0.85
      escalation: manual
    retry: { max: 2 }

success: 91.4%`}</pre>
          </div>
          <div className="ed-diff-arrow">&rarr;</div>
          <div className="ed-diff-pane ed-diff-new">
            <div className="ed-diff-h">v1.4 <span className="ed-diff-tag">CURRENT</span></div>
            <pre>{`steps:
  - id: review
    type: judgment
    judgment:
      confidence_threshold: 0.92  # tightened
      escalation: manual
      allow_agent: true
    retry: { max: 3, backoff: exponential }

success: ${wf.success}`}</pre>
          </div>
        </div>
      </section>

      {/* CLI IS THE PRODUCT */}
      <section className="ed-section ed-section-api" id="cli">
        <div className="ed-sec-head">
          <span className="ed-sec-num">07</span>
          <h2 className="ed-sec-h">The CLI is the product.</h2>
          <p className="ed-sec-sub"><code>cli/bin/opensop</code> is a single bash file — no build step, no package manager, no compiled artifact. The file <em>is</em> the binary. Local execution is the default; the server is opt-in.</p>
        </div>

        <pre className="ed-api-block">{`# install -- one file, deps: bash 4+ and jq
curl -fsSL https://raw.githubusercontent.com/Chosen9115/opensop/main/cli/bin/opensop -o opensop && chmod +x opensop

opensop onboard                        # scaffold a process, validate it, and bench it
opensop run ./greet.sop.json --input name=Alice  # run locally -- no server, no account
opensop bench                          # 3-arm reliability comparison (skill / json-only / openSOP)
opensop ps                             # every process: open / scheduled / running . last status
opensop watch                          # the same, live in your terminal (--remote for a server)
opensop heal <run_id>                  # a failed step -> an agent-actionable fix prompt
opensop show <run_id>                  # the receipts for a run
opensop search "qualify a lead"        # find an existing process before writing a new one
opensop upgrade                        # verified, atomic self-update`}</pre>

        <p className="ed-sample-meta" style={{ marginTop: "1rem" }}>Every run writes append-only receipts under <code>$OPENSOP_LOCAL_HOME/runs/&lt;id&gt;/</code>. Full reference: <a href="https://github.com/Chosen9115/opensop/tree/main/cli" target="_blank" rel="noopener noreferrer">cli/README.md</a>. Agent-facing guide: <a href="https://github.com/Chosen9115/opensop/blob/main/docs/AGENTS.md" target="_blank" rel="noopener noreferrer">docs/AGENTS.md</a>.</p>
      </section>

      {/* RECIPE LIBRARY */}
      <section className="ed-section ed-section-recipes" id="recipes">
        <div className="ed-sec-head">
          <span className="ed-sec-num">08</span>
          <h2 className="ed-sec-h">Recipe library.</h2>
          <p className="ed-sec-sub">
            11 real, tested <code>.sop.json</code> processes. All run locally with the CLI; the ones marked <span className="ed-recipe-badge">needs API key</span> have an <code>llm</code> step that calls Anthropic (set <code>ANTHROPIC_API_KEY</code>).
            Each is a file you own; pull one and it lands in your repo, not a third-party platform.{" "}
            <a href="https://github.com/Chosen9115/opensop/tree/main/recipes/opensop" target="_blank" rel="noopener noreferrer">GitHub is the source of truth</a>.
          </p>
          <p className="ed-sec-sub" style={{ marginTop: "0.5rem" }}>
            Install the CLI: <code>curl -fsSL https://raw.githubusercontent.com/Chosen9115/opensop/main/cli/install.sh | bash</code> (installs to <code>~/.local/bin</code>).
            {" "}If that dir isn&rsquo;t on your PATH yet, <code>export PATH="$HOME/.local/bin:$PATH"</code> — then <code>opensop pull opensop/&lt;slug&gt;</code> fetches a recipe and <code>opensop run ./&lt;slug&gt;.sop.json</code> runs it locally. Apache 2.0.
          </p>
        </div>
        <div className="ed-recipe-grid">
          {RECIPES.map((recipe) => (
            <RecipeCard key={recipe.slug} recipe={recipe} />
          ))}
        </div>
      </section>

      {/* CLI VS SERVER */}
      <section className="ed-section ed-section-runtimes" id="runtimes">
        <div className="ed-sec-head">
          <span className="ed-sec-num">09</span>
          <h2 className="ed-sec-h">CLI is the default. Server is optional.</h2>
          <p className="ed-sec-sub">The CLI runs processes locally. The reference server adds shared state, audit logs, and a REST API — but nothing forces you to run one. Same process model on both sides — <code>.sop.json</code> locally, <code>.sop.yaml</code> on the server; the spec is the contract.</p>
        </div>
        <div className="ed-sample-wrap">
          <table className="ed-sample-table">
            <thead>
              <tr>
                <th></th>
                <th>CLI -- local execution</th>
                <th>Reference server (Rails)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>What it is</strong></td>
                <td>Single bash file. Executes <code>.sop.json</code> locally. Deps: bash 4+ and jq.</td>
                <td>Rails app that implements the OpenSOP HTTP spec. State in PostgreSQL; admin UI included.</td>
              </tr>
              <tr>
                <td><strong>Best for</strong></td>
                <td>Local runs, CI pipelines, agent-driven execution without a server</td>
                <td>Team-shared flows -- DDQs, onboarding, expense approval, multi-week runs</td>
              </tr>
              <tr>
                <td><strong>State</strong></td>
                <td>Append-only receipt JSON written locally per run. No remote dependency.</td>
                <td>PostgreSQL + audit log. Any agent can query <code>GET /sop/</code> for the process catalogue.</td>
              </tr>
              <tr>
                <td><strong>Install</strong></td>
                <td><code>curl -fsSL .../cli/bin/opensop -o opensop {'&&'} chmod +x opensop</code></td>
                <td><a href="https://github.com/Chosen9115/opensop-rails" target="_blank" rel="noopener noreferrer">github.com/Chosen9115/opensop-rails</a> -- self-host, bring your own Postgres</td>
              </tr>
              <tr>
                <td><strong>Spec compliance</strong></td>
                <td>Implements SPEC v0.7 locally</td>
                <td>Reference implementation of SPEC v0.7. Others can implement the same spec.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="ed-quote">
        <blockquote>
          &ldquo;What you wrote is what runs. What ran is what&rsquo;s in the receipt.&rdquo;
        </blockquote>
      </section>

      {/* CLOSE CTA */}
      <section className="ed-cta">
        <h2>The CLI is the product.<br />Start with <span className="ed-italic">opensop onboard</span>.</h2>
        <div className="ed-cta-row">
          <a className="ed-btn ed-btn-dark" href="https://github.com/Chosen9115/opensop" target="_blank" rel="noopener noreferrer">&#9733; Standard + CLI on GitHub</a>
          <a className="ed-btn ed-btn-ghost" href="https://github.com/Chosen9115/opensop-rails" target="_blank" rel="noopener noreferrer">Reference server &rarr;</a>
        </div>
        <div className="ed-cta-meta">Apache 2.0 &middot; local-first &middot; SPEC v0.7 &middot; pre-1.0</div>
      </section>

      <footer className="ed-foot">
        <div className="ed-foot-l">
          <div className="ed-logo"><svg width="20" height="20" viewBox="0 0 22 22"><circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" strokeWidth="1.4"/><path d="M5 11h12 M5 7h8 M5 15h6" stroke="currentColor" strokeWidth="1.4"/></svg> <span>OpenSOP</span></div>
          <p>Process as Infrastructure for agentic processes -- open standard, local-first CLI.<br />Apache 2.0 &middot; 2026.</p>
        </div>
        <div className="ed-foot-cols">
          <div><h6>Standard</h6><a href="https://github.com/Chosen9115/opensop/blob/main/SPEC.md" target="_blank" rel="noopener noreferrer">Spec v0.7</a><a href="https://github.com/Chosen9115/opensop/blob/main/ROADMAP.md" target="_blank" rel="noopener noreferrer">Roadmap</a><a href="https://github.com/Chosen9115/opensop" target="_blank" rel="noopener noreferrer">Changelog</a></div>
          <div><h6>Developers</h6><a href="https://github.com/Chosen9115/opensop" target="_blank" rel="noopener noreferrer">CLI + spec</a><a href="https://github.com/Chosen9115/opensop-rails" target="_blank" rel="noopener noreferrer">Reference server</a><a href="https://github.com/Chosen9115/opensop/tree/main/docs" target="_blank" rel="noopener noreferrer">Docs</a></div>
          <div><h6>Community</h6><a href="https://github.com/Chosen9115/opensop" target="_blank" rel="noopener noreferrer">GitHub</a><a href="https://github.com/Chosen9115/opensop/discussions" target="_blank" rel="noopener noreferrer">Discussions</a><a href="https://github.com/Chosen9115/opensop/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">Contributing</a></div>
        </div>
      </footer>
    </div>
  );
}

window.EditorialPage = EditorialPage;

// --- Boot stub: stateful App so hero/workflow switchers work ---
function __OpenSOPApp() {
  const [tweaks, setTweaks] = React.useState({ workflow: "morning-briefing", hero: "harness", density: "medium" });
  const setTweak = (k, v) => setTweaks(prev => ({ ...prev, [k]: v }));
  return <EditorialPage tweaks={tweaks} setTweak={setTweak} />;
}
ReactDOM.createRoot(document.getElementById("root")).render(<__OpenSOPApp />);
