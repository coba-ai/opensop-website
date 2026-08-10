/* global React */
const {
  useState: useState2,
  useEffect: useEffect2,
  useRef: useRef2
} = React;
const WORKFLOWS_2 = window.OPENSOP_WORKFLOWS;
const STEP_TYPES_2 = window.OPENSOP_STEP_TYPES;
const RECIPES = window.OPENSOP_RECIPES || [];
function highlightYaml2(src) {
  return src.replace(/(#.*)$/gm, '<span class="ec-com">$1</span>').replace(/^(\s*-?\s*)([a-zA-Z_][\w-]*)(\s*:)/gm, '$1<span class="ec-key">$2</span>$3').replace(/(:\s*)("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '$1<span class="ec-str">$2</span>').replace(/(:\s*)(true|false|null)\b/g, '$1<span class="ec-bool">$2</span>').replace(/(:\s*)(\d+(?:\.\d+)?[a-z]*)\b/g, '$1<span class="ec-num">$2</span>');
}
function highlightJson(src) {
  return src.replace(/("(?:[^"\\]|\\.)*")(\s*:)/g, '<span class="ec-key">$1</span>$2').replace(/:\s*("(?:[^"\\]|\\.)*")/g, ': <span class="ec-str">$1</span>').replace(/:\s*(true|false|null)\b/g, ': <span class="ec-bool">$1</span>').replace(/:\s*(\d+(?:\.\d+)?)\b/g, ': <span class="ec-num">$1</span>');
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
    fetch("https://api.github.com/repos/" + repo).then(r => r.ok ? r.json() : null).then(d => {
      if (d && typeof d.stargazers_count === "number") {
        setCount(d.stargazers_count);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({
            n: d.stargazers_count,
            t: Date.now()
          }));
        } catch (e) {}
      }
    }).catch(() => {});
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
function HarnessDiagram({
  workflow
}) {
  const canvasRef = useRef2(null);
  useEffect2(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const resize = () => {
      const r = c.getBoundingClientRect();
      c.width = r.width * dpr;
      c.height = r.height * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    const ctx = c.getContext("2d");
    let raf, t0;
    const sources = ["agent", "human", "cron", "webhook"];
    const sinks = ["github", "stripe", "docusign", "postgres", "smtp", "slack"];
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
    const draw = now => {
      if (!t0) t0 = now;
      const r = c.getBoundingClientRect();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      const W = r.width,
        H = r.height;
      const leftX = 90,
        midX = W / 2,
        rightX = W - 90;
      const srcY = i => 30 + i * ((H - 60) / (sources.length - 1));
      const sinkY = i => 30 + i * ((H - 60) / (sinks.length - 1));

      // edges
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(20, 16, 10, 0.08)";
      sources.forEach((_, i) => {
        ctx.beginPath();
        ctx.moveTo(leftX, srcY(i));
        ctx.bezierCurveTo(midX - 60, srcY(i), midX - 80, H / 2, midX - 8, H / 2);
        ctx.stroke();
      });
      sinks.forEach((_, i) => {
        ctx.beginPath();
        ctx.moveTo(midX + 8, H / 2);
        ctx.bezierCurveTo(midX + 80, sinkY(i), midX + 60, sinkY(i), rightX, sinkY(i));
        ctx.stroke();
      });

      // tokens
      tokens.forEach(tok => {
        tok.t += 0.012 * tok.speed;
        if (tok.t > 1.2) return;
        let x, y;
        if (tok.from === "src") {
          // src -> hub -> sink
          if (tok.t < 0.5) {
            const u = tok.t / 0.5;
            const sx = leftX,
              sy = srcY(tok.srcIdx);
            const ex = midX,
              ey = H / 2;
            const cx1 = midX - 60,
              cx2 = midX - 80;
            x = bezier(u, sx, cx1, cx2, ex);
            y = bezier(u, sy, sy, H / 2, ey);
          } else {
            const u = (tok.t - 0.5) / 0.5;
            const sx = midX,
              sy = H / 2;
            const ex = rightX,
              ey = sinkY(tok.sinkIdx);
            const cx1 = midX + 80,
              cx2 = midX + 60;
            x = bezier(u, sx, cx1, cx2, ex);
            y = bezier(u, sy, ey, ey, ey);
          }
        } else {
          // sink response back to src
          const u = tok.t / 1.0;
          if (u < 0.5) {
            const v = u / 0.5;
            x = bezier(v, rightX, midX + 60, midX + 80, midX);
            y = bezier(v, sinkY(tok.idx), sinkY(tok.idx), H / 2, H / 2);
          } else {
            const v = (u - 0.5) / 0.5;
            x = bezier(v, midX, midX - 80, midX - 60, leftX);
            y = bezier(v, H / 2, H / 2, srcY(tok.srcIdx), srcY(tok.srcIdx));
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
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(interval);
      window.removeEventListener("resize", resize);
    };
  }, [workflow.id]);
  function bezier(t, p0, p1, p2, p3) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }
  return /*#__PURE__*/React.createElement("div", {
    className: "ed-harness"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-col ed-harness-left"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-h"
  }, "callers"), ["agent", "human", "cron", "webhook"].map(s => /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-pill",
    key: s
  }, s))), /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-mid"
  }, /*#__PURE__*/React.createElement("canvas", {
    ref: canvasRef,
    className: "ed-harness-canvas"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-hub"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-hub-tag"
  }, "opensop"), /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-hub-id"
  }, workflow.id), /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-hub-v"
  }, "v", (workflow.yaml.match(/version: "(.+?)"/) || [, "1.0"])[1]), /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-hub-trace"
  }, "trace 0x9f3a4c"))), /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-col ed-harness-right"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-h"
  }, "systems"), ["github", "stripe", "docusign", "postgres", "smtp", "slack"].map(s => /*#__PURE__*/React.createElement("div", {
    className: "ed-harness-pill",
    key: s
  }, s))));
}
function ProcessRibbon({
  workflow
}) {
  const [t, setT] = useState2(0);
  const total = workflow.steps.reduce((m, s) => Math.max(m, s.ms + s.dur), 0) + 600;
  useEffect2(() => {
    let raf, start;
    const tick = now => {
      if (!start) start = now;
      setT((now - start) % total);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [workflow.id, total]);
  return /*#__PURE__*/React.createElement("div", {
    className: "ed-ribbon"
  }, workflow.steps.map((s, i) => {
    const status = t < s.ms ? "pending" : t < s.ms + s.dur ? "running" : "done";
    const color = STEP_TYPES_2[s.type].color;
    return /*#__PURE__*/React.createElement("div", {
      className: `ed-ribbon-step ed-ribbon-${status}`,
      key: s.id
    }, /*#__PURE__*/React.createElement("div", {
      className: "ed-ribbon-num"
    }, String(i + 1).padStart(2, "0")), /*#__PURE__*/React.createElement("div", {
      className: "ed-ribbon-type",
      style: {
        color
      }
    }, STEP_TYPES_2[s.type].label), /*#__PURE__*/React.createElement("div", {
      className: "ed-ribbon-name"
    }, s.name), /*#__PURE__*/React.createElement("div", {
      className: "ed-ribbon-bar"
    }, /*#__PURE__*/React.createElement("div", {
      className: "ed-ribbon-fill",
      style: {
        width: status === "done" ? "100%" : status === "running" ? `${(t - s.ms) / s.dur * 100}%` : "0%",
        background: color
      }
    })));
  }));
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
  return /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-paste"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-paste-eb"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-paste-arrow"
  }, "\u25B7"), " Install the CLI -- one file, no server, no account", /*#__PURE__*/React.createElement("span", {
    className: "ed-paste-hint"
  }, "-- then opensop onboard")), /*#__PURE__*/React.createElement("div", {
    className: "ed-paste-body"
  }, /*#__PURE__*/React.createElement("pre", {
    className: "ed-paste-code"
  }, HERO_INSTALL_CMD), /*#__PURE__*/React.createElement("button", {
    className: `ed-paste-copy ${copied ? "is-copied" : ""}`,
    onClick: onCopy,
    "aria-label": "Copy install command"
  }, copied ? "Copied" : "Copy")));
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
  return /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-cli"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-paste-eb"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-paste-arrow"
  }, "\u25B7"), " Run the 3-arm reliability benchmark yourself", /*#__PURE__*/React.createElement("span", {
    className: "ed-paste-hint"
  }, "-- opensop bench, ~minutes, your machine")), /*#__PURE__*/React.createElement("div", {
    className: "ed-paste-body"
  }, /*#__PURE__*/React.createElement("pre", {
    className: "ed-paste-code"
  }, HERO_BENCH_CMD), /*#__PURE__*/React.createElement("button", {
    className: `ed-paste-copy ${copied ? "is-copied" : ""}`,
    onClick: onCopy,
    "aria-label": "Copy bench command"
  }, copied ? "Copied" : "Copy")));
}
function RecipeCard({
  recipe
}) {
  const [copied, setCopied] = useState2(false);
  const onCopy = () => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(recipe.pull).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };
  // Convert slug to display name: "daily-standup-notes" -> "Daily Standup Notes"
  const displayName = recipe.name.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return /*#__PURE__*/React.createElement("div", {
    className: "ed-recipe-card"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-recipe-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-recipe-name"
  }, displayName), /*#__PURE__*/React.createElement("span", {
    className: "ed-recipe-v"
  }, "v", recipe.version)), /*#__PURE__*/React.createElement("p", {
    className: "ed-recipe-desc"
  }, recipe.description), /*#__PURE__*/React.createElement("div", {
    className: "ed-recipe-tags"
  }, recipe.tags.map(tag => /*#__PURE__*/React.createElement("span", {
    className: "ed-recipe-tag",
    key: tag
  }, tag)), recipe.needs_api_key ? /*#__PURE__*/React.createElement("span", {
    className: "ed-recipe-badge",
    title: "Has an llm step \u2014 set ANTHROPIC_API_KEY to run"
  }, "needs API key") : null), /*#__PURE__*/React.createElement("div", {
    className: "ed-recipe-pull"
  }, /*#__PURE__*/React.createElement("code", {
    className: "ed-recipe-cmd"
  }, recipe.pull), /*#__PURE__*/React.createElement("button", {
    className: `ed-paste-copy ed-recipe-copy ${copied ? "is-copied" : ""}`,
    onClick: onCopy,
    "aria-label": `Copy ${recipe.pull}`
  }, copied ? "Copied" : "Copy")), /*#__PURE__*/React.createElement("div", {
    className: "ed-recipe-foot"
  }, /*#__PURE__*/React.createElement("a", {
    href: recipe.github_url,
    target: "_blank",
    rel: "noopener noreferrer",
    className: "ed-recipe-gh"
  }, "View on GitHub \u2192")));
}
function EditorialPage({
  tweaks,
  setTweak
}) {
  const [wfId, setWfId] = useState2(tweaks.workflow);
  useEffect2(() => setWfId(tweaks.workflow), [tweaks.workflow]);
  const stars = useGitHubStars("Chosen9115/opensop");
  const starsLabel = formatStars(stars);
  const wf = WORKFLOWS_2.find(w => w.id === wfId) || WORKFLOWS_2[0];
  const heroes = {
    yaml: "yaml",
    harness: "harness",
    graph: "graph"
  };
  const heroId = heroes[tweaks.hero] || "harness";
  return /*#__PURE__*/React.createElement("div", {
    className: `ed ed-${tweaks.density}`,
    "data-screen-label": "V2 Editorial"
  }, /*#__PURE__*/React.createElement("header", {
    className: "ed-nav"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-nav-l"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-logo"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "22",
    height: "22",
    viewBox: "0 0 22 22"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "10",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M5 11h12 M5 7h8 M5 15h6",
    stroke: "currentColor",
    strokeWidth: "1.4"
  })), /*#__PURE__*/React.createElement("span", {
    className: "ed-logo-word"
  }, "OpenSOP"))), /*#__PURE__*/React.createElement("nav", {
    className: "ed-nav-c"
  }, /*#__PURE__*/React.createElement("a", {
    href: "#problems"
  }, "Problems"), /*#__PURE__*/React.createElement("a", {
    href: "#for-you"
  }, "Who it's for"), /*#__PURE__*/React.createElement("a", {
    href: "#why-not"
  }, "Why not X"), /*#__PURE__*/React.createElement("a", {
    href: "#proof"
  }, "Proof"), /*#__PURE__*/React.createElement("a", {
    href: "#recipes"
  }, "Recipes"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/SPEC.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Spec v0.7"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/docs",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Docs")), /*#__PURE__*/React.createElement("div", {
    className: "ed-nav-r"
  }, /*#__PURE__*/React.createElement("a", {
    className: "ed-nav-link",
    href: "#runtimes"
  }, "CLI vs server"), /*#__PURE__*/React.createElement("a", {
    className: "ed-nav-cta",
    href: "https://github.com/Chosen9115/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "\u2605 Star", starsLabel ? " · " + starsLabel : ""))), /*#__PURE__*/React.createElement("section", {
    className: "ed-hero"
  }, /*#__PURE__*/React.createElement("img", {
    className: "ed-hero-illu",
    src: "./assets/hero-illustration.jpg",
    alt: "",
    width: "1600",
    height: "1066",
    loading: "eager",
    decoding: "async",
    "aria-hidden": "true"
  }), /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-eyebrow"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-eb-num"
  }, "No. 01"), /*#__PURE__*/React.createElement("span", {
    className: "ed-eb-sep"
  }, "/"), /*#__PURE__*/React.createElement("span", null, "Process as Infrastructure for agentic processes"), /*#__PURE__*/React.createElement("span", {
    className: "ed-eb-sep"
  }, "/"), /*#__PURE__*/React.createElement("span", null, "SPEC v0.7 \xB7 Apache 2.0")), /*#__PURE__*/React.createElement("h1", {
    className: "ed-hero-h"
  }, "Make your agents ", /*#__PURE__*/React.createElement("span", {
    className: "ed-italic"
  }, "reliable"), "."), /*#__PURE__*/React.createElement("p", {
    className: "ed-hero-sub"
  }, "OpenSOP packages an agent's process as a ", /*#__PURE__*/React.createElement("strong", null, "file in your repo"), " \u2014 same steps, same output contract, a receipt for every run. Version it, fork it, run it anywhere. One bash file, no server, no account."), /*#__PURE__*/React.createElement("p", {
    className: "ed-hero-sub"
  }, /*#__PURE__*/React.createElement("strong", null, "Docker did this for environments; OpenSOP does it for procedures."), " Docker pins the bits \u2014 OpenSOP pins the ", /*#__PURE__*/React.createElement("strong", null, "steps, the output schema, and the audit trail"), ". And when a step can't meet its contract, the run ", /*#__PURE__*/React.createElement("strong", null, "stops and says so"), " instead of improvising."), /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-row"
  }, /*#__PURE__*/React.createElement("a", {
    className: "ed-btn ed-btn-dark",
    href: "https://github.com/Chosen9115/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "\u2605 Standard + CLI on GitHub"), /*#__PURE__*/React.createElement("a", {
    className: "ed-btn ed-btn-ghost",
    href: "https://github.com/Chosen9115/opensop/blob/main/SPEC.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Read spec v0.7 \u2192"), /*#__PURE__*/React.createElement("span", {
    className: "ed-hero-meta"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-pulse"
  }), " Apache 2.0 \xB7 local-first \xB7 pre-1.0")), /*#__PURE__*/React.createElement(HeroPaste, null), /*#__PURE__*/React.createElement(HeroCli, null), /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-figure"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-fig-tabs"
  }, [["harness", "Process diagram"], ["yaml", "Process file"], ["graph", "Live run"]].map(([k, l]) => /*#__PURE__*/React.createElement("button", {
    key: k,
    className: `ed-fig-tab ${heroId === k ? "is-on" : ""}`,
    onClick: () => setTweak("hero", k)
  }, l))), /*#__PURE__*/React.createElement("div", {
    className: "ed-hero-fig-body"
  }, heroId === "harness" && /*#__PURE__*/React.createElement(HarnessDiagram, {
    workflow: wf
  }), heroId === "yaml" && /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-pair"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-pane"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-head"
  }, /*#__PURE__*/React.createElement("span", null, wf.id, ".sop.json"), /*#__PURE__*/React.createElement("span", {
    className: "ed-yaml-meta"
  }, "v", (wf.json.match(/"version":\s*"(.+?)"/) || [, "1.0"])[1])), /*#__PURE__*/React.createElement("pre", {
    className: "ed-yaml-code",
    dangerouslySetInnerHTML: {
      __html: highlightJson(wf.json)
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-pane"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-head"
  }, /*#__PURE__*/React.createElement("span", null, "server endpoints (optional)"), /*#__PURE__*/React.createElement("span", {
    className: "ed-yaml-meta ed-live"
  }, "when hosted")), /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-endpoints"
  }, wf.endpoints.map(e => {
    const [m, ...r] = e.split(/\s+/);
    return /*#__PURE__*/React.createElement("div", {
      className: "ed-ep",
      key: e
    }, /*#__PURE__*/React.createElement("span", {
      className: `ed-ep-m ed-ep-${m.toLowerCase()}`
    }, m), /*#__PURE__*/React.createElement("span", {
      className: "ed-ep-p"
    }, r.join(" ")));
  })))), heroId === "graph" && /*#__PURE__*/React.createElement(ProcessRibbon, {
    workflow: wf
  })))), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-why",
    id: "problems"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "01"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "Three things are biting you."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "You're building on agents. These problems don't go away by upgrading the model.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-why-scene"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-why-col"
  }, /*#__PURE__*/React.createElement("h3", null, "Reliability."), /*#__PURE__*/React.createElement("p", null, "The demo worked. The 400th run gave a different answer, a different shape, or a confident lie. You can't put your name on output that changes every run."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "OpenSOP's answer:"), " A process declares its steps; each declares what it requires and returns; outputs validate against a schema. When a step can't meet its contract, the runtime ", /*#__PURE__*/React.createElement("strong", null, "stops"), " \u2014 it never asks the LLM to launder the gap. Prove the gain yourself: ", /*#__PURE__*/React.createElement("code", null, "opensop bench"), ".")), /*#__PURE__*/React.createElement("div", {
    className: "ed-why-col"
  }, /*#__PURE__*/React.createElement("h3", null, "Portability."), /*#__PURE__*/React.createElement("p", null, "The \"skill\" is trapped in a prompt and a specific setup. Move it and you rebuild everything. It isn't a file you can ship."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "OpenSOP's answer:"), " It's a ", /*#__PURE__*/React.createElement("strong", null, "plain file in your repo."), " Nothing to export, nothing to migrate \u2014 ", /*#__PURE__*/React.createElement("strong", null, "git is the versioning."), " Fork it, ship it in a commit. Runs on the local CLI with no account; the server is optional.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-why-col"
  }, /*#__PURE__*/React.createElement("h3", null, "Auditability."), /*#__PURE__*/React.createElement("p", null, "An agent did something wrong in production and there's no trace of which step. No receipts, no way to prove what happened."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "OpenSOP's answer:"), " Every run writes ", /*#__PURE__*/React.createElement("strong", null, "append-only receipts"), " (", /*#__PURE__*/React.createElement("code", null, "manifest.json"), " / ", /*#__PURE__*/React.createElement("code", null, "audit.jsonl"), " / ", /*#__PURE__*/React.createElement("code", null, "context.json"), ") to your repo \u2014 not another dashboard. ", /*#__PURE__*/React.createElement("code", null, "opensop ps"), " and ", /*#__PURE__*/React.createElement("code", null, "opensop watch"), " show what's running, scheduled, and last-status, in your terminal."))), /*#__PURE__*/React.createElement("p", {
    className: "ed-sample-meta",
    style: {
      marginTop: "1.5rem"
    }
  }, "OpenSOP fixes the ", /*#__PURE__*/React.createElement("em", null, "procedure"), ", the ", /*#__PURE__*/React.createElement("em", null, "output contract"), ", and the ", /*#__PURE__*/React.createElement("em", null, "audit trail"), " \u2014 not the laws of nondeterminism. An LLM step still calls a model; what changes is that its output must conform, the step stops if it can't, and every run leaves a receipt.")), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-worker",
    id: "for-you"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "02"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "Who it's for."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "Three scenarios where the problems above become expensive.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "You sell agents."), /*#__PURE__*/React.createElement("p", null, "Your customers don't churn because your agent is dumb \u2014 they churn because it's ", /*#__PURE__*/React.createElement("em", null, "unreliable"), ": it worked in the demo and drifted in production, and one day an ops lead pasted the wrong output into a shared channel."), /*#__PURE__*/React.createElement("p", null, "Ship processes that are reproducible and auditable, and that ", /*#__PURE__*/React.createElement("strong", null, "stop instead of lying"), " when a step can't meet its contract."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Prove reliability before you ship: ", /*#__PURE__*/React.createElement("code", null, "opensop bench"), "."))), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "You run an AI-transformation practice."), /*#__PURE__*/React.createElement("p", null, "You take a client's messy skill and make it real. ", /*#__PURE__*/React.createElement("code", null, "opensop onboard"), " it, ", /*#__PURE__*/React.createElement("code", null, "opensop bench"), " it, and hand the client a ", /*#__PURE__*/React.createElement("strong", null, "before/after reliability report"), " you can invoice against."), /*#__PURE__*/React.createElement("p", null, "What you leave behind is a ", /*#__PURE__*/React.createElement("strong", null, "file the client owns"), " \u2014 a process in their repo that survives your handoff \u2014 not a prompt that rots after you're gone.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "You're a CTO or AI director already running agents."), /*#__PURE__*/React.createElement("p", null, "It's 2am, an agent misfired in prod, and there's no trace of which step. OpenSOP ", /*#__PURE__*/React.createElement("strong", null, "wraps what you already run"), " \u2014 it's a format + contract, not another orchestrator or dashboard to migrate to."), /*#__PURE__*/React.createElement("p", null, "Receipts land in your repo. ", /*#__PURE__*/React.createElement("code", null, "opensop onboard"), " an existing skill and bench it in ~10 minutes. One auditable file, checksum-verified install, no daemon.")))), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-vs",
    id: "why-not"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "03"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "Why not X / how it fits."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "OpenSOP is a ", /*#__PURE__*/React.createElement("strong", null, "format + a contract + receipts"), " \u2014 not an orchestrator, not a canvas, not a SaaS. It ", /*#__PURE__*/React.createElement("strong", null, "wraps"), " what you already have.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "vs LangGraph / CrewAI / AutoGen"), /*#__PURE__*/React.createElement("p", null, "Those decide ", /*#__PURE__*/React.createElement("em", null, "how an agent thinks"), ". OpenSOP defines ", /*#__PURE__*/React.createElement("em", null, "what a process is allowed to do"), " \u2014 typed steps, an output contract, receipts \u2014 and ", /*#__PURE__*/React.createElement("strong", null, "wraps"), " your agent or orchestrator. It doesn't replace it.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "vs n8n / Zapier"), /*#__PURE__*/React.createElement("p", null, "Those wire SaaS together in a canvas. OpenSOP is the ", /*#__PURE__*/React.createElement("em", null, "contract for the process itself"), ", versioned in your repo, run by your agents.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "vs a dashboard"), /*#__PURE__*/React.createElement("p", null, "Langfuse and similar tools observe calls in their own UI. With OpenSOP, the receipt lives in your repo \u2014 ", /*#__PURE__*/React.createElement("code", null, "opensop ps"), " and ", /*#__PURE__*/React.createElement("code", null, "opensop watch"), " read it in your terminal."))), /*#__PURE__*/React.createElement("div", {
    className: "ed-vs-eb",
    style: {
      marginTop: "64px"
    }
  }, "Common objections"), /*#__PURE__*/React.createElement("div", {
    className: "ed-three"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "\"My agents already work.\""), /*#__PURE__*/React.createElement("p", null, "Great \u2014 ", /*#__PURE__*/React.createElement("code", null, "opensop onboard"), " one and ", /*#__PURE__*/React.createElement("code", null, "opensop bench"), " it. If it's already reliable, you lose ten minutes; if it isn't, you found out before your customer did.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "\"curl-installed bash in my stack?\""), /*#__PURE__*/React.createElement("p", null, "It's one file you can read before you run it (that's the point), checksum-verified on install and upgrade, no daemon, no account. See ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/cli/README.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "install verification"), ".")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("h3", null, "Standard or one repo?"), /*#__PURE__*/React.createElement("p", null, "Pre-1.0, but the spec is open (", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/SPEC.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "SPEC v0.7"), ", Apache-2.0) and a ", /*#__PURE__*/React.createElement("code", null, ".sop.json"), " is a plain file. Worst case: you keep the file and drop the tool.")))), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-sample",
    id: "proof"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "04"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "Proof: run it yourself."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, /*#__PURE__*/React.createElement("code", null, "opensop bench"), " runs the same task three ways and scores it. Task: ", /*#__PURE__*/React.createElement("em", null, "extract the action items from a set of meeting notes."), " Three arms, ", /*#__PURE__*/React.createElement("strong", null, "n=10 runs each, on Claude Haiku and Sonnet"), ":")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("strong", null, "skill"), /*#__PURE__*/React.createElement("p", null, "The naive prompt a person writes: \"extract all action items\u2026 list what you found.\"")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("strong", null, "json-only"), /*#__PURE__*/React.createElement("p", null, "The same ask, but demanding JSON with the schema in the prompt. Isolates ", /*#__PURE__*/React.createElement("em", null, "format"), " from ", /*#__PURE__*/React.createElement("em", null, "scope"), ".")), /*#__PURE__*/React.createElement("div", {
    className: "ed-three-col"
  }, /*#__PURE__*/React.createElement("strong", null, "openSOP"), /*#__PURE__*/React.createElement("p", null, "The encoded process: JSON schema ", /*#__PURE__*/React.createElement("strong", null, "+ an explicit scope rule"), " + field rules."))), /*#__PURE__*/React.createElement("div", {
    className: "ed-sample-wrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: "ed-sample-table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null, "Model"), /*#__PURE__*/React.createElement("th", null, "Arm"), /*#__PURE__*/React.createElement("th", null, "Recall (found 3 real)"), /*#__PURE__*/React.createElement("th", null, "Valid JSON"), /*#__PURE__*/React.createElement("th", null, "Exact & usable"), /*#__PURE__*/React.createElement("th", null, "Phantom items"), /*#__PURE__*/React.createElement("th", null, "Median time"))), /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Haiku"), /*#__PURE__*/React.createElement("td", null, "skill"), /*#__PURE__*/React.createElement("td", null, "3/3"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "+4"), /*#__PURE__*/React.createElement("td", null, "2.69 s")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Haiku"), /*#__PURE__*/React.createElement("td", null, "json-only"), /*#__PURE__*/React.createElement("td", null, "3/3"), /*#__PURE__*/React.createElement("td", null, "10/10"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "+4"), /*#__PURE__*/React.createElement("td", null, "2.51 s")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "Haiku")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "openSOP")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "3/3")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "10/10")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "10/10")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "+0")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "1.56 s"))), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Sonnet"), /*#__PURE__*/React.createElement("td", null, "skill"), /*#__PURE__*/React.createElement("td", null, "3/3"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "+5"), /*#__PURE__*/React.createElement("td", null, "5.49 s")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, "Sonnet"), /*#__PURE__*/React.createElement("td", null, "json-only"), /*#__PURE__*/React.createElement("td", null, "3/3"), /*#__PURE__*/React.createElement("td", null, "10/10"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "+3"), /*#__PURE__*/React.createElement("td", null, "3.85 s")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "Sonnet")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "openSOP")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "3/3")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "10/10")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "10/10")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "+0")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "2.68 s")))))), /*#__PURE__*/React.createElement("div", {
    className: "ed-why-scene",
    style: {
      marginTop: "2rem"
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-why-col"
  }, /*#__PURE__*/React.createElement("h3", null, "Read it honestly."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Recall is 3/3 in every arm."), " The model is ", /*#__PURE__*/React.createElement("em", null, "not"), " the problem \u2014 it always finds the three real action items. This isn't a strawman where the naive prompt \"can't read.\""), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "The failure is scope-creep."), " Every naive run inflates 3 real items into 6-8 by promoting informal commitments \u2014 a ", /*#__PURE__*/React.createElement("em", null, "different set every run"), ".")), /*#__PURE__*/React.createElement("div", {
    className: "ed-why-col"
  }, /*#__PURE__*/React.createElement("h3", null, "The control that matters."), /*#__PURE__*/React.createElement("p", null, "The ", /*#__PURE__*/React.createElement("strong", null, "json-only arm"), " is the point: asking for JSON gives 10/10 valid structure and ", /*#__PURE__*/React.createElement("strong", null, "still 0/10 exact"), " \u2014 it keeps inventing 3-5 phantom items. ", /*#__PURE__*/React.createElement("strong", null, "Format alone doesn't buy reliability."), " Only the encoded scope rule does."), /*#__PURE__*/React.createElement("p", null, "openSOP: 10/10 exact, zero phantoms, ~2x faster. Its schema-constrained output was ", /*#__PURE__*/React.createElement("strong", null, "byte-identical across all 10 runs"), " in this benchmark \u2014 a measured result on this task, not a promise about every LLM step.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-why-col"
  }, /*#__PURE__*/React.createElement("h3", null, "One failing vs. one passing output."), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: "0.75rem",
      opacity: 0.7,
      marginBottom: "0.3rem"
    }
  }, "skill (naive) \u2014 prose, 6 items, different set next run:"), /*#__PURE__*/React.createElement("pre", {
    className: "ed-yaml-code",
    style: {
      fontSize: "0.7rem",
      marginBottom: "0.75rem"
    }
  }, `Action Items
1. Bob -- Fix CSV export race condition before 2026-08-12.
2. Carol -- Complete accessibility audit by 2026-08-15.
3. Dave -- Write integration tests by 2026-08-14.
4. Bob -- File planning ticket for data-grid sprint.
5. Alice -- Follow up on batch-import escalations.
6. Alice -- Raise staging reliability as P1.`), /*#__PURE__*/React.createElement("p", {
    style: {
      fontSize: "0.75rem",
      opacity: 0.7,
      marginBottom: "0.3rem"
    }
  }, "openSOP -- exactly the three, structured, identical every run:"), /*#__PURE__*/React.createElement("pre", {
    className: "ed-yaml-code",
    style: {
      fontSize: "0.7rem"
    },
    dangerouslySetInnerHTML: {
      __html: highlightJson('{"action_items":[\n  {"owner":"Bob","task":"Fix CSV export race condition"},\n  {"owner":"Carol","task":"Complete accessibility audit"},\n  {"owner":"Dave","task":"Write integration tests"}]}')
    }
  }))), /*#__PURE__*/React.createElement("p", {
    className: "ed-sample-meta"
  }, "n=10 is a demo sample, not a statistical claim \u2014 the point is the shape. Same model. Same notes. ", /*#__PURE__*/React.createElement("strong", null, "Reliability 0 to 10/10.")), /*#__PURE__*/React.createElement("figure", {
    className: "ed-demo-figure"
  }, /*#__PURE__*/React.createElement("video", {
    className: "ed-demo-video",
    controls: true,
    preload: "metadata",
    playsInline: true,
    width: "100%",
    "aria-label": "Terminal recording of opensop bench: the same action-item task run three ways (skill, json-only, openSOP), replaying the measured 3-arm comparison."
  }, /*#__PURE__*/React.createElement("source", {
    src: "assets/media/bench-comparison.mp4",
    type: "video/mp4"
  }), "Your browser can\u2019t play the recording \u2014 ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/cli/bench/demo",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "watch it in cli/bench/demo/"), "."), /*#__PURE__*/React.createElement("figcaption", {
    className: "ed-sample-meta"
  }, "The 3-arm comparison, recorded (press play) \u2014 replayed from the ", /*#__PURE__*/React.createElement("strong", null, "real measured runs"), ", no live API calls. Regenerate it yourself: ", /*#__PURE__*/React.createElement("code", null, "make demo"), " in ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/cli/bench/demo",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "cli/bench/demo/"), "."), /*#__PURE__*/React.createElement("details", {
    className: "ed-demo-transcript"
  }, /*#__PURE__*/React.createElement("summary", null, "Text transcript of the recording"), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Setup."), " Same model (Claude Haiku), same meeting-notes fixture, same task. 10 runs per arm; every output below is replayed from a real measured run, not simulated. The three ", /*#__PURE__*/React.createElement("em", null, "real"), " action items in the notes\u2019 ACTION ITEMS section are: (1) Bob Navarro \u2014 fix the CSV export race condition; (2) Carol Singh \u2014 complete the WCAG 2.1 AA accessibility audit; (3) Dave Wu \u2014 write integration tests for payments-flow edge cases."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Act 1 \u2014 skill-only (naive prompt)."), " Prompt (abbreviated from ", /*#__PURE__*/React.createElement("code", null, "cli/bench/prompts/raw.txt"), "): \u201CRead the following meeting notes and extract all action items. For each action item, identify the person responsible (owner) and what they need to do (task). \u2026 List the action items you found.\u201D Run 3\xD7, recorded from 10 measured haiku runs:"), /*#__PURE__*/React.createElement("ul", null, /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("strong", null, "Run 1/3 \xB7 2.85s \u2014 6 items."), " Items 1\u20133 are the three real items above. Phantom items 4\u20136 (not in the ACTION ITEMS section): Alice Chen \u2014 raise staging environment as P1 in infrastructure backlog; Bob Navarro \u2014 file a planning ticket for the data-grid library upgrade; Alice Chen \u2014 follow up with customers on batch-import escalations."), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("strong", null, "Run 2/3 \xB7 2.96s \u2014 8 items."), " Real items, reworded with invented dates: (1) Bob Navarro \u2014 fix the CSV export race condition before August 12; (2) Carol Singh \u2014 complete the WCAG 2.1 AA accessibility audit by August 15; (3) Dave Wu \u2014 write additional integration tests for payments-flow. 5 phantom items: Alice Chen \u2014 raise the staging environment reliability as a P1 issue; Bob Navarro \u2014 file a ticket for the data-grid library upgrade sprint; Carol Singh \u2014 review the UX flow for batch-import edge cases; Alice Chen \u2014 follow up with the two customers on escalations; Carol Chen \u2014 review PRs within 24 hours going forward."), /*#__PURE__*/React.createElement("li", null, /*#__PURE__*/React.createElement("strong", null, "Run 3/3 \xB7 2.69s \u2014 7 items."), " Items 1\u20133 real. 4 phantom items: Alice Chen \u2014 follow up with escalation customers; Alice Chen \u2014 raise staging P1 in infrastructure backlog; Bob Navarro \u2014 file data-grid upgrade ticket; Carol Singh \u2014 review batch-import UX flow.")), /*#__PURE__*/React.createElement("p", null, "Three runs \u2192 three different answers, unstructured prose, inventing 3\u20135 phantom action items each time. (The json-only variant returns valid JSON 10/10 but is still 0/10 exact \u2014 format alone doesn\u2019t fix scope.)"), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Act 2 \u2014 openSOP."), " Process: ", /*#__PURE__*/React.createElement("code", null, "cli/bench/processes/extract-action-items.sop.json"), "; key additions are a scope rule (ACTION ITEMS heading only) plus a strict JSON schema. Command: ", /*#__PURE__*/React.createElement("code", null, "opensop run extract-action-items.sop.json"), ". Run 3\xD7, recorded from 10 measured haiku runs \u2014 Run 1 (1.56s), Run 2 (1.49s), Run 3 (1.63s) each return byte-identical JSON:"), /*#__PURE__*/React.createElement("pre", {
    className: "ed-demo-transcript-pre"
  }, `{"action_items":[
  {"owner":"Bob Navarro","task":"Fix the CSV export race condition"},
  {"owner":"Carol Singh","task":"Complete the WCAG 2.1 AA accessibility audit"},
  {"owner":"Dave Wu","task":"Write integration tests for payments-flow edge cases"}
]}`), /*#__PURE__*/React.createElement("p", null, "Three runs \u2192 identical, valid JSON, exactly the three real items, zero phantoms."), /*#__PURE__*/React.createElement("p", null, /*#__PURE__*/React.createElement("strong", null, "Act 3 \u2014 scoreboard"), ", from the 60-run ", /*#__PURE__*/React.createElement("code", null, "opensop bench"), " (3 arms \xD7 2 models \xD7 10):"), /*#__PURE__*/React.createElement("table", {
    className: "ed-demo-transcript-table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "col"
  }, "Metric"), /*#__PURE__*/React.createElement("th", {
    scope: "col"
  }, "skill"), /*#__PURE__*/React.createElement("th", {
    scope: "col"
  }, "json-only"), /*#__PURE__*/React.createElement("th", {
    scope: "col"
  }, "openSOP"))), /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Reliability (exact)"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "10/10")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Recall (3 real)"), /*#__PURE__*/React.createElement("td", null, "3/3"), /*#__PURE__*/React.createElement("td", null, "3/3"), /*#__PURE__*/React.createElement("td", null, "3/3")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Phantom items"), /*#__PURE__*/React.createElement("td", null, "+4 median"), /*#__PURE__*/React.createElement("td", null, "+4 median"), /*#__PURE__*/React.createElement("td", null, "+0")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Valid JSON"), /*#__PURE__*/React.createElement("td", null, "0/10"), /*#__PURE__*/React.createElement("td", null, "10/10"), /*#__PURE__*/React.createElement("td", null, "10/10")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Output tokens \u2248"), /*#__PURE__*/React.createElement("td", null, "~174"), /*#__PURE__*/React.createElement("td", null, "~190"), /*#__PURE__*/React.createElement("td", null, "~69 (2.5\xD7 fewer)")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Speed (median)"), /*#__PURE__*/React.createElement("td", null, "2.69s"), /*#__PURE__*/React.createElement("td", null, "2.51s"), /*#__PURE__*/React.createElement("td", null, "1.56s (1.7\xD7 faster)")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    scope: "row"
  }, "Consistent on"), /*#__PURE__*/React.createElement("td", null, "Haiku+Sonnet"), /*#__PURE__*/React.createElement("td", null, "Haiku+Sonnet"), /*#__PURE__*/React.createElement("td", null, "Haiku+Sonnet")))), /*#__PURE__*/React.createElement("p", null, "Scoreboard notes shown on screen: recall is 3/3 in every arm \u2014 the model always finds the real items; the failure is scope-creep, where naive prompts promote informal commitments to action items; json-only proves format alone doesn\u2019t fix it \u2014 only the encoded scope rule does."), /*#__PURE__*/React.createElement("p", null, "Closing card: \u201CA process is a file. Declare it, run it, get the same result every time. \u2014 OpenSOP\u201D (opensop.ai \xB7 github.com/Chosen9115/opensop)."))), /*#__PURE__*/React.createElement("p", {
    className: "ed-sample-meta"
  }, "Run it on your machine \u2014 ", /*#__PURE__*/React.createElement("code", null, "opensop bench"), " (add ", /*#__PURE__*/React.createElement("code", null, "ANTHROPIC_API_KEY"), " for a live run, or ", /*#__PURE__*/React.createElement("code", null, "--stub"), " offline). Full numbers in ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/cli/bench",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "cli/bench/"), ".")), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-worker",
    id: "workflows"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "05"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "A process is a file."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "One model, two serializations (SPEC v0.7). The ", /*#__PURE__*/React.createElement("code", null, ".sop.json"), " is the local format the CLI runs; ", /*#__PURE__*/React.createElement("code", null, ".sop.yaml"), " is what a server registers. The gate below is the mechanical guarantee that \"the agent can't launder missing data.\"")), /*#__PURE__*/React.createElement("pre", {
    className: "ed-api-block"
  }, `opensop: "0.7"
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
        - { name: brief, type: string }`), /*#__PURE__*/React.createElement("p", {
    className: "ed-sample-meta",
    style: {
      marginTop: "1rem"
    }
  }, "If Calendar times out, the run stops at the gate. It does ", /*#__PURE__*/React.createElement("strong", null, "not"), " hand the LLM a blank calendar and let it say ", /*#__PURE__*/React.createElement("em", null, "\"your schedule looks clear this morning.\""), " You get back exactly what was collected \u2014 with a receipt."), /*#__PURE__*/React.createElement("div", {
    className: "ed-wf-pills",
    style: {
      marginTop: "2rem"
    }
  }, WORKFLOWS_2.map(w => /*#__PURE__*/React.createElement("button", {
    key: w.id,
    className: `ed-wf-pill ${wfId === w.id ? "is-on" : ""}`,
    onClick: () => {
      setWfId(w.id);
      setTweak("workflow", w.id);
    }
  }, w.name))), /*#__PURE__*/React.createElement("div", {
    className: "ed-wf-stats-grid"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "runs"), /*#__PURE__*/React.createElement("b", null, wf.runs)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "p50"), /*#__PURE__*/React.createElement("b", null, wf.p50)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "success"), /*#__PURE__*/React.createElement("b", null, wf.success)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "server endpoints (optional)"), /*#__PURE__*/React.createElement("b", null, wf.endpoints.length)), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("span", null, "steps"), /*#__PURE__*/React.createElement("b", null, wf.steps.length))), /*#__PURE__*/React.createElement("p", {
    className: "ed-wf-blurb-2"
  }, wf.blurb), /*#__PURE__*/React.createElement(ProcessRibbon, {
    workflow: wf
  }), /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-pair ed-yaml-pair-block"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-pane"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-head"
  }, /*#__PURE__*/React.createElement("span", null, wf.id, ".sop.json"), /*#__PURE__*/React.createElement("span", {
    className: "ed-yaml-meta"
  }, "v", (wf.json.match(/"version":\s*"(.+?)"/) || [, "1.0"])[1])), /*#__PURE__*/React.createElement("pre", {
    className: "ed-yaml-code",
    dangerouslySetInnerHTML: {
      __html: highlightJson(wf.json)
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-pane"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-head"
  }, /*#__PURE__*/React.createElement("span", null, "server endpoints (when hosted)"), /*#__PURE__*/React.createElement("span", {
    className: "ed-yaml-meta ed-live"
  }, "optional")), /*#__PURE__*/React.createElement("div", {
    className: "ed-yaml-endpoints"
  }, wf.endpoints.map(e => {
    const [m, ...r] = e.split(/\s+/);
    return /*#__PURE__*/React.createElement("div", {
      className: "ed-ep",
      key: e
    }, /*#__PURE__*/React.createElement("span", {
      className: `ed-ep-m ed-ep-${m.toLowerCase()}`
    }, m), /*#__PURE__*/React.createElement("span", {
      className: "ed-ep-p"
    }, r.join(" ")));
  }))))), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-ledger",
    id: "audit"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "06"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "Audit, diff, replay."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "Every run writes append-only receipts to your repo \u2014 not a third-party dashboard. ", /*#__PURE__*/React.createElement("code", null, "opensop ps"), " and ", /*#__PURE__*/React.createElement("code", null, "opensop watch"), " show status in your terminal. ", /*#__PURE__*/React.createElement("code", null, "opensop heal <run_id>"), " turns a failed step into an agent-actionable fix prompt. ", /*#__PURE__*/React.createElement("code", null, "opensop show <run_id>"), " shows the full receipt.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-ledger"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-ledger-head"
  }, /*#__PURE__*/React.createElement("span", null, "instance_id"), /*#__PURE__*/React.createElement("span", null, "v"), /*#__PURE__*/React.createElement("span", null, "status"), /*#__PURE__*/React.createElement("span", null, "at_step"), /*#__PURE__*/React.createElement("span", null, "duration"), /*#__PURE__*/React.createElement("span", null, "actor"), /*#__PURE__*/React.createElement("span", null)), [["i_9f3a4c", "v1.4", "running", "step.review", "+02m 14s", "agent"], ["i_8b21de", "v1.4", "completed", "--", "+04m 12s", "human"], ["i_7c10aa", "v1.3", "completed", "--", "+05m 31s", "agent"], ["i_6a09c1", "v1.3", "escalated", "step.compliance", "+03m 02s", "human"], ["i_5d99a0", "v1.2", "completed", "--", "+06m 48s", "agent"], ["i_4e8801", "v1.2", "failed", "step.verify", "+01m 09s", "system"]].map(r => /*#__PURE__*/React.createElement("div", {
    className: "ed-ledger-row",
    key: r[0]
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-ledger-id"
  }, r[0]), /*#__PURE__*/React.createElement("span", {
    className: "ed-ledger-v"
  }, r[1]), /*#__PURE__*/React.createElement("span", {
    className: `ed-ledger-st ed-ledger-${r[2]}`
  }, r[2]), /*#__PURE__*/React.createElement("span", {
    className: "ed-ledger-stp"
  }, r[3]), /*#__PURE__*/React.createElement("span", {
    className: "ed-ledger-dur"
  }, r[4]), /*#__PURE__*/React.createElement("span", {
    className: "ed-ledger-actor"
  }, r[5]), /*#__PURE__*/React.createElement("span", {
    className: "ed-ledger-replay"
  }, "\u21BB replay on v1.4")))), /*#__PURE__*/React.createElement("div", {
    className: "ed-diff"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-diff-pane ed-diff-old"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-diff-h"
  }, "v1.2"), /*#__PURE__*/React.createElement("pre", null, `steps:
  - id: review
    type: judgment
    judgment:
      confidence_threshold: 0.85
      escalation: manual
    retry: { max: 2 }

success: 91.4%`)), /*#__PURE__*/React.createElement("div", {
    className: "ed-diff-arrow"
  }, "\u2192"), /*#__PURE__*/React.createElement("div", {
    className: "ed-diff-pane ed-diff-new"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-diff-h"
  }, "v1.4 ", /*#__PURE__*/React.createElement("span", {
    className: "ed-diff-tag"
  }, "CURRENT")), /*#__PURE__*/React.createElement("pre", null, `steps:
  - id: review
    type: judgment
    judgment:
      confidence_threshold: 0.92  # tightened
      escalation: manual
      allow_agent: true
    retry: { max: 3, backoff: exponential }

success: ${wf.success}`)))), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-api",
    id: "cli"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "07"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "The CLI is the product."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, /*#__PURE__*/React.createElement("code", null, "cli/bin/opensop"), " is a single bash file \u2014 no build step, no package manager, no compiled artifact. The file ", /*#__PURE__*/React.createElement("em", null, "is"), " the binary. Local execution is the default; the server is opt-in.")), /*#__PURE__*/React.createElement("pre", {
    className: "ed-api-block"
  }, `# install -- one file, deps: bash 4+ and jq
curl -fsSL https://raw.githubusercontent.com/Chosen9115/opensop/main/cli/bin/opensop -o opensop && chmod +x opensop

opensop onboard                        # scaffold a process, validate it, and bench it
opensop run ./greet.sop.json --input name=Alice  # run locally -- no server, no account
opensop bench                          # 3-arm reliability comparison (skill / json-only / openSOP)
opensop ps                             # every process: open / scheduled / running . last status
opensop watch                          # the same, live in your terminal (--remote for a server)
opensop heal <run_id>                  # a failed step -> an agent-actionable fix prompt
opensop show <run_id>                  # the receipts for a run
opensop search "qualify a lead"        # find an existing process before writing a new one
opensop upgrade                        # verified, atomic self-update`), /*#__PURE__*/React.createElement("p", {
    className: "ed-sample-meta",
    style: {
      marginTop: "1rem"
    }
  }, "Every run writes append-only receipts under ", /*#__PURE__*/React.createElement("code", null, "$OPENSOP_LOCAL_HOME/runs/<id>/"), ". Full reference: ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/cli",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "cli/README.md"), ". Agent-facing guide: ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/docs/AGENTS.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "docs/AGENTS.md"), ".")), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-recipes",
    id: "recipes"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "08"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "Recipe library."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "11 real, tested ", /*#__PURE__*/React.createElement("code", null, ".sop.json"), " processes. All run locally with the CLI; the ones marked ", /*#__PURE__*/React.createElement("span", {
    className: "ed-recipe-badge"
  }, "needs API key"), " have an ", /*#__PURE__*/React.createElement("code", null, "llm"), " step that calls Anthropic (set ", /*#__PURE__*/React.createElement("code", null, "ANTHROPIC_API_KEY"), "). Each is a file you own; pull one and it lands in your repo, not a third-party platform.", " ", /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/recipes/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "GitHub is the source of truth"), "."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub",
    style: {
      marginTop: "0.5rem"
    }
  }, "Install the CLI: ", /*#__PURE__*/React.createElement("code", null, "curl -fsSL https://raw.githubusercontent.com/Chosen9115/opensop/main/cli/install.sh | bash"), " (installs to ", /*#__PURE__*/React.createElement("code", null, "~/.local/bin"), ").", " ", "If that dir isn\u2019t on your PATH yet, ", /*#__PURE__*/React.createElement("code", null, "export PATH=\"$HOME/.local/bin:$PATH\""), " \u2014 then ", /*#__PURE__*/React.createElement("code", null, "opensop pull opensop/<slug>"), " fetches a recipe and ", /*#__PURE__*/React.createElement("code", null, "opensop run ./<slug>.sop.json"), " runs it locally. Apache 2.0.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-recipe-grid"
  }, RECIPES.map(recipe => /*#__PURE__*/React.createElement(RecipeCard, {
    key: recipe.slug,
    recipe: recipe
  })))), /*#__PURE__*/React.createElement("section", {
    className: "ed-section ed-section-runtimes",
    id: "runtimes"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-sec-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ed-sec-num"
  }, "09"), /*#__PURE__*/React.createElement("h2", {
    className: "ed-sec-h"
  }, "CLI is the default. Server is optional."), /*#__PURE__*/React.createElement("p", {
    className: "ed-sec-sub"
  }, "The CLI runs processes locally. The reference server adds shared state, audit logs, and a REST API \u2014 but nothing forces you to run one. Same process model on both sides \u2014 ", /*#__PURE__*/React.createElement("code", null, ".sop.json"), " locally, ", /*#__PURE__*/React.createElement("code", null, ".sop.yaml"), " on the server; the spec is the contract.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-sample-wrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: "ed-sample-table"
  }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", null), /*#__PURE__*/React.createElement("th", null, "CLI -- local execution"), /*#__PURE__*/React.createElement("th", null, "Reference server (Rails)"))), /*#__PURE__*/React.createElement("tbody", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "What it is")), /*#__PURE__*/React.createElement("td", null, "Single bash file. Executes ", /*#__PURE__*/React.createElement("code", null, ".sop.json"), " locally. Deps: bash 4+ and jq."), /*#__PURE__*/React.createElement("td", null, "Rails app that implements the OpenSOP HTTP spec. State in PostgreSQL; admin UI included.")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "Best for")), /*#__PURE__*/React.createElement("td", null, "Local runs, CI pipelines, agent-driven execution without a server"), /*#__PURE__*/React.createElement("td", null, "Team-shared flows -- DDQs, onboarding, expense approval, multi-week runs")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "State")), /*#__PURE__*/React.createElement("td", null, "Append-only receipt JSON written locally per run. No remote dependency."), /*#__PURE__*/React.createElement("td", null, "PostgreSQL + audit log. Any agent can query ", /*#__PURE__*/React.createElement("code", null, "GET /sop/"), " for the process catalogue.")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "Install")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("code", null, "curl -fsSL .../cli/bin/opensop -o opensop ", '&&', " chmod +x opensop")), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop-rails",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "github.com/Chosen9115/opensop-rails"), " -- self-host, bring your own Postgres")), /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("strong", null, "Spec compliance")), /*#__PURE__*/React.createElement("td", null, "Implements SPEC v0.7 locally"), /*#__PURE__*/React.createElement("td", null, "Reference implementation of SPEC v0.7. Others can implement the same spec.")))))), /*#__PURE__*/React.createElement("section", {
    className: "ed-quote"
  }, /*#__PURE__*/React.createElement("blockquote", null, "\u201CWhat you wrote is what runs. What ran is what\u2019s in the receipt.\u201D")), /*#__PURE__*/React.createElement("section", {
    className: "ed-cta"
  }, /*#__PURE__*/React.createElement("h2", null, "The CLI is the product.", /*#__PURE__*/React.createElement("br", null), "Start with ", /*#__PURE__*/React.createElement("span", {
    className: "ed-italic"
  }, "opensop onboard"), "."), /*#__PURE__*/React.createElement("div", {
    className: "ed-cta-row"
  }, /*#__PURE__*/React.createElement("a", {
    className: "ed-btn ed-btn-dark",
    href: "https://github.com/Chosen9115/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "\u2605 Standard + CLI on GitHub"), /*#__PURE__*/React.createElement("a", {
    className: "ed-btn ed-btn-ghost",
    href: "https://github.com/Chosen9115/opensop-rails",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Reference server \u2192")), /*#__PURE__*/React.createElement("div", {
    className: "ed-cta-meta"
  }, "Apache 2.0 \xB7 local-first \xB7 SPEC v0.7 \xB7 pre-1.0")), /*#__PURE__*/React.createElement("footer", {
    className: "ed-foot"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-foot-l"
  }, /*#__PURE__*/React.createElement("div", {
    className: "ed-logo"
  }, /*#__PURE__*/React.createElement("svg", {
    width: "20",
    height: "20",
    viewBox: "0 0 22 22"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "11",
    r: "10",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.4"
  }), /*#__PURE__*/React.createElement("path", {
    d: "M5 11h12 M5 7h8 M5 15h6",
    stroke: "currentColor",
    strokeWidth: "1.4"
  })), " ", /*#__PURE__*/React.createElement("span", null, "OpenSOP")), /*#__PURE__*/React.createElement("p", null, "Process as Infrastructure for agentic processes -- open standard, local-first CLI.", /*#__PURE__*/React.createElement("br", null), "Apache 2.0 \xB7 2026.")), /*#__PURE__*/React.createElement("div", {
    className: "ed-foot-cols"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h6", null, "Standard"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/SPEC.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Spec v0.7"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/ROADMAP.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Roadmap"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Changelog")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h6", null, "Developers"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "CLI + spec"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop-rails",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Reference server"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/tree/main/docs",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Docs")), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h6", null, "Community"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "GitHub"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/discussions",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Discussions"), /*#__PURE__*/React.createElement("a", {
    href: "https://github.com/Chosen9115/opensop/blob/main/CONTRIBUTING.md",
    target: "_blank",
    rel: "noopener noreferrer"
  }, "Contributing")))));
}
window.EditorialPage = EditorialPage;

// --- Boot stub: stateful App so hero/workflow switchers work ---
function __OpenSOPApp() {
  const [tweaks, setTweaks] = React.useState({
    workflow: "morning-briefing",
    hero: "harness",
    density: "medium"
  });
  const setTweak = (k, v) => setTweaks(prev => ({
    ...prev,
    [k]: v
  }));
  return /*#__PURE__*/React.createElement(EditorialPage, {
    tweaks: tweaks,
    setTweak: setTweak
  });
}
ReactDOM.createRoot(document.getElementById("root")).render(/*#__PURE__*/React.createElement(__OpenSOPApp, null));
