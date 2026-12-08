/**
 * Brigata Flagship Page Interactions
 * Zero external dependencies. Every visible control is wired with live state.
 */
(function () {
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* 0. Theme Switcher (5 app themes, radio group, localStorage) */
  const THEME_KEY = "brigata-theme";
  const themeBtns = Array.from(document.querySelectorAll("[data-theme-pick]"));
  const themeIds = new Set(themeBtns.map((b) => b.dataset.themePick));
  const themeMetaEl = document.getElementById("meta-theme-color");
  const themeLiveEl = document.getElementById("theme-live");
  let themeAnimTimer = null;

  function applyTheme(id, animate, save) {
    const valid = themeIds.has(id) ? id : "obsidian";
    const root = document.documentElement;
    if (animate && !reducedMotion) {
      root.classList.add("theme-anim");
      clearTimeout(themeAnimTimer);
      themeAnimTimer = window.setTimeout(() => root.classList.remove("theme-anim"), 280);
    }
    root.dataset.theme = valid;
    if (themeMetaEl) themeMetaEl.setAttribute("content", getComputedStyle(root).getPropertyValue("--bg").trim() || "#0A0A0C");
    themeBtns.forEach((b) => {
      const on = b.dataset.themePick === valid;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
      if (on && save && themeLiveEl) themeLiveEl.textContent = `Theme set to ${b.dataset.themeLabel}`;
    });
    if (save) try { localStorage.setItem(THEME_KEY, valid); } catch {}
    window.dispatchEvent(new CustomEvent("brigata:themechange", { detail: { theme: valid } }));
  }

  if (themeBtns.length) {
    applyTheme(document.documentElement.dataset.theme || "obsidian", false, false);
    themeBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => applyTheme(btn.dataset.themePick, true, true));
      btn.addEventListener("keydown", (e) => {
        const n = themeBtns.length;
        const map = { ArrowRight: (idx + 1) % n, ArrowDown: (idx + 1) % n, ArrowLeft: (idx - 1 + n) % n, ArrowUp: (idx - 1 + n) % n, Home: 0, End: n - 1 };
        if (map[e.key] === undefined) return;
        e.preventDefault();
        themeBtns[map[e.key]].focus();
        applyTheme(themeBtns[map[e.key]].dataset.themePick, true, true);
      });
    });
    const mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)");
    if (mq && mq.addEventListener) {
      mq.addEventListener("change", (e) => {
        try { if (localStorage.getItem(THEME_KEY)) return; } catch {}
        applyTheme(e.matches ? "daylight" : "obsidian", true, false);
      });
    }
  }

  /* ------------------------------------------------------------------------
     1. Sticky Header Scroll State + Mobile Drawer (with Escape close)
     ------------------------------------------------------------------------ */
  const navBar = document.getElementById("deck-nav");
  const menuBtn = document.getElementById("nav-menu-btn");
  const drawer = document.getElementById("mobile-drawer");

  function syncHeaderScroll() {
    if (navBar) {
      navBar.classList.toggle("scrolled", window.scrollY > 12);
    }
  }
  window.addEventListener("scroll", syncHeaderScroll, { passive: true });
  syncHeaderScroll();

  function setDrawerOpen(open, restoreFocus) {
    if (!menuBtn || !drawer) return;
    drawer.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
    if (!open && restoreFocus !== false) {
      menuBtn.focus();
    }
  }

  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", () => {
      setDrawerOpen(drawer.hidden);
    });
    drawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        if (!drawer.hidden) setDrawerOpen(false, false);
      });
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !drawer.hidden) {
        setDrawerOpen(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  const reveals = document.querySelectorAll(".reveal-up");
  if (!reducedMotion && "IntersectionObserver" in window) {
    const revIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("is-in");
            revIO.unobserve(en.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    reveals.forEach((el) => revIO.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  /* ------------------------------------------------------------------------
     3. Custom Pointer Halo & Magnetic Primary Buttons (Desktop Fine Pointer)
     ------------------------------------------------------------------------ */
  const halo = document.getElementById("pointer-halo");
  if (halo && finePointer && !reducedMotion) {
    let tx = -100, ty = -100, cx = -100, cy = -100, scale = 1, targetScale = 1;
    let rafActive = false;
    let idleTimer = null;

    function animateHalo() {
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      scale += (targetScale - scale) * 0.2;
      halo.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      if (Math.abs(tx - cx) > 0.2 || Math.abs(ty - cy) > 0.2 || Math.abs(targetScale - scale) > 0.005) {
        requestAnimationFrame(animateHalo);
      } else {
        rafActive = false;
      }
    }

    window.addEventListener("pointermove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      halo.classList.add("visible");
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => halo.classList.remove("visible"), 1100);
      const target = e.target;
      const onInteractive = Boolean(target && target.closest("a, button, summary, input, textarea"));
      const onLight = Boolean(target && target.closest(".band-light, .band-light-alt"));
      halo.classList.toggle("active", onInteractive);
      halo.classList.toggle("on-light", onLight);
      targetScale = onInteractive ? 1.32 : 1;
      if (!rafActive) {
        rafActive = true;
        requestAnimationFrame(animateHalo);
      }
    }, { passive: true });

    document.addEventListener("pointerleave", () => {
      halo.classList.remove("visible");
    });

    document.querySelectorAll("[data-magnetic]").forEach((btn) => {
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 10;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 7;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.transform = "";
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. ACT II — Scroll Storytelling Workflow (Scroll + Click Synchronized)
     ------------------------------------------------------------------------ */
  const wfBtns = Array.from(document.querySelectorAll("[data-wf-step]"));
  const wfPlates = Array.from(document.querySelectorAll("[data-wf-plate]"));
  const wfBarTitle = document.getElementById("wf-bar-title");
  const wfBarState = document.getElementById("wf-bar-state");
  const wfCaption = document.getElementById("wf-caption-text");

  const wfMeta = {
    "1": { title: "STEP 01 / 05 · Command Deck Dispatch", state: "Ctrl+N · BG001", caption: "Type a task, speak offline, or convert a phone quick note on one calm departures board." },
    "2": { title: "STEP 02 / 05 · Plan-First Review", state: "READ-ONLY · 0 FILES CHANGED", caption: "The agent inspects your repo read-only and waits for you to approve, revise, or reject the plan." },
    "3": { title: "STEP 03 / 05 · Risky Action Gate", state: "APPROVAL PAUSED · PC + PHONE", caption: "Pushes, deploys, deletes, and outside-folder writes pause in the top bar and your paired phone." },
    "4": { title: "STEP 04 / 05 · Isolated Git Worktrees", state: "CONFLICT RADAR · 0 OVERLAPS", caption: "Parallel tasks each run in their own isolated git copy so agents never overwrite each other." },
    "5": { title: "STEP 05 / 05 · 3-Way Bring In & Undo", state: "SAFETY BACKUP ARMED", caption: "Inspect line-by-line diffs, undo any file or whole turn, and merge cleanly into your main folder." },
  };

  function setWorkflowStep(stepId) {
    wfBtns.forEach((btn) => {
      const match = btn.dataset.wfStep === stepId;
      btn.setAttribute("aria-current", match ? "step" : "false");
    });
    wfPlates.forEach((plate) => {
      plate.classList.toggle("is-active", plate.dataset.wfPlate === stepId);
    });
    const m = wfMeta[stepId];
    if (m) {
      if (wfBarTitle) wfBarTitle.textContent = m.title;
      if (wfBarState) wfBarState.textContent = m.state;
      if (wfCaption) wfCaption.textContent = m.caption;
    }
  }

  wfBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setWorkflowStep(btn.dataset.wfStep || "1");
    });
  });

  if ("IntersectionObserver" in window && wfBtns.length) {
    const wfIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && en.intersectionRatio >= 0.55) {
            setWorkflowStep(en.target.dataset.wfStep || "1");
          }
        });
      },
      { rootMargin: "-22% 0px -38% 0px", threshold: [0.55] }
    );
    wfBtns.forEach((btn) => wfIO.observe(btn));
  }

  /* ------------------------------------------------------------------------
     5. ACT III Lab A — Mini Command Deck Simulator
     ------------------------------------------------------------------------ */
  const labForm = document.getElementById("lab-form");
  const labInput = document.getElementById("lab-task-input");
  const labIsland = document.getElementById("lab-island");
  const labIslandText = document.getElementById("lab-island-text");
  const labIslandDot = document.getElementById("lab-island-dot");
  const approveBtn = document.getElementById("island-approve-btn");
  const denyBtn = document.getElementById("island-deny-btn");
  const boardRows = document.getElementById("lab-board-rows");
  const traceText = document.getElementById("lab-trace-text");
  const bringInBtn = document.getElementById("trace-bringin-btn");
  const undoBtn = document.getElementById("trace-undo-btn");

  const deckState = {
    kind: "agent",
    agent: "Claude Code",
    planFirst: "on",
    copyMode: "isolated",
    nextCode: 6,
    phase: "idle", // idle | plan | approval | done | undone | merged
    activeCode: "",
    activeTitle: "",
    timer: null,
  };

  function bindSegmented(selector, key) {
    const btns = Array.from(document.querySelectorAll(selector));
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute(selector.slice(1, -1));
        deckState[key] = val;
        btns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      });
    });
  }

  bindSegmented("[data-deck-kind]", "kind");
  bindSegmented("[data-deck-agent]", "agent");
  bindSegmented("[data-deck-plan]", "planFirst");
  bindSegmented("[data-deck-copy]", "copyMode");

  document.querySelectorAll("[data-preset-task]").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (labInput) {
        labInput.value = chip.dataset.presetTask || "";
        labInput.focus();
      }
    });
  });

  function setIsland(mode, text, showApprove, approveLabel) {
    if (!labIsland || !labIslandText) return;
    labIsland.classList.toggle("alert-mode", mode === "alert");
    labIslandText.textContent = text;
    if (labIslandDot) {
      labIslandDot.style.background = mode === "alert" ? "var(--amber)" : mode === "done" ? "var(--lime)" : "var(--cyan)";
    }
    if (approveBtn && denyBtn) {
      approveBtn.hidden = !showApprove;
      denyBtn.hidden = !showApprove;
      if (approveLabel) approveBtn.textContent = approveLabel;
    }
  }

  function updateActiveRowStatus(statusClass, statusText, subText) {
    const liveRow = boardRows && boardRows.querySelector(".board-row.is-live");
    if (!liveRow) return;
    const pill = liveRow.querySelector(".status-pill");
    const sub = liveRow.querySelector(".board-sub");
    if (pill) {
      pill.className = `status-pill ${statusClass}`;
      pill.textContent = statusText;
    }
    if (sub && subText) {
      sub.textContent = subText;
    }
  }

  function prependBoardRow(code, title, sub, agentLabel, statusClass, statusText) {
    if (!boardRows) return;
    boardRows.querySelectorAll(".board-row.is-live").forEach((r) => r.classList.remove("is-live"));
    const row = document.createElement("div");
    row.className = "board-row is-live";

    const codeSpan = document.createElement("span");
    codeSpan.className = "mono";
    codeSpan.textContent = code;

    const titleWrap = document.createElement("div");
    const titleEl = document.createElement("span");
    titleEl.className = "board-title";
    titleEl.textContent = title;
    const subEl = document.createElement("span");
    subEl.className = "board-sub";
    subEl.textContent = sub;
    titleWrap.append(titleEl, subEl);

    const agentSpan = document.createElement("span");
    agentSpan.className = "mono";
    agentSpan.textContent = agentLabel;

    const pill = document.createElement("span");
    pill.className = `status-pill ${statusClass}`;
    pill.textContent = statusText;

    row.append(codeSpan, titleWrap, agentSpan, pill);
    boardRows.prepend(row);
    while (boardRows.children.length > 4) {
      boardRows.lastElementChild.remove();
    }
  }

  function enterApprovalGate() {
    deckState.phase = "approval";
    const branch = `.brigata/task-${deckState.activeCode.replace("BG00", "")}`;
    updateActiveRowStatus("st-wait", "APPROVAL", `${branch} · paused before git push`);
    setIsland("alert", `${deckState.activeCode} paused: ${deckState.agent} requested \`git push\` — approve on PC or phone`, true, "Approve once");
    if (traceText) {
      traceText.textContent = `${deckState.activeCode} · 3 files edited in ${branch} · risky command gated`;
    }
  }

  function finishTaskRun() {
    deckState.phase = "done";
    updateActiveRowStatus("st-done", "3-WAY READY", "Isolated copy complete · 0 conflicts · safety backup ready");
    setIsland("done", `${deckState.activeCode} finished cleanly — review diff, Undo turn, or Bring in (3-way)`, false);
    if (traceText) {
      traceText.textContent = `${deckState.activeCode} ready · +64 -12 across 3 files · 0 conflicts`;
    }
    if (bringInBtn) {
      bringInBtn.hidden = false;
      bringInBtn.textContent = "Bring in (3-way)";
      bringInBtn.disabled = false;
    }
    if (undoBtn) {
      undoBtn.hidden = false;
      undoBtn.textContent = "Undo whole turn";
    }
  }

  if (labForm) {
    labForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (deckState.timer) clearTimeout(deckState.timer);
      const rawTitle = (labInput ? labInput.value.trim() : "") || "Add session lock around token refresh";
      const code = `BG00${deckState.nextCode++}`;
      deckState.activeCode = code;
      deckState.activeTitle = rawTitle;
      if (bringInBtn) bringInBtn.hidden = true;
      if (undoBtn) undoBtn.hidden = true;

      if (deckState.kind === "private") {
        deckState.phase = "idle";
        prependBoardRow(code, rawTitle, "Private desk · Hard SQLite wall · 0 agents notified", "Local only", "st-priv", "PRIVATE");
        setIsland("normal", `${code} saved on Private desk — locked out of agents, Assistant, and add-ons`, false);
        if (traceText) traceText.textContent = "Private note stored in local SQLite. Zero agent access.";
        return;
      }

      const copyLabel = deckState.copyMode === "isolated" ? "Isolated copy" : "Auto copy";
      if (deckState.planFirst === "on") {
        deckState.phase = "plan";
        prependBoardRow(code, rawTitle, `${copyLabel} · Read-only plan ready (0 files touched)`, deckState.agent, "st-wait", "PLAN READY");
        setIsland("alert", `${code} Plan ready (${deckState.agent}) — 3 steps proposed, 0 files edited yet`, true, "Approve Plan");
        if (traceText) traceText.textContent = `${code} · Plan-First read-only scan complete · waiting for approval`;
      } else {
        prependBoardRow(code, rawTitle, `${copyLabel} · Running in isolated git worktree`, deckState.agent, "st-run", "RUNNING");
        setIsland("normal", `${code} running via ${deckState.agent} in isolated copy…`, false);
        if (traceText) traceText.textContent = `${code} · executing in isolated git worktree…`;
        deckState.timer = window.setTimeout(enterApprovalGate, 650);
      }
    });
  }

  if (approveBtn) {
    approveBtn.addEventListener("click", () => {
      if (deckState.phase === "plan") {
        updateActiveRowStatus("st-run", "RUNNING", "Plan approved · editing inside isolated git copy");
        setIsland("normal", `${deckState.activeCode} plan approved — ${deckState.agent} working in isolated copy…`, false);
        if (traceText) traceText.textContent = `${deckState.activeCode} · applying approved 3-step plan…`;
        deckState.timer = window.setTimeout(enterApprovalGate, 600);
      } else if (deckState.phase === "approval") {
        finishTaskRun();
      }
    });
  }

  if (denyBtn) {
    denyBtn.addEventListener("click", () => {
      deckState.phase = "done";
      updateActiveRowStatus("st-done", "KEPT LOCAL", "Risky push denied · local worktree changes preserved");
      setIsland("done", `${deckState.activeCode} command denied — edits stay safely inside your isolated copy`, false);
      if (traceText) traceText.textContent = `${deckState.activeCode} · push blocked · ready for local 3-way review`;
      if (bringInBtn) {
        bringInBtn.hidden = false;
        bringInBtn.textContent = "Bring in (3-way)";
        bringInBtn.disabled = false;
      }
      if (undoBtn) {
        undoBtn.hidden = false;
        undoBtn.textContent = "Undo whole turn";
      }
    });
  }

  if (bringInBtn) {
    bringInBtn.addEventListener("click", () => {
      deckState.phase = "merged";
      updateActiveRowStatus("st-done", "MERGED ✓", "Safety backup saved · merged into main folder cleanly");
      setIsland("done", `${deckState.activeCode} merged via 3-way Bring In — safety snapshot kept locally`, false);
      if (traceText) traceText.textContent = `${deckState.activeCode} · safety backup verified · 3-way merge complete`;
      bringInBtn.textContent = "Merged ✓";
      bringInBtn.disabled = true;
    });
  }

  if (undoBtn) {
    undoBtn.addEventListener("click", () => {
      if (deckState.phase === "undone") {
        deckState.phase = "done";
        updateActiveRowStatus("st-done", "RESTORED", "Undo reversed — safety snapshot re-applied");
        setIsland("done", `${deckState.activeCode} restored via Undo the undo`, false);
        if (traceText) traceText.textContent = `${deckState.activeCode} · changes restored from snapshot`;
        undoBtn.textContent = "Undo whole turn";
      } else {
        deckState.phase = "undone";
        updateActiveRowStatus("st-priv", "REVERTED", "Whole turn restored · safety snapshot held for Undo the undo");
        setIsland("normal", `${deckState.activeCode} reverted cleanly — click Undo the undo if you change your mind`, false);
        if (traceText) traceText.textContent = `${deckState.activeCode} · reverted cleanly · safety snapshot armed`;
        undoBtn.textContent = "Undo the undo";
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. ACT III Lab B — Multi-Agent Group Chat Simulator (Strictly Read-Only)
     ------------------------------------------------------------------------ */
  const chatFeed = document.getElementById("chat-feed");
  const chatRunBtn = document.getElementById("chat-run-btn");
  const chatPauseBtn = document.getElementById("chat-pause-btn");
  const chatToTaskBtn = document.getElementById("chat-to-task-btn");
  const chatTopicBtns = Array.from(document.querySelectorAll("[data-chat-topic]"));
  const chatAgentBtns = Array.from(document.querySelectorAll("[data-chat-agent]"));

  const chatScripts = {
    wal: {
      taskTitle: "Implement single SQLite WAL writer queue with busy_timeout=5000",
      turns: [
        { agent: "claude", name: "Claude Code", round: "Round 1", text: "Keep SQLite in WAL mode with busy_timeout=5000 and route writes through one serialized writer so parallel worktrees never collide." },
        { agent: "codex", name: "OpenAI Codex", round: "Round 1", text: "Pair that with wal_autocheckpoint=1000 and an idle passive checkpoint so the WAL stays compact during multi-agent bursts." },
        { agent: "gemini", name: "Gemini CLI", round: "Round 2", text: "Add a 4-worker concurrency test plus mid-write kill recovery check to prove zero partial rows on restart." },
      ],
    },
    worktree: {
      taskTitle: "Add symbol-level conflict radar across active git worktrees",
      turns: [
        { agent: "claude", name: "Claude Code", round: "Round 1", text: "Diff changed file lists across active worktrees every time a turn finishes so overlapping edits flag on the board immediately." },
        { agent: "codex", name: "OpenAI Codex", round: "Round 1", text: "Before 3-way Bring In, snapshot dirty main-folder files and refuse silent overwrite if the user edited the same path." },
        { agent: "gemini", name: "Gemini CLI", round: "Round 2", text: "Lock dirty or unmerged copies from auto-prune so cleanup only deletes verified merged worktrees." },
      ],
    },
    voice: {
      taskTitle: "Keep offline voice packs checksum-verified with custom drive folder",
      turns: [
        { agent: "claude", name: "Claude Code", round: "Round 1", text: "Keep the installer at ~6.8 MB by downloading optional voice packs on demand and verifying SHA-256 before unpack." },
        { agent: "codex", name: "OpenAI Codex", round: "Round 1", text: "Check free disk space (2x pack size + 2 GB) first and allow an optional secondary drive folder like D:\\BrigataVoice." },
        { agent: "gemini", name: "Gemini CLI", round: "Round 2", text: "Fall back cleanly to Windows built-in offline English (Win+H) when no pack is downloaded and delete temp audio clips right away." },
      ],
    },
  };

  let chatTopic = "wal";
  let chatPaused = false;
  let chatStepIdx = 0;
  let chatTimer = null;
  let activeChatAgents = new Set(["claude", "codex", "gemini"]);

  chatTopicBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      chatTopic = btn.dataset.chatTopic || "wal";
      chatTopicBtns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      startGroupChat();
    });
  });

  chatAgentBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.chatAgent;
      if (activeChatAgents.has(id) && activeChatAgents.size <= 2) return; // keep at least 2 agents
      if (activeChatAgents.has(id)) {
        activeChatAgents.delete(id);
        btn.setAttribute("aria-pressed", "false");
      } else {
        activeChatAgents.add(id);
        btn.setAttribute("aria-pressed", "true");
      }
    });
  });

  function appendChatMsg(turn) {
    if (!chatFeed) return;
    const el = document.createElement("div");
    el.className = `chat-msg from-${turn.agent}`;
    const head = document.createElement("div");
    head.className = "chat-msg-head";
    const who = document.createElement("span");
    who.textContent = turn.name;
    const rnd = document.createElement("span");
    rnd.textContent = `${turn.round} · Read-only`;
    head.append(who, rnd);
    const body = document.createElement("div");
    body.textContent = turn.text;
    el.append(head, body);
    chatFeed.appendChild(el);
  }

  function stepGroupChat() {
    const script = chatScripts[chatTopic] || chatScripts.wal;
    const filtered = script.turns.filter((t) => activeChatAgents.has(t.agent));
    if (chatPaused || chatStepIdx >= filtered.length) return;
    appendChatMsg(filtered[chatStepIdx]);
    chatStepIdx += 1;
    if (chatStepIdx < filtered.length) {
      chatTimer = window.setTimeout(stepGroupChat, 620);
    }
  }

  function startGroupChat() {
    if (chatTimer) clearTimeout(chatTimer);
    chatPaused = false;
    chatStepIdx = 0;
    if (chatPauseBtn) chatPauseBtn.textContent = "Pause";
    if (chatFeed) chatFeed.innerHTML = "";
    stepGroupChat();
  }

  if (chatRunBtn) {
    chatRunBtn.addEventListener("click", startGroupChat);
  }
  if (chatPauseBtn) {
    chatPauseBtn.addEventListener("click", () => {
      chatPaused = !chatPaused;
      chatPauseBtn.textContent = chatPaused ? "Resume" : "Pause";
      if (!chatPaused) stepGroupChat();
    });
  }
  if (chatToTaskBtn) {
    chatToTaskBtn.addEventListener("click", () => {
      const script = chatScripts[chatTopic] || chatScripts.wal;
      if (labInput) {
        labInput.value = script.taskTitle;
        labInput.focus();
      }
      const deckEl = document.getElementById("deck-lab");
      if (deckEl) deckEl.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    });
  }

  /* ------------------------------------------------------------------------
     7. ACT III Lab B — Offline Voice Typing Waveform + Mini Element Picker
     ------------------------------------------------------------------------ */
  const micBtn = document.getElementById("voice-mic-btn");
  const waveBars = document.getElementById("voice-wave-bars");
  const voiceTranscript = document.getElementById("voice-transcript");
  const voicePackBtns = Array.from(document.querySelectorAll("[data-voice-pack]"));

  let voiceRunning = false;
  let voiceInterval = null;
  let voicePackLabel = "Standard (~190 MB)";
  const voiceSample = "Run tests in an isolated copy and pause before merging into main.";

  voicePackBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      voicePackLabel = btn.dataset.voicePack || "Standard (~190 MB)";
      voicePackBtns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      if (voiceTranscript && !voiceRunning) {
        voiceTranscript.textContent = `Pack selected: ${voicePackLabel} · Audio stays strictly on your PC.`;
      }
    });
  });

  if (micBtn && waveBars && voiceTranscript) {
    micBtn.addEventListener("click", () => {
      if (voiceInterval) clearInterval(voiceInterval);
      voiceRunning = !voiceRunning;
      micBtn.setAttribute("aria-pressed", String(voiceRunning));
      waveBars.classList.toggle("is-live", voiceRunning);
      if (!voiceRunning) {
        voiceTranscript.textContent = `Stopped · Temporary clip deleted · Ready (${voicePackLabel}).`;
        return;
      }
      let idx = 0;
      voiceTranscript.textContent = "";
      voiceInterval = window.setInterval(() => {
        idx += 3;
        voiceTranscript.textContent = `"${voiceSample.slice(0, idx)}"`;
        if (idx >= voiceSample.length) {
          clearInterval(voiceInterval);
          voiceRunning = false;
          micBtn.setAttribute("aria-pressed", "false");
          waveBars.classList.remove("is-live");
          voiceTranscript.textContent = `"${voiceSample}" — Transcribed offline (${voicePackLabel}).`;
        }
      }, 45);
    });
  }

  // Mini Browser Preview Element Picker
  const pickNodes = Array.from(document.querySelectorAll("[data-pick-node]"));
  const pickerReadout = document.getElementById("picker-readout");
  const pickerAttachBtn = document.getElementById("picker-attach-btn");
  let selectedNodeSpec = "section.billing-table (412×228)";

  pickNodes.forEach((node) => {
    node.addEventListener("click", () => {
      selectedNodeSpec = node.dataset.pickNode || selectedNodeSpec;
      pickNodes.forEach((n) => n.setAttribute("aria-pressed", n === node ? "true" : "false"));
      if (pickerReadout) {
        pickerReadout.textContent = `Picked: ${selectedNodeSpec}`;
      }
    });
  });

  if (pickerAttachBtn) {
    pickerAttachBtn.addEventListener("click", () => {
      if (labInput) {
        labInput.value = `Inspect and polish @element(${selectedNodeSpec}) spacing`;
        labInput.focus();
      }
      if (pickerReadout) {
        pickerReadout.textContent = `Attached ${selectedNodeSpec} to Command Deck prompt`;
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. ACT IV — T06 Typographic Index & Hover-Reveal Stage
     ------------------------------------------------------------------------ */
  const indexRows = Array.from(document.querySelectorAll("[data-index-item]"));
  const indexImgs = Array.from(document.querySelectorAll("[data-index-img]"));
  const indexTitle = document.getElementById("index-plate-title");
  const indexDesc = document.getElementById("index-plate-desc");
  const indexFacts = document.getElementById("index-plate-facts");

  const indexData = {
    canvas: {
      title: "Canvas & Focus Mode",
      desc: "Arrange notes, tasks, and interactive cards freely on a zoomable board with arrows, Ctrl+G grouping, and standard .canvas files. Switch to Focus Mode for split, stage, strip, tiles, or wall layouts.",
      facts: ["Ctrl+G grouping", "Standard .canvas", "Saved Focus layouts", "Ctrl+Z / Ctrl+Y"],
    },
    vault: {
      title: "Local Vault, Markdown & Offline Diagrams",
      desc: "Opt into Local Vault to keep plain Markdown copies of notes, canvases, and layouts in a local folder that opens cleanly in Obsidian. Render Mermaid and .excalidraw diagrams offline, with 72-hour trash restore.",
      facts: ["Obsidian-compatible", "[[wikilinks]] & backlinks", "Offline Mermaid", "72h Trash restore"],
    },
    browser: {
      title: "Built-In Browser Preview & Element Picker",
      desc: "Open a local web app right beside your tasks (Ctrl+Shift+B), flip desktop/mobile viewports, and click Pick element to attach the exact DOM context and thumbnail to a task.",
      facts: ["Desktop & Mobile presets", "DOM Element Picker", "Isolated cookies", "1-click Clear data"],
    },
    connections: {
      title: "Connections & One-Click GitHub Sign-In",
      desc: "Sign in to GitHub in one click using a short browser code with Brigata's built-in public app ID. Every connection defaults to Ask before making changes and scopes strictly to chosen projects.",
      facts: ["One-click GitHub code", "Windows DPAPI secrets", "Ask-before-write default", "Per-project scope"],
    },
    routines: {
      title: "Routines, Slash Commands & bg-ctl",
      desc: "Schedule recurring or event-triggered tasks with quiet hours, skip-on-battery, and daily caps. Steer runs with /plan, /review, /undo, and /fanout, or automate from any terminal with bg-ctl.",
      facts: ["Quiet hours & caps", "16 slash commands", "bg-ctl CLI helper", "Assistant safety wall"],
    },
    health: {
      title: "14 Themes & Laptop PC Health",
      desc: "Ships with 14 readable themes (Obsidian default) plus VS Code and Obsidian theme import with automatic contrast checks. Monitor free RAM, drive space, Battery Saver caps, and Brigata-only background processes.",
      facts: ["14 WCAG-checked themes", "VS Code / Obsidian import", "Battery Saver caps", "6.8 MB installer"],
    },
  };

  function activateIndexItem(key) {
    indexRows.forEach((row) => {
      row.setAttribute("aria-selected", row.dataset.indexItem === key ? "true" : "false");
    });
    indexImgs.forEach((img) => {
      img.classList.toggle("is-active", img.dataset.indexImg === key);
    });
    const d = indexData[key];
    if (d) {
      if (indexTitle) indexTitle.textContent = d.title;
      if (indexDesc) indexDesc.textContent = d.desc;
      if (indexFacts) {
        indexFacts.innerHTML = "";
        d.facts.forEach((f) => {
          const span = document.createElement("span");
          span.className = "fact-pill";
          span.textContent = f;
          indexFacts.appendChild(span);
        });
      }
    }
  }

  indexRows.forEach((row) => {
    const key = row.dataset.indexItem || "canvas";
    row.addEventListener("click", () => activateIndexItem(key));
    row.addEventListener("mouseenter", () => {
      if (finePointer) activateIndexItem(key);
    });
    row.addEventListener("focus", () => activateIndexItem(key));
  });

  /* ------------------------------------------------------------------------
     9. ACT VI — Phone Companion Interactive View Toggle
     ------------------------------------------------------------------------ */
  const phoneBtns = Array.from(document.querySelectorAll("[data-phone-view]"));
  const phoneOverlay = document.getElementById("phone-notes-overlay");

  phoneBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.phoneView;
      phoneBtns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      if (phoneOverlay) {
        phoneOverlay.classList.toggle("is-visible", view === "notes");
        phoneOverlay.setAttribute("aria-hidden", view === "notes" ? "false" : "true");
      }
    });
  });

  /* ------------------------------------------------------------------------
     10. ACT IX — Early Access Request Form (Web3Forms)
     ------------------------------------------------------------------------ */
  const W3KEY = "40acba38-946d-4b86-b378-d6985ee4fbc7";
  const eaForm = document.getElementById("early-access-form");
  const eaEmail = document.getElementById("ea-email");
  const eaName = document.getElementById("ea-name");
  const eaUse = document.getElementById("ea-use");
  const eaBot = document.getElementById("ea-bot");
  const eaEmailErr = document.getElementById("ea-email-err");
  const eaSubmit = document.getElementById("ea-submit");
  const eaStatus = document.getElementById("ea-status");
  const eaStatusText = document.getElementById("ea-status-text");
  const eaRetry = document.getElementById("ea-retry");

  if (eaForm && eaEmail && eaSubmit && eaStatus && eaStatusText) {
    let eaSending = false;
    const origSubmitLabel = eaSubmit.textContent.trim() || "Get early access";

    function setEmailError(msg) {
      if (msg) {
        eaEmail.setAttribute("aria-invalid", "true");
        if (eaEmailErr) {
          eaEmailErr.textContent = msg;
          eaEmailErr.hidden = false;
        }
      } else {
        eaEmail.removeAttribute("aria-invalid");
        if (eaEmailErr) {
          eaEmailErr.textContent = "";
          eaEmailErr.hidden = true;
        }
      }
    }

    function setFormStatus(kind, msg) {
      if (!kind) {
        eaStatus.hidden = true;
        eaStatus.className = "ea-status";
        eaStatusText.textContent = "";
        if (eaRetry) eaRetry.hidden = true;
        return;
      }
      eaStatus.hidden = false;
      eaStatus.className = `ea-status ${kind === "ok" ? "is-ok" : "is-err"}`;
      eaStatusText.textContent = msg;
      if (eaRetry) eaRetry.hidden = kind !== "err";
    }

    eaEmail.addEventListener("input", () => {
      if (eaEmail.getAttribute("aria-invalid") === "true") {
        setEmailError("");
      }
    });

    function submitEarlyAccess() {
      if (eaSending) return;
      if (eaBot && eaBot.checked) return;

      const email = eaEmail.value.trim();
      const name = eaName ? eaName.value.trim() : "";
      const useCase = eaUse ? eaUse.value.trim() : "";

      if (!email) {
        setEmailError("Please enter your email address.");
        setFormStatus("", "");
        eaEmail.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setEmailError("Please enter a valid email address.");
        setFormStatus("", "");
        eaEmail.focus();
        return;
      }

      setEmailError("");
      setFormStatus("", "");
      eaSending = true;
      eaSubmit.disabled = true;
      eaSubmit.setAttribute("aria-busy", "true");
      eaSubmit.textContent = "Sending…";

      fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: W3KEY,
          subject: "Brigata early access - " + email,
          from_name: "XniperBuilds Brigata Early Access",
          email: email,
          name: name || "—",
          use_case: useCase || "—",
        }),
      })
        .then((res) => {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then((data) => {
          if (data && data.success) {
            eaForm.reset();
            setEmailError("");
            setFormStatus("ok", "You're on the list - check your email soon");
          } else {
            setFormStatus("err", "Could not send right now — please try again.");
          }
        })
        .catch(() => {
          setFormStatus("err", "Could not send right now — please try again.");
        })
        .finally(() => {
          eaSending = false;
          eaSubmit.disabled = false;
          eaSubmit.setAttribute("aria-busy", "false");
          eaSubmit.textContent = origSubmitLabel;
        });
    }

    eaForm.addEventListener("submit", (e) => {
      e.preventDefault();
      submitEarlyAccess();
    });

    if (eaRetry) {
      eaRetry.addEventListener("click", () => {
        submitEarlyAccess();
      });
    }
  }
})();
