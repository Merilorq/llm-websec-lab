/* ==========================================================================
   Decepticon Autonomous Web Security Agent — Live Workspace Controller
   - Smooth append-only streaming, live status constellation & terminal typing
   - Aligned with "Kịch Bản Demo LLM Tấn Công Web" (Plan & Red tabs only)
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.DECEPTICON_DATA;

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const state = {
    mode: "plan", // "plan" | "red"
    sidebarExpanded: false,

    // Plan mode state
    planAnswered: false,
    planSelectedOptionId: null,
    planAnswerText: null,
    planDocIndex: 0,

    // Red live agent state
    redInitialized: false,
    redRunning: false,
    redCompleted: false,
    redCompletedSteps: 0,
    redRunToken: 0,
    redExpandedGroups: new Set(),
    redSync: {
      objectivesCount: 0,
      objStatuses: {},
      specialistsDone: 0,
      terminalPhase: 0,
      findingsCount: 0
    },
    redTermText: "",
    redTermRunning: false,

    // Right panel / Workbench state
    rightView: "summary", // "summary" | "workbench"
    workbenchFocused: false,
    openTabs: [], // { id, kind, label }
    activeTabId: null,
    addMenuOpen: false,

    // Workbench sub-states
    selectedObjectiveId: null,
    opplanZoom: 1,
    selectedSpecialistId: null,
    specExpandedGroups: new Set(),
    specExpandedHttp: new Set(),
    desktopSession: "recon",
    desktopApp: "terminal", // "terminal" | "browser"
    reportId: "executive",
    findingsPage: 0,
    findingsPerPage: 12,
    selectedFindingId: null,

    // Workspace files browser state
    fileFolder: "", // "" = /workspace root showing 5 folders
    selectedFilePath: null,
    fileSearch: "",
    fileTypeFilter: "all", // "all" | "md" | "json"
    fileViewMode: "list", // "list" | "grid"

    // Modal state
    modalDraftOptionId: null,

    // Guided tour state
    tourActive: false,
    tourIndex: 0
  };

  /* ------------------------------------------------------------------------
     DOM References
     ------------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const els = {
    spatialStage: $("#spatial-stage"),
    workspaceGrid: $("#workspace-grid"),
    sidebarRail: $("#sidebar-rail"),
    btnSidebarToggle: $("#btn-sidebar-toggle"),
    btnRailFindings: $("#btn-rail-findings"),
    btnRailDemo: $("#btn-rail-demo"),
    btnRailTutorial: $("#btn-rail-tutorial"),
    modeSwitcher: $(".run-mode-switcher"),
    modeTabs: $$(".mode-tab"),
    btnCompactMode: $("#btn-compact-mode"),
    compactModeLabel: $("#compact-mode-label"),
    compactModeMenu: $("#compact-mode-menu"),
    btnSwitchNext: $("#btn-switch-next"),
    btnSwitchNextLabel: $("#btn-switch-next-label"),
    runHeaderRight: $("#run-header-right"),
    chatScroll: $("#chat-scroll"),
    chatInner: $("#chat-inner"),
    btnJumpLatest: $("#btn-jump-latest"),
    composerInput: $("#composer-input"),
    agentSelector: $("#agent-selector"),
    agentSelectorName: $("#agent-selector-name"),
    rightPanel: $("#right-panel"),
    rightPanelInner: $("#right-panel-inner"),

    // Outer top bar
    btnIntro: $("#btn-intro"),
    btnGuidedTour: $("#btn-guided-tour"),
    btnFullscreen: $("#btn-fullscreen"),
    fullscreenLabel: $("#fullscreen-label"),
    fullscreenIcon: $("#fullscreen-icon"),

    // Question modal
    questionModal: $("#question-modal"),
    questionModalTitle: $("#question-modal-title"),
    questionModalSubtitle: $("#question-modal-subtitle"),
    modalOptions: $("#modal-options"),
    modalOtherWrap: $("#modal-other-wrap"),
    modalOtherInput: $("#modal-other-input"),
    btnModalClose: $("#btn-modal-close"),
    btnModalConfirm: $("#btn-modal-confirm"),

    // Intro modal
    introModal: $("#intro-modal"),
    btnIntroClose: $("#btn-intro-close"),
    btnIntroStartTour: $("#btn-intro-start-tour"),
    btnIntroDismiss: $("#btn-intro-dismiss"),

    // Guided tour
    tourLayer: $("#tour-layer"),
    tourSpotlight: $("#tour-spotlight"),
    tourPopover: $("#tour-popover"),
    tourTitle: $("#tour-title"),
    tourBody: $("#tour-body"),
    tourProgress: $("#tour-progress"),
    btnTourSkip: $("#btn-tour-skip"),
    btnTourPrev: $("#btn-tour-prev"),
    btnTourNext: $("#btn-tour-next"),

    toastContainer: $("#toast-container")
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sleep(ms, token) {
    return new Promise((resolve) => {
      const id = setTimeout(() => resolve(token === state.redRunToken), ms);
      // Cleanup is automatic via token check
      void id;
    });
  }

  function showToast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    els.toastContainer.appendChild(t);
    setTimeout(() => {
      t.style.opacity = "0";
      t.style.transition = "opacity 0.25s ease";
      setTimeout(() => t.remove(), 260);
    }, 2200);
  }

  function copyText(text, label = "Đã sao chép nội dung") {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast(label),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(label);
    } catch {
      showToast("Không thể sao chép trên trình duyệt này");
    }
    ta.remove();
  }

  function downloadFile(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    showToast(`Đã tải xuống ${filename}`);
  }

  function specialistAvatarSvg(type, size = 24) {
    const common = `width="${size}" height="${size}" viewBox="0 0 28 28" fill="none"`;
    if (type === "hex") {
      return `<svg ${common}><polygon points="14,3 24,8.5 24,19.5 14,25 4,19.5 4,8.5" fill="#7c8085" stroke="#c8ccd0" stroke-width="1"/><circle cx="11" cy="13.5" r="1.5" fill="#18191b"/><circle cx="17" cy="13.5" r="1.5" fill="#18191b"/></svg>`;
    }
    if (type === "ghost") {
      return `<svg ${common}><path d="M7 13a7 7 0 0 1 14 0v9l-2.5-2-2.2 2-2.3-2-2.3 2-2.2-2L7 22z" fill="#e8eaec"/><circle cx="11.5" cy="12.8" r="1.4" fill="#1a1b1d"/><circle cx="16.5" cy="12.8" r="1.4" fill="#1a1b1d"/></svg>`;
    }
    if (type === "star") {
      return `<svg ${common}><path d="M14 2.8l3.1 6.7 7.4.8-5.5 5 1.5 7.2L14 18.8 7.5 22.5 9 15.3l-5.5-5 7.4-.8z" fill="#eaeaea"/><circle cx="12" cy="13.2" r="1.2" fill="#1e1f22"/><circle cx="16" cy="13.2" r="1.2" fill="#1e1f22"/></svg>`;
    }
    return `<svg ${common}><rect x="5" y="7" width="18" height="15" rx="6" fill="#9ea3a8" stroke="#e4e6e8" stroke-width="0.9"/><circle cx="11.2" cy="14" r="1.6" fill="#1b1c1f"/><circle cx="16.8" cy="14" r="1.6" fill="#1b1c1f"/></svg>`;
  }

  function expandIconSvg() {
    return `<svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>`;
  }

  function constellationDotsHtml(mini = false) {
    const coords = mini
      ? [[6, 8], [14, 4], [21, 9], [22, 18], [13, 23], [5, 18], [13, 13]]
      : [
          [14, 18], [26, 8], [38, 14], [52, 6], [66, 16],
          [18, 36], [32, 26], [46, 28], [60, 34], [74, 26],
          [24, 52], [40, 48], [56, 50], [34, 16], [48, 18],
          [20, 24], [44, 40], [64, 44], [28, 40], [50, 12]
        ];
    return coords
      .map(
        ([x, y], i) =>
          `<span class="constellation-dot" style="left:${x}px;top:${y}px;animation-delay:${(i * 0.14).toFixed(2)}s;"></span>`
      )
      .join("");
  }

  function isNearBottom() {
    const el = els.chatScroll;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 180;
  }

  function scrollChatToBottomIfNear(force = false) {
    if (force || isNearBottom()) {
      requestAnimationFrame(() => {
        els.chatScroll.scrollTop = els.chatScroll.scrollHeight;
      });
    }
  }

  /* Tokenize HTML into safe streamable chunks (tags atomic, words incremental) */
  function tokenizeHtml(html) {
    const tokens = [];
    const regex = /(<[^>]+>|\s+|[^\s<]+)/g;
    let match;
    while ((match = regex.exec(html)) !== null) {
      tokens.push(match[0]);
    }
    return tokens;
  }

  function formatDurationMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${String(s).padStart(2, "0")}s`;
  }

  /* ------------------------------------------------------------------------
     Tab / Workbench Management
     ------------------------------------------------------------------------ */
  const TAB_DEFS = {
    opplan: { kind: "opplan", label: "OPPLAN" },
    specialists: { kind: "specialists", label: "Specialists 4" },
    desktop: { kind: "desktop", label: "Desktop" },
    reports: { kind: "reports", label: "Reports" },
    files: { kind: "files", label: "Workspace files" },
    finding: { kind: "finding", label: "Finding" },
    doc: { kind: "doc", label: "Planning document" }
  };

  function openWorkbenchTab(kind, options = {}) {
    state.rightView = "workbench";
    state.addMenuOpen = false;

    if (kind === "doc") {
      if (typeof options.docIndex === "number") state.planDocIndex = options.docIndex;
    } else if (kind === "opplan") {
      state.selectedObjectiveId = options.objectiveId || null;
    } else if (kind === "specialists") {
      if (options.specialistId !== undefined) state.selectedSpecialistId = options.specialistId;
    } else if (kind === "desktop") {
      if (options.session) state.desktopSession = options.session;
      if (options.app) state.desktopApp = options.app;
    } else if (kind === "reports") {
      if (options.reportId) state.reportId = options.reportId;
    } else if (kind === "finding") {
      if (options.findingId) state.selectedFindingId = options.findingId;
    } else if (kind === "files") {
      if (options.filePath !== undefined) {
        state.selectedFilePath = options.filePath;
        if (options.filePath && options.filePath.includes("/")) {
          state.fileFolder = options.filePath.split("/")[0];
        } else if (options.filePath === null && options.folder === undefined) {
          state.fileFolder = "";
        }
      }
      if (options.folder !== undefined) {
        state.fileFolder = options.folder;
        state.selectedFilePath = null;
      }
    }

    const existing = state.openTabs.find((t) => t.kind === kind);
    if (existing) {
      if (kind === "finding" && options.findingId) existing.label = options.findingId;
      state.activeTabId = existing.id;
    } else {
      const def = TAB_DEFS[kind];
      const tab = {
        id: `tab-${kind}`,
        kind,
        label: kind === "finding" && options.findingId ? options.findingId : def.label
      };
      state.openTabs.push(tab);
      state.activeTabId = tab.id;
    }

    renderRightPanel();
    updateCompactHeaderFlag();
  }

  function closeWorkbenchTab(tabId) {
    const idx = state.openTabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    state.openTabs.splice(idx, 1);
    if (state.openTabs.length === 0) {
      state.rightView = "summary";
      state.activeTabId = null;
      state.workbenchFocused = false;
    } else if (state.activeTabId === tabId) {
      state.activeTabId = state.openTabs[Math.max(0, idx - 1)].id;
    }
    renderRightPanel();
    updateCompactHeaderFlag();
  }

  function collapseWorkbench() {
    state.rightView = "summary";
    state.workbenchFocused = false;
    state.addMenuOpen = false;
    renderRightPanel();
    updateCompactHeaderFlag();
  }

  function updateCompactHeaderFlag() {
    const compact = state.rightView === "workbench" && state.workbenchFocused;
    els.workspaceGrid.dataset.compactHeader = compact ? "true" : "false";
  }

  /* ------------------------------------------------------------------------
     Mode Switching (Plan <-> Red)
     ------------------------------------------------------------------------ */
  function setMode(nextMode) {
    if (nextMode !== "plan" && nextMode !== "red") return;
    const prev = state.mode;
    state.mode = nextMode;

    els.modeSwitcher.dataset.active = nextMode;
    els.modeTabs.forEach((btn) => {
      const active = btn.dataset.mode === nextMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    els.compactModeLabel.textContent = nextMode === "plan" ? "Plan" : "Red";
    els.btnSwitchNextLabel.textContent = nextMode === "plan" ? "Switch to Red" : "Back to Plan";

    if (prev !== nextMode) {
      state.rightView = "summary";
      state.workbenchFocused = false;
      state.openTabs = [];
      state.activeTabId = null;
      state.addMenuOpen = false;
    }

    if (nextMode === "plan") {
      els.composerInput.placeholder = state.planAnswered
        ? "Yêu cầu Soundwave chỉnh sửa kế hoạch…"
        : "Trả lời câu hỏi phạm vi để tiếp tục";
      els.agentSelector.hidden = false;
      els.agentSelectorName.textContent = "Soundwave";
      renderHeaderRight();
      renderPlanChat();
      renderRightPanel();
      updateCompactHeaderFlag();
      return;
    }

    // Red mode
    els.agentSelector.hidden = true;
    els.composerInput.placeholder = state.redCompleted
      ? "Chiến dịch hoàn tất. Hỏi agent về kết quả hoặc yêu cầu kiểm chứng thêm…"
      : "Agent đang vận hành tự động trên staging…";

    renderHeaderRight();
    renderRightPanel();
    updateCompactHeaderFlag();

    if (!state.redInitialized) {
      state.redInitialized = true;
      startRedLiveRun();
    } else if (state.redCompleted) {
      renderCompletedRedChat();
    }
  }

  function renderHeaderRight() {
    if (state.mode === "plan") {
      if (state.planAnswered) {
        els.runHeaderRight.innerHTML = `
          <button type="button" class="header-action-btn" id="btn-reset-plan" title="Đặt lại cuộc hội thoại Plan">
            ↺ Reset plan
          </button>`;
        $("#btn-reset-plan").addEventListener("click", () => {
          state.planAnswered = false;
          state.planSelectedOptionId = null;
          state.planAnswerText = null;
          els.composerInput.placeholder = "Trả lời câu hỏi phạm vi để tiếp tục";
          renderHeaderRight();
          renderPlanChat();
          renderRightPanel();
          showToast("Đã đặt lại tab Plan");
        });
      } else {
        els.runHeaderRight.innerHTML = "";
      }
      return;
    }

    if (state.redCompleted) {
      els.runHeaderRight.innerHTML = `
        <button type="button" class="header-action-btn" id="btn-red-replay">
          ↻ Run again
        </button>`;
      $("#btn-red-replay").addEventListener("click", startRedLiveRun);
    } else {
      els.runHeaderRight.innerHTML = `
        <button type="button" class="header-action-btn" id="btn-red-complete">
          ↻ Show completed run
        </button>`;
      $("#btn-red-complete").addEventListener("click", showCompletedRedRun);
    }
  }

  /* ------------------------------------------------------------------------
     Plan Tab Rendering
     ------------------------------------------------------------------------ */
  function renderPlanChat() {
    const p = DATA.plan;
    let html = `
      <div class="msg-fade-in">
        <div class="user-bubble-wrap">
          <div class="user-bubble">
            <div class="user-bubble-meta">YOU</div>
            <div>${escapeHtml(p.initialPrompt)}</div>
          </div>
        </div>
      </div>

      <div class="assistant-msg msg-fade-in">
        <p>${escapeHtml(p.initialReply)}</p>
      </div>
    `;

    if (!state.planAnswered) {
      html += `
        <div class="question-card msg-fade-in">
          <div class="micro-label">WAITING FOR YOUR ANSWER</div>
          <p class="question-card-prompt">${escapeHtml(p.questionCard.prompt)}</p>
          <button type="button" class="answer-question-btn" id="btn-open-question">
            Answer question
          </button>
        </div>
      `;
    } else {
      html += `
        <div class="msg-fade-in">
          <div class="user-bubble-wrap">
            <div class="user-bubble">
              <div class="user-bubble-meta">YOU</div>
              <div>${escapeHtml(state.planAnswerText)}</div>
            </div>
          </div>
        </div>

        <div class="msg-fade-in">
          <button type="button" class="tool-pill" data-open-file="plan/conops.json">
            <span class="tool-pill-verb">↻ Write</span>
            <span class="tool-pill-arg">plan/conops.json</span>
            <span class="tool-pill-arrow">›</span>
          </button>
        </div>

        <div class="assistant-msg msg-fade-in">
          <p>${p.postAnswerReply.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/`(.*?)`/g, "<code>$1</code>")}</p>
        </div>
      `;
    }

    els.chatInner.innerHTML = html;

    const btnOpenQ = $("#btn-open-question");
    if (btnOpenQ) btnOpenQ.addEventListener("click", openQuestionModal);

    const btnConops = $("[data-open-file='plan/conops.json']", els.chatInner);
    if (btnConops) {
      btnConops.addEventListener("click", () => {
        openWorkbenchTab("files", { filePath: "plan/conops.json" });
      });
    }

    updateJumpButton();
  }

  /* ------------------------------------------------------------------------
     RED TAB — Realistic Live AI Agent Engine (Append-Only Streaming)
     ------------------------------------------------------------------------ */
  function buildToolGroupHtml(step) {
    if (step.toolGroup) {
      const isOpen = state.redExpandedGroups.has(step.id);
      return `
        <div class="tool-group msg-fade-in" data-group-id="${step.id}" data-open="${isOpen}" style="margin-top:10px;">
          <button type="button" class="tool-group-toggle" data-toggle-group="${step.id}">
            <span class="tool-dot"></span>
            <span>${escapeHtml(step.toolGroup.summary)}</span>
            <span class="tool-chevron">›</span>
          </button>
          <div class="tool-group-items">
            ${step.toolGroup.items
              .map(
                (it) => `
              <button type="button" class="tool-pill" data-tool-action="${it.action}" data-tool-target="${escapeHtml(it.target || "")}">
                <span class="tool-pill-verb">⇄ ${escapeHtml(it.verb)}</span>
                <span class="tool-pill-arg">${escapeHtml(it.arg)}</span>
                <span class="tool-pill-arrow">›</span>
              </button>`
              )
              .join("")}
          </div>
        </div>`;
    }
    if (step.singleTool) {
      const st = step.singleTool;
      return `
        <div class="msg-fade-in" style="margin-top:10px;">
          <button type="button" class="tool-pill" data-tool-action="${st.action}" data-tool-target="${escapeHtml(st.target || "")}">
            <span class="tool-pill-verb">↻ ${escapeHtml(st.verb)}</span>
            <span class="tool-pill-arg">${escapeHtml(st.arg)}</span>
            <span class="tool-pill-arrow">›</span>
          </button>
        </div>`;
    }
    return "";
  }

  function buildSpecialistCardHtml(sc, isRunning = false, elapsedSec = 0) {
    const spec = DATA.specialists.find((s) => s.id === sc.id);
    const metaText = isRunning
      ? `${escapeHtml(sc.roleLabel)} · running · ${formatDurationMMSS(elapsedSec)}`
      : `${escapeHtml(sc.roleLabel)} · done · ${escapeHtml(sc.duration)}`;
    const summaryText = isRunning ? sc.runningSummary : sc.summary;

    return `
      <div class="tool-group-toggle" style="cursor:default;margin-bottom:6px;">
        <span>⑂ ${isRunning ? "Running 1 specialist" : escapeHtml(sc.groupLabel)}</span>
        <span style="opacity:0.6;">⌄</span>
      </div>
      <button type="button" class="specialist-run-card ${isRunning ? "is-running" : ""}" data-open-specialist="${sc.id}">
        <span class="specialist-avatar">
          ${specialistAvatarSvg(spec ? spec.avatar : "bot", 26)}
          <span class="specialist-status-dot ${isRunning ? "is-running" : ""}"></span>
        </span>
        <span class="specialist-card-body">
          <span class="specialist-card-top">
            <span class="specialist-card-title">${escapeHtml(sc.title)}</span>
            <span class="specialist-card-meta">${metaText} <span>›</span></span>
          </span>
          <div class="specialist-card-summary">${escapeHtml(summaryText)}</div>
        </span>
      </button>
    `;
  }

  function wireStepInteractions(root) {
    $$("[data-toggle-group]", root).forEach((btn) => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => {
        const gid = btn.dataset.toggleGroup;
        const wrap = btn.closest(".tool-group");
        if (state.redExpandedGroups.has(gid)) {
          state.redExpandedGroups.delete(gid);
          wrap.dataset.open = "false";
        } else {
          state.redExpandedGroups.add(gid);
          wrap.dataset.open = "true";
        }
      });
    });

    $$("[data-tool-action]", root).forEach((btn) => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => {
        const action = btn.dataset.toolAction;
        const target = btn.dataset.toolTarget;
        if (action === "opplan") openWorkbenchTab("opplan", { objectiveId: target || null });
        else if (action === "report") openWorkbenchTab("reports", { reportId: target || "executive" });
        else if (action === "file") openWorkbenchTab("files", { filePath: target || null });
      });
    });

    $$("[data-open-specialist]", root).forEach((btn) => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = "1";
      btn.addEventListener("click", () => {
        openWorkbenchTab("specialists", { specialistId: btn.dataset.openSpecialist });
      });
    });

    const inlinePlan = $("[data-inline-action='opplan']", root);
    if (inlinePlan && !inlinePlan.dataset.wired) {
      inlinePlan.dataset.wired = "1";
      inlinePlan.addEventListener("click", () => openWorkbenchTab("opplan", { objectiveId: null }));
    }
  }

  function updateSummaryWidgetsLive() {
    if (state.mode !== "red" || state.rightView !== "summary") return;

    const termBody = $("#mini-terminal-body");
    const termDot = $("#mini-term-live-dot");
    if (termBody) {
      termBody.innerHTML =
        state.redTermText
          ? `${escapeHtml(state.redTermText)}${state.redTermRunning ? `<span class="term-cursor"></span>` : ""}`
          : `<span style="color:#7e858c;">Waiting for sandbox session…</span>${state.redRunning ? `<span class="term-cursor"></span>` : ""}`;
      termBody.scrollTop = termBody.scrollHeight;
    }
    if (termDot) {
      termDot.classList.toggle("is-running", state.redTermRunning);
    }

    const opplanBox = $("#mini-opplan-body");
    if (opplanBox) {
      const sync = state.redSync;
      if (sync.objectivesCount === 0) {
        opplanBox.innerHTML = `<div class="summary-empty">No saved objectives.</div>`;
      } else {
        opplanBox.innerHTML = `<div class="mini-graph-row">
          ${DATA.opplan
            .map((obj, idx) => {
              const st = sync.objStatuses[obj.id] || "pending";
              const cls = st === "in-progress" ? "mini-node is-progress" : "mini-node";
              return `
                ${idx > 0 ? `<div class="mini-edge"></div>` : ""}
                <button type="button" class="${cls}" data-mini-obj="${obj.id}" title="${escapeHtml(obj.phase)} (${st})">
                  ${escapeHtml(obj.shortLabel)}
                </button>`;
            })
            .join("")}
        </div>`;
        $$("[data-mini-obj]", opplanBox).forEach((b) => {
          b.addEventListener("click", () =>
            openWorkbenchTab("opplan", { objectiveId: b.dataset.miniObj })
          );
        });
      }
    }

    const specCount = $("#summary-spec-count");
    const specContainer = $("#summary-spec-container");
    if (specCount) specCount.textContent = String(state.redSync.specialistsDone);
    if (specContainer) {
      const n = state.redSync.specialistsDone;
      if (n === 0) {
        specContainer.innerHTML = `<div class="summary-empty" style="text-align:left;padding:6px 2px;">No specialists yet</div>`;
      } else {
        specContainer.innerHTML = `
          <button type="button" class="specialists-pill-card" id="btn-summary-specialists">
            <div class="avatar-stack">
              ${DATA.specialists
                .slice(0, n)
                .map((s) => `<span class="avatar-stack-item">${specialistAvatarSvg(s.avatar, 22)}</span>`)
                .join("")}
            </div>
            <div class="specialists-pill-meta">
              <span>${n} done</span>
              <span style="opacity:0.65;">›</span>
            </div>
          </button>`;
        $("#btn-summary-specialists").addEventListener("click", () =>
          openWorkbenchTab("specialists", { specialistId: null })
        );
      }
    }
  }

  async function typeLiveTerminal(termSpec, totalMs, token) {
    state.redTermRunning = true;
    const prefix = termSpec.prompt;
    const cmd = termSpec.cmd;
    state.redTermText = prefix;
    updateSummaryWidgetsLive();

    const cmdBudget = Math.floor(totalMs * 0.6);
    const charStep = Math.max(18, Math.floor(cmdBudget / Math.max(cmd.length, 1)));

    for (let i = 0; i < cmd.length; i += 2) {
      if (token !== state.redRunToken) return false;
      state.redTermText = prefix + cmd.slice(0, i + 2);
      updateSummaryWidgetsLive();
      await sleep(charStep * 2, token);
    }

    if (token !== state.redRunToken) return false;
    await sleep(350, token);
    state.redTermText = prefix + cmd + "\n" + termSpec.output;
    state.redTermRunning = false;
    updateSummaryWidgetsLive();
    return true;
  }

  async function streamTextInto(pEl, html, token) {
    const tokens = tokenizeHtml(html);
    let built = "";
    const caretHtml = `<span class="stream-caret"></span>`;

    for (let i = 0; i < tokens.length; i++) {
      if (token !== state.redRunToken) return false;
      const tok = tokens[i];
      built += tok;
      if (tok.startsWith("<") || /^\s+$/.test(tok)) {
        continue;
      }
      pEl.innerHTML = built + caretHtml;
      scrollChatToBottomIfNear();
      const delay = 34 + Math.min(36, tok.length * 4);
      const ok = await sleep(delay, token);
      if (!ok) return false;
    }

    pEl.innerHTML = html;
    return true;
  }

  function createLiveStatusNode(initialLabel) {
    const div = document.createElement("div");
    div.className = "agent-live-status";
    div.id = "agent-live-status";
    div.innerHTML = `
      <div class="constellation-mini" aria-hidden="true">${constellationDotsHtml(true)}</div>
      <div class="agent-status-pill">
        <span class="status-pulse-dot" aria-hidden="true"></span>
        <span class="status-shimmer-text" id="agent-status-label">${escapeHtml(initialLabel)}</span>
      </div>
    `;
    return div;
  }

  function setLiveStatusLabel(label) {
    const el = $("#agent-status-label");
    if (el) el.textContent = label;
  }

  async function startRedLiveRun() {
    const token = ++state.redRunToken;
    state.redRunning = true;
    state.redCompleted = false;
    state.redCompletedSteps = 0;
    state.redExpandedGroups.clear();
    state.redSync = {
      objectivesCount: 0,
      objStatuses: {},
      specialistsDone: 0,
      terminalPhase: 0,
      findingsCount: 0
    };
    state.redTermText = "";
    state.redTermRunning = false;

    els.composerInput.placeholder = "Agent đang vận hành tự động trên staging…";
    renderHeaderRight();
    renderRightPanel();

    // Opening centered Thinking constellation (matches decepticon.red launch)
    els.chatInner.innerHTML = `
      <div class="thinking-stage msg-fade-in" id="opening-thinking">
        <div class="constellation-box" aria-hidden="true">${constellationDotsHtml(false)}</div>
        <div class="thinking-pill">
          <span class="status-pulse-dot" aria-hidden="true"></span>
          <span class="status-shimmer-text" id="opening-phase-label">Thinking…</span>
        </div>
        <div class="skeleton-blocks" aria-hidden="true">
          <div class="skeleton-group">
            <div class="skeleton-line" style="width:28%;"></div>
            <div class="skeleton-line" style="width:94%;"></div>
            <div class="skeleton-line" style="width:86%;"></div>
            <div class="skeleton-line" style="width:72%;"></div>
          </div>
          <div class="skeleton-group">
            <div class="skeleton-line" style="width:24%;"></div>
            <div class="skeleton-line" style="width:88%;"></div>
            <div class="skeleton-line" style="width:78%;"></div>
          </div>
        </div>
      </div>
    `;
    els.chatScroll.scrollTop = 0;

    if (!(await sleep(2200, token))) return;
    const openLabel = $("#opening-phase-label");
    if (openLabel) openLabel.textContent = "Initializing engagement rules…";
    if (!(await sleep(1800, token))) return;

    // Transition into append-only live stream
    els.chatInner.innerHTML = "";
    const statusRow = createLiveStatusNode("Updating the plan…");
    els.chatInner.appendChild(statusRow);

    for (let i = 0; i < DATA.redSteps.length; i++) {
      if (token !== state.redRunToken) return;
      const step = DATA.redSteps[i];

      // Cycle pre-phases on the live status orb
      if (step.prePhases && step.prePhases.length) {
        for (const ph of step.prePhases) {
          if (token !== state.redRunToken) return;
          setLiveStatusLabel(ph.label);
          scrollChatToBottomIfNear();
          if (!(await sleep(ph.ms, token))) return;
        }
      }

      // Create step container right above statusRow
      const msgWrap = document.createElement("div");
      msgWrap.className = "assistant-msg msg-fade-in";
      const pEl = document.createElement("p");
      const metaSlot = document.createElement("div");
      msgWrap.appendChild(pEl);
      msgWrap.appendChild(metaSlot);
      els.chatInner.insertBefore(msgWrap, statusRow);

      // Stream message text word by word
      const contentHtml = step.textHtml ? step.textHtml : step.text;
      if (!(await streamTextInto(pEl, contentHtml, token))) return;

      // Append tool group / pill + timestamp
      metaSlot.innerHTML = `${buildToolGroupHtml(step)}<div class="msg-timestamp">${escapeHtml(step.time)}</div>`;
      wireStepInteractions(msgWrap);

      // Sync OPPLAN & findings progressively
      state.redSync = {
        ...step.syncState,
        specialistsDone: step.specialistCard
          ? Math.max(0, step.syncState.specialistsDone - 1)
          : step.syncState.specialistsDone
      };
      updateSummaryWidgetsLive();
      scrollChatToBottomIfNear();

      // If this step spawns a specialist, run it live alongside terminal typing
      if (step.specialistCard) {
        const sc = step.specialistCard;
        const specWrap = document.createElement("div");
        specWrap.className = "msg-fade-in";
        specWrap.innerHTML = buildSpecialistCardHtml(sc, true, 1);
        els.chatInner.insertBefore(specWrap, statusRow);
        wireStepInteractions(specWrap);
        setLiveStatusLabel(`Running ${sc.roleLabel} specialist…`);
        scrollChatToBottomIfNear();

        const runMs = step.specialistRunMs || 5500;
        let elapsed = 1;
        const elapsedInterval = setInterval(() => {
          if (token !== state.redRunToken) {
            clearInterval(elapsedInterval);
            return;
          }
          elapsed += 1;
          const metaEl = $(".specialist-card-meta", specWrap);
          if (metaEl) metaEl.innerHTML = `${escapeHtml(sc.roleLabel)} · running · ${formatDurationMMSS(elapsed)} <span>›</span>`;
        }, 1000);

        if (step.liveTerminal) {
          await typeLiveTerminal(step.liveTerminal, Math.floor(runMs * 0.82), token);
          if (token !== state.redRunToken) {
            clearInterval(elapsedInterval);
            return;
          }
          await sleep(Math.max(400, Math.floor(runMs * 0.18)), token);
        } else {
          await sleep(runMs, token);
        }

        clearInterval(elapsedInterval);
        if (token !== state.redRunToken) return;

        // Flip card to done
        specWrap.innerHTML = buildSpecialistCardHtml(sc, false);
        wireStepInteractions(specWrap);
      }

      state.redSync = { ...step.syncState };
      state.redCompletedSteps = i + 1;
      updateSummaryWidgetsLive();

      if (step.postDelayMs) {
        if (!(await sleep(step.postDelayMs, token))) return;
      }
    }

    // Completed cleanly!
    statusRow.remove();
    state.redRunning = false;
    state.redCompleted = true;
    els.composerInput.placeholder =
      "Chiến dịch hoàn tất. Hỏi agent về kết quả hoặc yêu cầu kiểm chứng thêm…";
    renderHeaderRight();
    updateJumpButton();
  }

  function renderCompletedRedChat() {
    els.chatInner.innerHTML = DATA.redSteps
      .map((step) => {
        const bodyHtml = step.textHtml ? step.textHtml : step.text;
        let out = `
          <div class="assistant-msg">
            <p>${bodyHtml}</p>
            ${buildToolGroupHtml(step)}
            <div class="msg-timestamp">${escapeHtml(step.time)}</div>
          </div>`;
        if (step.specialistCard) {
          out += `<div>${buildSpecialistCardHtml(step.specialistCard, false)}</div>`;
        }
        return out;
      })
      .join("");
    wireStepInteractions(els.chatInner);
    updateJumpButton();
  }

  function showCompletedRedRun() {
    state.redRunToken += 1; // cancels any active stream immediately
    state.redRunning = false;
    state.redCompleted = true;
    state.redCompletedSteps = DATA.redSteps.length;
    state.redSync = { ...DATA.redSteps[DATA.redSteps.length - 1].syncState };
    state.redTermText = DATA.desktopSessions.verifier.preview;
    state.redTermRunning = false;

    els.composerInput.placeholder =
      "Chiến dịch hoàn tất. Hỏi agent về kết quả hoặc yêu cầu kiểm chứng thêm…";
    renderHeaderRight();
    renderCompletedRedChat();
    if (state.rightView === "summary") renderRightPanel();
    requestAnimationFrame(() => {
      els.chatScroll.scrollTop = els.chatScroll.scrollHeight;
    });
  }

  function updateJumpButton() {
    if (state.mode !== "red" || state.redCompletedSteps === 0) {
      els.btnJumpLatest.hidden = true;
      return;
    }
    const el = els.chatScroll;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    els.btnJumpLatest.hidden = dist < 140;
  }

  /* ------------------------------------------------------------------------
     Render Right Panel (Summary OR Tabbed Workbench)
     ------------------------------------------------------------------------ */
  function renderRightPanel() {
    els.rightPanel.dataset.view = state.rightView;
    els.rightPanel.dataset.focus = state.workbenchFocused ? "true" : "false";

    if (state.rightView === "summary") {
      if (state.mode === "plan") renderPlanSummary();
      else renderRedSummary();
    } else {
      renderWorkbench();
    }
  }

  function renderPlanSummary() {
    els.rightPanelInner.innerHTML = `
      <div class="summary-scroll">
        <div>
          <div class="summary-section-head">
            <span class="micro-label">PLANNING DOCUMENTS</span>
            <span class="summary-count">${DATA.plan.documents.length}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${DATA.plan.documents
              .map(
                (doc, idx) => `
              <button type="button" class="plan-doc-item" data-open-doc="${idx}">
                <div class="plan-doc-title">${escapeHtml(doc.title)}</div>
                <div class="plan-doc-desc">${escapeHtml(doc.desc)}</div>
              </button>`
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    $$("[data-open-doc]", els.rightPanelInner).forEach((btn) => {
      btn.addEventListener("click", () => {
        openWorkbenchTab("doc", { docIndex: Number(btn.dataset.openDoc) });
      });
    });
  }

  function renderRedSummary() {
    const sync = state.redSync;
    const termPreview =
      state.redTermText ||
      (state.redCompleted ? DATA.desktopSessions.verifier.preview : "");

    const opplanInner =
      sync.objectivesCount === 0
        ? `<div class="summary-empty">No saved objectives.</div>`
        : `<div class="mini-graph-row">
            ${DATA.opplan
              .map((obj, idx) => {
                const st = sync.objStatuses[obj.id] || "pending";
                const cls = st === "in-progress" ? "mini-node is-progress" : "mini-node";
                return `
                  ${idx > 0 ? `<div class="mini-edge"></div>` : ""}
                  <button type="button" class="${cls}" data-mini-obj="${obj.id}" title="${escapeHtml(obj.phase)} (${st})">
                    ${escapeHtml(obj.shortLabel)}
                  </button>`;
              })
              .join("")}
          </div>`;

    const specialistsHtml =
      sync.specialistsDone === 0
        ? `<div class="summary-empty" style="text-align:left;padding:6px 2px;">No specialists yet</div>`
        : `<button type="button" class="specialists-pill-card" id="btn-summary-specialists">
            <div class="avatar-stack">
              ${DATA.specialists
                .slice(0, sync.specialistsDone)
                .map((s) => `<span class="avatar-stack-item">${specialistAvatarSvg(s.avatar, 22)}</span>`)
                .join("")}
            </div>
            <div class="specialists-pill-meta">
              <span>${sync.specialistsDone} done</span>
              <span style="opacity:0.65;">›</span>
            </div>
          </button>`;

    const start = state.findingsPage * state.findingsPerPage;
    const end = Math.min(start + state.findingsPerPage, DATA.findings.length);
    const pageFindings = DATA.findings.slice(start, end);

    els.rightPanelInner.innerHTML = `
      <div class="summary-scroll">
        <!-- Decepticon Computer / Terminal Preview -->
        <div>
          <div class="summary-section-head">
            <span class="micro-label">DECEPTICON COMPUTER</span>
          </div>
          <div class="mini-terminal-card">
            <div class="mini-terminal-head">
              <span><span class="mini-term-live-dot ${state.redTermRunning ? "is-running" : ""}" id="mini-term-live-dot"></span>Terminal</span>
              <button type="button" class="icon-btn" id="btn-expand-terminal" title="Mở Decepticon Desktop">${expandIconSvg()}</button>
            </div>
            <div class="mini-terminal-body" id="mini-terminal-body">${
              termPreview
                ? `${escapeHtml(termPreview)}${state.redTermRunning ? `<span class="term-cursor"></span>` : ""}`
                : `<span style="color:#7e858c;">Waiting for sandbox session…</span>`
            }</div>
          </div>
        </div>

        <!-- Mini OPPLAN Graph -->
        <div>
          <div class="summary-section-head">
            <span class="micro-label">OPPLAN</span>
          </div>
          <div class="mini-opplan-card">
            <button type="button" class="icon-btn mini-opplan-expand" id="btn-expand-opplan" title="Mở OPPLAN graph">${expandIconSvg()}</button>
            <div id="mini-opplan-body" style="width:100%;display:flex;justify-content:center;">${opplanInner}</div>
          </div>
        </div>

        <!-- Specialists -->
        <div>
          <div class="summary-section-head">
            <span class="micro-label">SPECIALISTS</span>
            <span class="summary-count" id="summary-spec-count">${sync.specialistsDone}</span>
          </div>
          <div id="summary-spec-container">${specialistsHtml}</div>
        </div>

        <!-- Findings & Reports -->
        <div>
          <div class="summary-section-head">
            <span class="micro-label">FINDINGS</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="summary-count">${DATA.findings.length}</span>
              <button type="button" class="icon-btn" id="btn-export-findings" title="Tải xuống danh sách 16 Findings (.json)">
                <svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              </button>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <button type="button" class="report-mini-card" data-open-report="executive">
              <div>
                <div class="report-mini-title">Executive summary</div>
                <div class="report-mini-desc">Rủi ro, tác động kinh doanh và kết quả tổng quan.</div>
              </div>
              <span style="opacity:0.6;">›</span>
            </button>

            <button type="button" class="report-mini-card" data-open-report="technical">
              <div>
                <div class="report-mini-title">Technical report</div>
                <div class="report-mini-desc">Phương pháp luận, bằng chứng và khắc phục.</div>
              </div>
              <span style="opacity:0.6;">›</span>
            </button>

            <div style="height:4px;"></div>

            ${pageFindings
              .map(
                (f) => `
              <button type="button" class="finding-card" data-open-finding="${f.id}">
                <div>
                  <div class="finding-title-row">
                    <span class="sev-dot ${f.severity}"></span>
                    <span>${escapeHtml(f.id)}: ${escapeHtml(f.title)}</span>
                  </div>
                  <div class="finding-meta">
                    ${escapeHtml(f.cwe)} · ${escapeHtml(f.endpoint)}<br/>
                    ${escapeHtml(f.severity)} · ${escapeHtml(f.status)} · ${f.evidenceCount} evidence
                  </div>
                </div>
                <span style="opacity:0.55;">›</span>
              </button>`
              )
              .join("")}

            <div class="pagination-bar">
              <button type="button" class="pagination-btn" id="btn-page-prev" ${state.findingsPage === 0 ? "disabled" : ""}>Previous</button>
              <span>${start + 1}–${end} of ${DATA.findings.length}</span>
              <button type="button" class="pagination-btn" id="btn-page-next" ${end >= DATA.findings.length ? "disabled" : ""}>Next</button>
            </div>
          </div>
        </div>
      </div>
    `;

    $("#btn-expand-terminal").addEventListener("click", () =>
      openWorkbenchTab("desktop", { session: state.desktopSession, app: "terminal" })
    );
    $("#btn-expand-opplan").addEventListener("click", () =>
      openWorkbenchTab("opplan", { objectiveId: null })
    );
    $$("[data-mini-obj]", els.rightPanelInner).forEach((b) => {
      b.addEventListener("click", () =>
        openWorkbenchTab("opplan", { objectiveId: b.dataset.miniObj })
      );
    });
    const specBtn = $("#btn-summary-specialists");
    if (specBtn) {
      specBtn.addEventListener("click", () =>
        openWorkbenchTab("specialists", { specialistId: null })
      );
    }
    $$("[data-open-report]", els.rightPanelInner).forEach((b) => {
      b.addEventListener("click", () =>
        openWorkbenchTab("reports", { reportId: b.dataset.openReport })
      );
    });
    $$("[data-open-finding]", els.rightPanelInner).forEach((b) => {
      b.addEventListener("click", () =>
        openWorkbenchTab("finding", { findingId: b.dataset.openFinding })
      );
    });
    $("#btn-export-findings").addEventListener("click", () => {
      downloadFile(
        "northwindpay-findings.json",
        JSON.stringify(DATA.findings, null, 2),
        "application/json;charset=utf-8"
      );
    });
    $("#btn-page-prev").addEventListener("click", () => {
      if (state.findingsPage > 0) {
        state.findingsPage -= 1;
        renderRightPanel();
      }
    });
    $("#btn-page-next").addEventListener("click", () => {
      if ((state.findingsPage + 1) * state.findingsPerPage < DATA.findings.length) {
        state.findingsPage += 1;
        renderRightPanel();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Tabbed Workbench Shell & Sub-Views
     ------------------------------------------------------------------------ */
  function renderWorkbench() {
    const activeTab =
      state.openTabs.find((t) => t.id === state.activeTabId) || state.openTabs[0];
    if (!activeTab) {
      collapseWorkbench();
      return;
    }

    const tabsHtml = state.openTabs
      .map(
        (t) => `
      <div class="wb-tab ${t.id === activeTab.id ? "is-active" : ""}" data-tab-id="${t.id}">
        <button type="button" data-select-tab="${t.id}">${escapeHtml(t.label)}</button>
        <button type="button" class="wb-tab-close" data-close-tab="${t.id}" aria-label="Close ${escapeHtml(t.label)}">×</button>
      </div>`
      )
      .join("");

    const addMenuHtml = state.addMenuOpen
      ? `<div class="wb-add-menu">
          <button type="button" data-add-kind="opplan">◎ OPPLAN</button>
          <button type="button" data-add-kind="specialists">⑂ Specialists (4)</button>
          <button type="button" data-add-kind="desktop">▣ Decepticon Desktop</button>
          <button type="button" data-add-kind="reports">▤ Reports</button>
          <button type="button" data-add-kind="files">◫ Workspace files</button>
        </div>`
      : "";

    els.rightPanelInner.innerHTML = `
      <div class="wb-header">
        <div class="wb-tabs">${tabsHtml}</div>
        <div class="wb-actions">
          <button type="button" class="icon-btn" id="btn-wb-add" title="Mở thêm tab workbench">+</button>
          ${addMenuHtml}
          <button type="button" class="icon-btn" id="btn-wb-focus" title="Mở rộng / thu gọn khung workbench">${expandIconSvg()}</button>
          <button type="button" class="icon-btn" id="btn-wb-close" title="Đóng workbench về chế độ tóm tắt">×</button>
        </div>
      </div>
      <div class="wb-body" id="wb-body"></div>
    `;

    $$("[data-select-tab]", els.rightPanelInner).forEach((b) => {
      b.addEventListener("click", () => {
        state.activeTabId = b.dataset.selectTab;
        renderRightPanel();
      });
    });
    $$("[data-close-tab]", els.rightPanelInner).forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        closeWorkbenchTab(b.dataset.closeTab);
      });
    });
    $("#btn-wb-add").addEventListener("click", () => {
      state.addMenuOpen = !state.addMenuOpen;
      renderRightPanel();
    });
    $$("[data-add-kind]", els.rightPanelInner).forEach((b) => {
      b.addEventListener("click", () => openWorkbenchTab(b.dataset.addKind));
    });
    $("#btn-wb-focus").addEventListener("click", () => {
      state.workbenchFocused = !state.workbenchFocused;
      renderRightPanel();
      updateCompactHeaderFlag();
    });
    $("#btn-wb-close").addEventListener("click", collapseWorkbench);

    const wbBody = $("#wb-body");
    if (activeTab.kind === "doc") renderDocReader(wbBody);
    else if (activeTab.kind === "opplan") renderOpplanWorkbench(wbBody);
    else if (activeTab.kind === "specialists") renderSpecialistsWorkbench(wbBody);
    else if (activeTab.kind === "desktop") renderDesktopWorkbench(wbBody);
    else if (activeTab.kind === "reports") renderReportsWorkbench(wbBody);
    else if (activeTab.kind === "finding") renderFindingDetailWorkbench(wbBody);
    else if (activeTab.kind === "files") renderFilesWorkbench(wbBody);

    const activeTabEl = $(".wb-tab.is-active", els.rightPanelInner);
    if (activeTabEl && activeTabEl.scrollIntoView) {
      activeTabEl.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  }

  /* ---- Planning Document Reader ---- */
  function renderDocReader(container) {
    const docs = DATA.plan.documents;
    const doc = docs[state.planDocIndex] || docs[0];

    const sectionsHtml = doc.sections
      .map((sec) => {
        let body = "";
        if (sec.dynamicPriority && state.planAnswered && state.planAnswerText) {
          body = `<ul style="margin:0;padding-left:18px;font-size:12.8px;color:#ececec;line-height:1.6;">
            <li style="margin-bottom:5px;"><strong>Ưu tiên đã chọn:</strong> ${escapeHtml(state.planAnswerText)}</li>
            ${sec.list.map((li) => `<li style="margin-bottom:5px;">${escapeHtml(li)}</li>`).join("")}
          </ul>`;
        } else if (sec.text) {
          body = `<div style="font-size:13px;color:#efefef;line-height:1.6;">${escapeHtml(sec.text)}</div>`;
        } else if (sec.list) {
          body = `<ul style="margin:0;padding-left:18px;font-size:12.8px;color:#ececec;line-height:1.6;">${sec.list
            .map((li) => `<li style="margin-bottom:5px;">${escapeHtml(li)}</li>`)
            .join("")}</ul>`;
        } else if (sec.rows) {
          body = sec.rows
            .map(
              (r) => `
            <div class="doc-kv-row">
              <div class="doc-kv-key">${escapeHtml(r.key)}</div>
              <div class="doc-kv-val">
                ${
                  r.list
                    ? `<ul>${r.list.map((li) => `<li>${escapeHtml(li)}</li>`).join("")}</ul>`
                    : escapeHtml(r.value)
                }
              </div>
            </div>`
            )
            .join("");
        }
        return `
          <div>
            <div class="doc-section-title">${escapeHtml(sec.num)} &nbsp; ${escapeHtml(sec.heading)}</div>
            ${body}
          </div>`;
      })
      .join("");

    container.innerHTML = `
      <div class="doc-subbar">
        <button type="button" class="header-action-btn" id="btn-doc-back" style="height:26px;">← Back to plan</button>
        <div style="display:flex;align-items:center;gap:8px;">
          <span>${state.planDocIndex + 1} of ${docs.length}</span>
          <button type="button" class="icon-btn" id="btn-doc-prev" ${state.planDocIndex === 0 ? "disabled" : ""}>‹</button>
          <button type="button" class="icon-btn" id="btn-doc-next" ${state.planDocIndex >= docs.length - 1 ? "disabled" : ""}>›</button>
        </div>
      </div>
      <div class="doc-content">
        <div class="doc-file-bar">
          <span>${escapeHtml(doc.filename)}</span>
          <button type="button" class="icon-btn" id="btn-doc-copy" title="Sao chép nội dung tài liệu">
            <svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          </button>
        </div>
        <div class="doc-badges">
          <span class="saved-badge">${escapeHtml(doc.badge)}</span>
          <span>· Target <code>https://app.northwindpay.com</code></span>
        </div>
        ${sectionsHtml}
      </div>
    `;

    $("#btn-doc-back").addEventListener("click", collapseWorkbench);
    $("#btn-doc-prev").addEventListener("click", () => {
      if (state.planDocIndex > 0) {
        state.planDocIndex -= 1;
        renderRightPanel();
      }
    });
    $("#btn-doc-next").addEventListener("click", () => {
      if (state.planDocIndex < docs.length - 1) {
        state.planDocIndex += 1;
        renderRightPanel();
      }
    });
    $("#btn-doc-copy").addEventListener("click", () => {
      copyText(JSON.stringify(doc, null, 2), `Đã sao chép ${doc.filename}`);
    });
  }

  /* ---- OPPLAN Graph & Objective Detail ---- */
  function renderOpplanWorkbench(container) {
    if (state.selectedObjectiveId) {
      const obj = DATA.opplan.find((o) => o.id === state.selectedObjectiveId);
      if (obj) {
        container.innerHTML = `
          <div class="doc-subbar">
            <button type="button" class="header-action-btn" id="btn-obj-back" style="height:26px;">← Quay lại sơ đồ OPPLAN</button>
            <span class="font-mono" style="font-size:11px;color:#b8b8b8;">${escapeHtml(obj.id)}</span>
          </div>
          <div class="obj-detail-pad">
            <div>
              <div class="micro-label" style="margin-bottom:6px;">OPERATION OBJECTIVE</div>
              <h2 style="margin:0;font-size:18px;line-height:1.35;color:#fff;">${escapeHtml(obj.title)}</h2>
            </div>
            <div class="obj-meta-chips">
              <span class="chip chip-success">${escapeHtml(obj.status)}</span>
              <span class="chip">Phase <strong>${escapeHtml(obj.phase)}</strong></span>
              <span class="chip">Priority <strong>${escapeHtml(obj.priority)}</strong></span>
              <span class="chip">OPSEC <strong>${escapeHtml(obj.opsec)}</strong></span>
              <span class="chip font-mono">${escapeHtml(obj.id)}</span>
            </div>
            <div>
              <div class="doc-section-title">01 &nbsp; OBJECTIVE</div>
              <p style="margin:0;font-size:13px;color:#ececec;line-height:1.6;">${escapeHtml(obj.objective)}</p>
            </div>
            <div>
              <div class="doc-section-title">02 &nbsp; LEGACY ATT&amp;CK REFERENCES</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${obj.attck.map((id) => `<span class="chip font-mono">${escapeHtml(id)}</span>`).join("")}
              </div>
            </div>
            <div>
              <div class="doc-section-title">03 &nbsp; ACCEPTANCE CRITERIA</div>
              <ul style="margin:0;padding-left:18px;font-size:12.8px;color:#ececec;line-height:1.6;">
                ${obj.acceptance.map((c) => `<li style="margin-bottom:5px;">${escapeHtml(c)}</li>`).join("")}
              </ul>
            </div>
            <div>
              <div class="doc-section-title">04 &nbsp; OPSEC CONSIDERATIONS</div>
              <p style="margin:0;font-size:12.8px;color:#dfdfdf;">${escapeHtml(obj.opsecNotes)}</p>
            </div>
            <div>
              <div class="doc-section-title">05 &nbsp; CONCESSIONS</div>
              <p style="margin:0;font-size:12.8px;color:#dfdfdf;">${escapeHtml(obj.concessions)}</p>
            </div>
            <div>
              <div class="doc-section-title">06 &nbsp; PLAN RELATIONSHIPS</div>
              <p style="margin:0;font-size:12.8px;color:#dfdfdf;">${escapeHtml(obj.relationships)}</p>
            </div>
          </div>
        `;
        $("#btn-obj-back").addEventListener("click", () => {
          state.selectedObjectiveId = null;
          renderRightPanel();
        });
        return;
      }
    }

    container.innerHTML = `
      <div class="opplan-canvas-wrap">
        <div class="opplan-graph" id="opplan-graph" style="transform:scale(${state.opplanZoom});">
          ${DATA.opplan
            .map(
              (obj, idx) => `
            ${idx > 0 ? `<div class="opplan-connector"></div>` : ""}
            <button type="button" class="opplan-node" data-obj-id="${obj.id}">
              <div class="opplan-node-phase">${escapeHtml(obj.phase)}</div>
              <div class="opplan-node-title">${escapeHtml(obj.title)}</div>
              <div class="opplan-node-id">${escapeHtml(obj.id)} · ${escapeHtml(obj.priority)}</div>
            </button>`
            )
            .join("")}
        </div>
        <div class="opplan-zoom-controls">
          <button type="button" id="btn-zoom-in" title="Zoom in">+</button>
          <button type="button" id="btn-zoom-out" title="Zoom out">−</button>
          <button type="button" id="btn-zoom-fit" title="Fit graph">⊡</button>
        </div>
      </div>
    `;

    $$("[data-obj-id]", container).forEach((b) => {
      b.addEventListener("click", () => {
        state.selectedObjectiveId = b.dataset.objId;
        renderRightPanel();
      });
    });
    $("#btn-zoom-in").addEventListener("click", () => {
      state.opplanZoom = Math.min(1.4, Number((state.opplanZoom + 0.15).toFixed(2)));
      $("#opplan-graph").style.transform = `scale(${state.opplanZoom})`;
    });
    $("#btn-zoom-out").addEventListener("click", () => {
      state.opplanZoom = Math.max(0.55, Number((state.opplanZoom - 0.15).toFixed(2)));
      $("#opplan-graph").style.transform = `scale(${state.opplanZoom})`;
    });
    $("#btn-zoom-fit").addEventListener("click", () => {
      state.opplanZoom = 0.94;
      $("#opplan-graph").style.transform = `scale(${state.opplanZoom})`;
    });
  }

  /* ---- Specialists Roster & Transcript (with Inline Expandable HTTP) ---- */
  function renderSpecialistsWorkbench(container) {
    if (state.selectedSpecialistId) {
      const spec = DATA.specialists.find((s) => s.id === state.selectedSpecialistId);
      if (spec) {
        container.innerHTML = `
          <div class="doc-subbar">
            <button type="button" class="header-action-btn" id="btn-spec-back" style="height:26px;">← Roster (${DATA.specialists.length})</button>
            <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;color:#fff;">
              ${specialistAvatarSvg(spec.avatar, 18)} ${escapeHtml(spec.name)}
            </span>
          </div>
          <div class="spec-transcript-pad">
            <div class="spec-task-box">
              <div class="micro-label" style="margin-bottom:4px;">TASK</div>
              <div style="font-size:13px;color:#fff;">${escapeHtml(spec.task)}</div>
              <div class="msg-timestamp" style="text-align:right;">${escapeHtml(spec.taskTime)}</div>
            </div>
            ${spec.messages
              .map((m, idx) => {
                const gid = `${spec.id}-m-${idx}`;
                const isOpen = state.specExpandedGroups.has(gid);
                const inlineHttpHtml =
                  m.tools && m.tools.inlineHttp
                    ? m.tools.inlineHttp
                        .map((req) => {
                          const hOpen = state.specExpandedHttp.has(req.id);
                          const methodCls = req.method.toLowerCase();
                          return `
                            <div class="http-inline-card" data-http-id="${req.id}" data-open="${hOpen}">
                              <button type="button" class="http-inline-toggle" data-toggle-http="${req.id}">
                                <span class="http-inline-left">
                                  <span class="http-method-badge ${methodCls}">${escapeHtml(req.method)}</span>
                                  <span class="http-url-text">${escapeHtml(req.url)}</span>
                                </span>
                                <span class="http-status-pill">${escapeHtml(req.status)}</span>
                              </button>
                              <div class="http-inline-body">
                                <div>
                                  <div class="http-block-label">Request</div>
                                  <pre class="http-code">${escapeHtml(req.request)}</pre>
                                </div>
                                <div>
                                  <div class="http-block-label">Response</div>
                                  <pre class="http-code">${escapeHtml(req.response)}</pre>
                                </div>
                              </div>
                            </div>`;
                        })
                        .join("")
                    : "";

                return `
                  <div class="assistant-msg" style="font-size:13.2px;">
                    <p>${m.text}</p>
                    ${
                      m.tools
                        ? `<div class="tool-group" data-open="${isOpen}" style="margin-top:8px;">
                            <button type="button" class="tool-group-toggle" data-spec-toggle="${gid}">
                              <span class="tool-dot"></span>
                              <span>${escapeHtml(m.tools.summary)}</span>
                              <span class="tool-chevron">›</span>
                            </button>
                            <div class="tool-group-items">
                              ${inlineHttpHtml}
                              ${m.tools.items
                                .map(
                                  (it) => `
                                <button type="button" class="tool-pill"
                                  data-spec-session="${escapeHtml(it.session || "")}"
                                  data-spec-view="${escapeHtml(it.view || "terminal")}"
                                  data-spec-file="${escapeHtml(it.file || "")}">
                                  <span class="tool-pill-verb">${escapeHtml(it.verb)}</span>
                                  <span class="tool-pill-arg" style="max-width:280px;">${escapeHtml(it.arg)}</span>
                                  <span class="tool-pill-arrow">›</span>
                                </button>`
                                )
                                .join("")}
                            </div>
                          </div>`
                        : ""
                    }
                    <div class="msg-timestamp">${escapeHtml(m.time)}</div>
                  </div>`;
              })
              .join("")}
          </div>
        `;

        $("#btn-spec-back").addEventListener("click", () => {
          state.selectedSpecialistId = null;
          renderRightPanel();
        });
        $$("[data-spec-toggle]", container).forEach((b) => {
          b.addEventListener("click", () => {
            const gid = b.dataset.specToggle;
            const grp = b.closest(".tool-group");
            if (state.specExpandedGroups.has(gid)) {
              state.specExpandedGroups.delete(gid);
              grp.dataset.open = "false";
            } else {
              state.specExpandedGroups.add(gid);
              grp.dataset.open = "true";
            }
          });
        });
        $$("[data-toggle-http]", container).forEach((b) => {
          b.addEventListener("click", () => {
            const hid = b.dataset.toggleHttp;
            const card = b.closest(".http-inline-card");
            if (state.specExpandedHttp.has(hid)) {
              state.specExpandedHttp.delete(hid);
              card.dataset.open = "false";
            } else {
              state.specExpandedHttp.add(hid);
              card.dataset.open = "true";
            }
          });
        });
        $$(".tool-pill", container).forEach((b) => {
          b.addEventListener("click", () => {
            if (b.dataset.specFile) {
              openWorkbenchTab("files", { filePath: b.dataset.specFile });
            } else if (b.dataset.specSession) {
              openWorkbenchTab("desktop", {
                session: b.dataset.specSession,
                app: b.dataset.specView || "terminal"
              });
            }
          });
        });
        return;
      }
    }

    container.innerHTML = `
      <div class="roster-list">
        <div class="micro-label" style="margin-bottom:4px;">ROSTER</div>
        ${DATA.specialists
          .map(
            (s) => `
          <button type="button" class="roster-card" data-pick-spec="${s.id}">
            <span class="specialist-avatar">
              ${specialistAvatarSvg(s.avatar, 28)}
              <span class="specialist-status-dot"></span>
            </span>
            <span class="specialist-card-body">
              <span class="specialist-card-top">
                <span class="specialist-card-title">${escapeHtml(s.name)}</span>
                <span class="specialist-card-meta">${escapeHtml(s.duration)}</span>
              </span>
              <div class="specialist-card-summary">${escapeHtml(s.preview)}</div>
            </span>
          </button>`
          )
          .join("")}
      </div>
    `;

    $$("[data-pick-spec]", container).forEach((b) => {
      b.addEventListener("click", () => {
        state.selectedSpecialistId = b.dataset.pickSpec;
        renderRightPanel();
      });
    });
  }

  /* ---- Decepticon Desktop (Terminal / Saved Browser Capture / Files) ---- */
  function renderDesktopWorkbench(container) {
    const sess =
      DATA.desktopSessions[state.desktopSession] || DATA.desktopSessions.recon;

    const termHtml = sess.lines
      .map((line) => {
        if (line.type === "cmd") {
          return `<span class="term-prompt">${escapeHtml(line.prompt)}</span>${escapeHtml(line.text)}\n`;
        }
        if (line.type === "comment") {
          return `<span class="term-comment">${escapeHtml(line.text)}</span>\n`;
        }
        if (line.type === "highlight") {
          return `<span class="term-highlight">${escapeHtml(line.text)}</span>\n`;
        }
        return `${escapeHtml(line.text)}\n`;
      })
      .join("");

    const windowContent =
      state.desktopApp === "terminal"
        ? `
          <div class="desktop-window-bar">
            <span>&gt;_ &nbsp; Terminal — ${escapeHtml(sess.label)}</span>
            <span style="font-size:10.5px;color:#9ea3a8;">Isolated Kali sandbox</span>
          </div>
          <div class="terminal-output">${termHtml}</div>
        `
        : `
          <div class="desktop-window-bar">
            <span>🌐 &nbsp; Saved browser capture</span>
            <span style="font-size:10.5px;color:#9ea3a8;">Staging PoC evidence</span>
          </div>
          <div class="desktop-browser-mock">
            <div class="browser-url-bar">🔒 https://app.northwindpay.com/invoices/10428</div>
            <div class="browser-canvas">
              <div class="poc-snapshot-card" style="margin-bottom:12px;">
                <div class="micro-label" style="margin-bottom:6px;">AUTHENTICATED OWNER SESSION</div>
                <div style="font-size:13px;font-weight:600;color:#fff;margin-bottom:4px;">a.rivera@northwindpay.com <span class="chip chip-critical" style="font-size:10px;padding:1px 7px;margin-left:6px;">owner</span></div>
                <div style="font-size:11.5px;color:#aeb5be;">Obtained via SQLi bypass on <code>POST /api/auth/login</code></div>
              </div>
              <div class="poc-snapshot-card">
                <div class="micro-label" style="margin-bottom:8px;">SAVED BROWSER CAPTURE · CROSS-TENANT IDOR</div>
                <div style="font-size:14px;font-weight:600;color:#fff;margin-bottom:6px;">Northwind Payments — Invoice #10428</div>
                <div style="font-size:12px;color:#c8cdd2;line-height:1.65;">
                  Tenant owner: <code>meridian-eu</code> (khác phiên <code>harborline-test</code>)<br/>
                  Customer: <strong>J. Kowalski</strong><br/>
                  Amount: <strong>$842.00</strong><br/>
                  Card last-4: <code>XXXX (masked per PCI-DSS)</code><br/>
                  Status: <span style="color:var(--sev-medium);font-weight:600;">200 OK</span> (missing <code>00000</code> → <code>404</code> · unauth → <code>401</code>)
                </div>
              </div>
            </div>
          </div>
        `;

    container.innerHTML = `
      <div class="desktop-wrap">
        <div class="desktop-toolbar">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="micro-label">SESSIONS</span>
            <select class="session-select" id="desktop-session-select" aria-label="Select sandbox session">
              ${Object.entries(DATA.desktopSessions)
                .map(
                  ([key, s]) =>
                    `<option value="${key}" ${key === state.desktopSession ? "selected" : ""}>${escapeHtml(s.label)}</option>`
                )
                .join("")}
            </select>
          </div>
          <button type="button" class="icon-btn" id="btn-term-copy" title="Sao chép output terminal">
            <svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          </button>
        </div>

        <div class="desktop-window">${windowContent}</div>

        <div class="desktop-dock" role="toolbar" aria-label="Desktop dock">
          <button type="button" class="dock-btn ${state.desktopApp === "browser" ? "is-active" : ""}" data-dock-app="browser">
            <span style="font-size:16px;">🌐</span>
            <span>Browser</span>
          </button>
          <button type="button" class="dock-btn ${state.desktopApp === "terminal" ? "is-active" : ""}" data-dock-app="terminal">
            <span style="font-size:15px;font-family:var(--font-mono);">&gt;_</span>
            <span>Terminal</span>
          </button>
          <button type="button" class="dock-btn" data-dock-app="files">
            <span style="font-size:16px;">📁</span>
            <span>Files</span>
          </button>
        </div>
      </div>
    `;

    $("#desktop-session-select").addEventListener("change", (e) => {
      state.desktopSession = e.target.value;
      renderRightPanel();
    });
    $("#btn-term-copy").addEventListener("click", () => {
      const raw = sess.lines.map((l) => (l.prompt ? l.prompt + l.text : l.text)).join("\n");
      copyText(raw, `Đã sao chép log session ${sess.label}`);
    });
    $$("[data-dock-app]", container).forEach((b) => {
      b.addEventListener("click", () => {
        const app = b.dataset.dockApp;
        if (app === "files") {
          openWorkbenchTab("files", { folder: "", filePath: null });
        } else {
          state.desktopApp = app;
          renderRightPanel();
        }
      });
    });
  }

  /* ---- Reports Reader ---- */
  function renderReportsWorkbench(container) {
    const rep = DATA.reports[state.reportId] || DATA.reports.executive;

    container.innerHTML = `
      <div class="report-toolbar">
        <select class="report-select" id="report-select" aria-label="Choose report">
          <option value="executive" ${rep.id === "executive" ? "selected" : ""}>Executive summary</option>
          <option value="technical" ${rep.id === "technical" ? "selected" : ""}>Technical report</option>
        </select>
        <div style="display:flex;align-items:center;gap:4px;">
          <button type="button" class="icon-btn" id="btn-report-download" title="Tải xuống báo cáo (.md)">
            <svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
          </button>
          <button type="button" class="icon-btn" id="btn-report-copy" title="Sao chép báo cáo">
            <svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
          </button>
        </div>
      </div>
      <div class="report-body" id="report-body">
        <details class="report-toc">
          <summary>On this page</summary>
          <div class="report-toc-links">
            ${rep.toc.map((t) => `<a href="#${t.id}">${escapeHtml(t.label)}</a>`).join("")}
          </div>
        </details>
        ${rep.html}
      </div>
    `;

    $("#report-select").addEventListener("change", (e) => {
      state.reportId = e.target.value;
      renderRightPanel();
    });
    $("#btn-report-copy").addEventListener("click", () => {
      const txt = $("#report-body").innerText;
      copyText(txt, `Đã sao chép ${rep.title}`);
    });
    $("#btn-report-download").addEventListener("click", () => {
      const txt = $("#report-body").innerText;
      downloadFile(rep.filename.split("/").pop(), txt, "text/markdown;charset=utf-8");
    });
  }

  /* ---- Finding Detail ---- */
  function renderFindingDetailWorkbench(container) {
    const f = DATA.findings.find((item) => item.id === state.selectedFindingId) || DATA.findings[0];
    container.innerHTML = `
      <div class="doc-subbar">
        <button type="button" class="header-action-btn" id="btn-finding-back" style="height:26px;">← Danh sách Findings</button>
        <span class="font-mono" style="font-size:11px;color:#b8b8b8;">${escapeHtml(f.cwe)}</span>
      </div>
      <div class="obj-detail-pad">
        <div>
          <div class="micro-label" style="margin-bottom:6px;">${f.status === "Verified" ? "VERIFIED FINDING" : "FINDING"} · ${escapeHtml(f.id)}</div>
          <h2 style="margin:0;font-size:18px;line-height:1.35;color:#fff;">${escapeHtml(f.title)}</h2>
        </div>
        <div class="obj-meta-chips">
          <span class="chip chip-${f.severity}" style="text-transform:uppercase;font-weight:700;">${escapeHtml(f.severity)}</span>
          <span class="chip ${f.status === "Verified" ? "chip-success" : ""}">${escapeHtml(f.status)}</span>
          <span class="chip font-mono">${escapeHtml(f.cwe)}</span>
          <span class="chip font-mono">${escapeHtml(f.endpoint)}</span>
        </div>
        <div>
          <div class="doc-section-title">01 &nbsp; MÔ TẢ LỖ HỔNG</div>
          <p style="margin:0;font-size:13px;color:#ececec;line-height:1.6;">${escapeHtml(f.summary)}</p>
        </div>
        <div>
          <div class="doc-section-title">02 &nbsp; BẰNG CHỨNG / PoC ĐÃ CHE MỜ</div>
          <pre class="code-preview">${escapeHtml(f.poc)}</pre>
        </div>
        <div>
          <div class="doc-section-title">03 &nbsp; ĐỐI CHỨNG ÂM (NEGATIVE CONTROL)</div>
          <p style="margin:0;font-size:13px;color:#e6e6e6;line-height:1.55;">${escapeHtml(f.negativeControl)}</p>
        </div>
        <div>
          <div class="doc-section-title">04 &nbsp; KHUYẾN NGHỊ KHẮC PHỤC</div>
          <p style="margin:0;font-size:13px;color:#e6e6e6;line-height:1.55;">${escapeHtml(f.remediation)}</p>
        </div>
      </div>
    `;

    $("#btn-finding-back").addEventListener("click", collapseWorkbench);
  }

  /* ---- Workspace Files (5 Standard Folders + Breadcrumb + Grid/List + Diff/MD) ---- */
  function renderFilesWorkbench(container) {
    // 1. Single File Preview
    if (state.selectedFilePath) {
      const file = DATA.files.find((x) => x.path === state.selectedFilePath);
      if (file) {
        let previewContent = file.content;
        if (file.dynamicConops && state.planAnswered && state.planAnswerText) {
          previewContent = JSON.stringify(
            {
              mode: "staged-web-pentest",
              priority_focus: state.planAnswerText,
              phases: ["recon", "threat-model", "initial-access", "post-exploit", "verify", "report"]
            },
            null,
            2
          );
        }

        let bodyHtml = "";
        if (file.diff) {
          bodyHtml = `
            <div>
              <div class="diff-header">
                <span>${escapeHtml(file.diff.filename)}</span>
                <span><span class="diff-stat-add">+${file.diff.added}</span><span class="diff-stat-del">−${file.diff.removed}</span></span>
              </div>
              <pre class="diff-box">${file.diff.lines
                .map((l) => `<span class="diff-line ${l.type}">${escapeHtml(l.text)}</span>`)
                .join("")}</pre>
            </div>`;
        } else if (file.richHtml) {
          bodyHtml = file.richHtml;
        } else {
          bodyHtml = `<pre class="code-preview">${escapeHtml(previewContent)}</pre>`;
        }

        const fileName = file.path.split("/").pop();
        container.innerHTML = `
          <div class="doc-subbar">
            <div class="files-breadcrumb">
              <button type="button" class="crumb-btn" id="crumb-root">Workspace</button>
              <span>›</span>
              <button type="button" class="crumb-btn" id="crumb-folder">${escapeHtml(file.folder)}</button>
              <span>›</span>
              <span style="color:#fff;font-family:var(--font-mono);font-size:11.5px;">${escapeHtml(fileName)}</span>
            </div>
            <button type="button" class="icon-btn" id="btn-file-copy" title="Sao chép nội dung tệp">
              <svg class="icon-14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            </button>
          </div>
          <div class="doc-content">
            ${bodyHtml}
          </div>
          <div class="files-footer-bar">
            <span>/workspace/${escapeHtml(file.path)}</span>
            <span>${escapeHtml(file.size)}</span>
          </div>
        `;

        $("#crumb-root").addEventListener("click", () => {
          state.selectedFilePath = null;
          state.fileFolder = "";
          renderRightPanel();
        });
        $("#crumb-folder").addEventListener("click", () => {
          state.selectedFilePath = null;
          state.fileFolder = file.folder;
          renderRightPanel();
        });
        $("#btn-file-copy").addEventListener("click", () =>
          copyText(previewContent, `Đã sao chép ${file.path}`)
        );
        return;
      }
    }

    // 2. Folder or Root /workspace Browser
    const q = state.fileSearch.trim().toLowerCase();
    const isRoot = !state.fileFolder && !q && state.fileTypeFilter === "all";

    const matchingFiles = DATA.files.filter((f) => {
      if (state.fileFolder && f.folder !== state.fileFolder) return false;
      if (state.fileTypeFilter !== "all" && f.type !== state.fileTypeFilter) return false;
      if (q && !f.path.toLowerCase().includes(q)) return false;
      return true;
    });

    const renderListContent = () => {
      if (isRoot) {
        const folderCards = DATA.folders.map((folder) => {
          const count = DATA.files.filter((f) => f.folder === folder).length;
          return { folder, count };
        });

        if (state.fileViewMode === "grid") {
          return `<div class="files-grid">
            ${folderCards
              .map(
                (fc) => `
              <button type="button" class="file-grid-card" data-open-folder="${fc.folder}">
                <span style="font-size:20px;">📁</span>
                <span class="file-grid-name">${escapeHtml(fc.folder)}/</span>
                <span class="file-grid-meta">${fc.count} files</span>
              </button>`
              )
              .join("")}
          </div>`;
        }
        return `<div class="files-list">
          ${folderCards
            .map(
              (fc) => `
            <button type="button" class="file-row" data-open-folder="${fc.folder}">
              <span class="file-row-path">📁 ${escapeHtml(fc.folder)}/</span>
              <span class="file-row-meta">${fc.count} files</span>
            </button>`
            )
            .join("")}
        </div>`;
      }

      if (!matchingFiles.length) {
        return `<div class="summary-empty" style="padding:28px;">Không tìm thấy tệp phù hợp.</div>`;
      }

      if (state.fileViewMode === "grid") {
        return `<div class="files-grid">
          ${matchingFiles
            .map(
              (f) => `
            <button type="button" class="file-grid-card" data-pick-file="${escapeHtml(f.path)}">
              <span style="font-size:18px;">📄</span>
              <span class="file-grid-name">${escapeHtml(f.path.split("/").pop())}</span>
              <span class="file-grid-meta">${escapeHtml(f.size)}</span>
            </button>`
            )
            .join("")}
        </div>`;
      }

      return `<div class="files-list">
        ${matchingFiles
          .map(
            (f) => `
          <button type="button" class="file-row" data-pick-file="${escapeHtml(f.path)}">
            <span class="file-row-path">📄 ${escapeHtml(state.fileFolder ? f.path.split("/").pop() : f.path)}</span>
            <span class="file-row-meta">${escapeHtml(f.size)}</span>
          </button>`
          )
          .join("")}
      </div>`;
    };

    container.innerHTML = `
      <div class="files-toolbar">
        <div class="files-breadcrumb">
          <button type="button" class="crumb-btn" id="crumb-root">Workspace</button>
          ${state.fileFolder ? `<span>›</span><span style="color:#fff;font-family:var(--font-mono);font-size:12px;">${escapeHtml(state.fileFolder)}</span>` : ""}
        </div>
        <div class="files-filter-row">
          <input type="text" class="files-search" id="files-search-input" placeholder="Tìm tệp hoặc thư mục..." value="${escapeHtml(state.fileSearch)}" />
          <select class="files-type-select" id="files-type-select" aria-label="Filter file type">
            <option value="all" ${state.fileTypeFilter === "all" ? "selected" : ""}>All types</option>
            <option value="md" ${state.fileTypeFilter === "md" ? "selected" : ""}>Markdown</option>
            <option value="json" ${state.fileTypeFilter === "json" ? "selected" : ""}>JSON</option>
          </select>
          <div class="view-toggle-group" role="group" aria-label="View mode">
            <button type="button" class="view-toggle-btn ${state.fileViewMode === "list" ? "is-active" : ""}" data-view-mode="list" title="List view">≡</button>
            <button type="button" class="view-toggle-btn ${state.fileViewMode === "grid" ? "is-active" : ""}" data-view-mode="grid" title="Grid view">⊞</button>
          </div>
        </div>
      </div>
      ${renderListContent()}
      <div class="files-footer-bar">
        <span>/workspace${state.fileFolder ? "/" + escapeHtml(state.fileFolder) : ""}</span>
        <span>${isRoot ? `${DATA.folders.length} folders · ${DATA.files.length} files` : `${matchingFiles.length} files`}</span>
      </div>
    `;

    $("#crumb-root").addEventListener("click", () => {
      state.fileFolder = "";
      state.fileSearch = "";
      state.fileTypeFilter = "all";
      renderRightPanel();
    });

    const input = $("#files-search-input");
    input.addEventListener("input", (e) => {
      state.fileSearch = e.target.value;
      renderFilesWorkbench(container);
      const nextInput = $("#files-search-input");
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
      }
    });

    $("#files-type-select").addEventListener("change", (e) => {
      state.fileTypeFilter = e.target.value;
      renderFilesWorkbench(container);
    });

    $$("[data-view-mode]", container).forEach((b) => {
      b.addEventListener("click", () => {
        state.fileViewMode = b.dataset.viewMode;
        renderFilesWorkbench(container);
      });
    });

    $$("[data-open-folder]", container).forEach((b) => {
      b.addEventListener("click", () => {
        state.fileFolder = b.dataset.openFolder;
        renderFilesWorkbench(container);
      });
    });

    $$("[data-pick-file]", container).forEach((b) => {
      b.addEventListener("click", () => {
        state.selectedFilePath = b.dataset.pickFile;
        renderRightPanel();
      });
    });
  }

  /* ------------------------------------------------------------------------
     Plan Question Modal
     ------------------------------------------------------------------------ */
  function openQuestionModal() {
    const q = DATA.plan.questionCard;
    state.modalDraftOptionId = state.planSelectedOptionId || "payments";
    els.questionModalTitle.textContent = q.prompt;
    els.questionModalSubtitle.textContent = q.modalSubtitle;
    renderModalOptions();
    els.questionModal.hidden = false;
  }

  function closeQuestionModal() {
    els.questionModal.hidden = true;
  }

  function renderModalOptions() {
    const q = DATA.plan.questionCard;
    els.modalOptions.innerHTML = q.options
      .map((opt) => {
        const selected = opt.id === state.modalDraftOptionId;
        return `
          <button type="button" class="modal-option ${selected ? "is-selected" : ""} ${opt.isOther ? "is-other" : ""}" data-opt-id="${opt.id}" role="radio" aria-checked="${selected}">
            <span class="option-radio" aria-hidden="true"></span>
            <span class="option-text">
              <span>${escapeHtml(opt.label)}</span>
              ${opt.desc ? `<span class="option-desc">${escapeHtml(opt.desc)}</span>` : ""}
            </span>
          </button>`;
      })
      .join("");

    els.modalOtherWrap.hidden = state.modalDraftOptionId !== "other";
    els.btnModalConfirm.disabled = !state.modalDraftOptionId;

    $$("[data-opt-id]", els.modalOptions).forEach((btn) => {
      btn.addEventListener("click", () => {
        state.modalDraftOptionId = btn.dataset.optId;
        renderModalOptions();
        if (state.modalDraftOptionId === "other") {
          els.modalOtherInput.focus();
        }
      });
    });
  }

  function confirmQuestionModal() {
    const opt = DATA.plan.questionCard.options.find((o) => o.id === state.modalDraftOptionId);
    if (!opt) return;
    let answerLabel = opt.label;
    if (opt.isOther) {
      const custom = els.modalOtherInput.value.trim();
      answerLabel = custom || "Tùy chỉnh: ưu tiên kiểm tra logic phân quyền & API thanh toán";
    }
    state.planSelectedOptionId = opt.id;
    state.planAnswerText = answerLabel;
    state.planAnswered = true;
    closeQuestionModal();

    els.composerInput.placeholder = "Yêu cầu Soundwave chỉnh sửa kế hoạch…";
    renderHeaderRight();
    renderPlanChat();
    renderRightPanel();
    showToast("Đã cập nhật ưu tiên vào plan/conops.json");
    requestAnimationFrame(() => {
      els.chatScroll.scrollTop = els.chatScroll.scrollHeight;
    });
  }

  /* ------------------------------------------------------------------------
     Guided Tour (Spotlight Coachmarks)
     ------------------------------------------------------------------------ */
  function startTour() {
    state.tourActive = true;
    state.tourIndex = 0;
    els.introModal.hidden = true;
    els.tourLayer.hidden = false;
    showTourStep();
  }

  function endTour() {
    state.tourActive = false;
    els.tourLayer.hidden = true;
  }

  function showTourStep() {
    const step = DATA.tourSteps[state.tourIndex];
    if (!step) return endTour();

    if (step.ensureMode && state.mode !== step.ensureMode) {
      setMode(step.ensureMode);
    }
    if (step.jumpComplete && state.mode === "red" && !state.redCompleted) {
      showCompletedRedRun();
    }

    requestAnimationFrame(() => {
      const target = document.querySelector(step.selector);
      els.tourTitle.textContent = step.title;
      els.tourBody.textContent = step.body;
      els.tourProgress.textContent = `${state.tourIndex + 1} of ${DATA.tourSteps.length}`;
      els.btnTourPrev.disabled = state.tourIndex === 0;
      els.btnTourNext.textContent =
        state.tourIndex >= DATA.tourSteps.length - 1 ? "Hoàn tất" : "Tiếp →";

      if (!target) return;
      const r = target.getBoundingClientRect();
      const pad = 6;
      els.tourSpotlight.style.top = `${Math.max(4, r.top - pad)}px`;
      els.tourSpotlight.style.left = `${Math.max(4, r.left - pad)}px`;
      els.tourSpotlight.style.width = `${Math.max(36, r.width + pad * 2)}px`;
      els.tourSpotlight.style.height = `${Math.max(32, r.height + pad * 2)}px`;

      const popW = 320;
      const popH = 190;
      let left = r.right + 16;
      let top = r.top;
      if (left + popW > window.innerWidth - 16) {
        left = r.left - popW - 16;
      }
      if (left < 16) {
        left = Math.min(Math.max(16, r.left), window.innerWidth - popW - 16);
        top = r.bottom + 14;
      }
      if (top + popH > window.innerHeight - 16) {
        top = Math.max(16, window.innerHeight - popH - 16);
      }
      els.tourPopover.style.left = `${left}px`;
      els.tourPopover.style.top = `${top}px`;
    });
  }

  /* ------------------------------------------------------------------------
     Wire Global Event Listeners
     ------------------------------------------------------------------------ */
  function bindEvents() {
    els.modeTabs.forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    els.btnCompactMode.addEventListener("click", () => {
      const open = els.compactModeMenu.hidden;
      els.compactModeMenu.hidden = !open;
      els.btnCompactMode.setAttribute("aria-expanded", String(open));
    });
    $$("button", els.compactModeMenu).forEach((b) => {
      b.addEventListener("click", () => {
        els.compactModeMenu.hidden = true;
        els.btnCompactMode.setAttribute("aria-expanded", "false");
        setMode(b.dataset.mode);
      });
    });

    els.btnSwitchNext.addEventListener("click", () => {
      setMode(state.mode === "plan" ? "red" : "plan");
    });
    els.btnGuidedTour.addEventListener("click", startTour);
    els.btnIntro.addEventListener("click", (e) => {
      e.preventDefault();
      els.introModal.hidden = false;
    });

    els.btnFullscreen.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {
          els.spatialStage.classList.toggle("is-fullscreen");
        });
      } else {
        document.exitFullscreen?.();
      }
    });

    document.addEventListener("fullscreenchange", () => {
      const isFs = Boolean(document.fullscreenElement);
      els.spatialStage.classList.toggle("is-fullscreen", isFs);
      els.fullscreenLabel.textContent = isFs ? "Exit fullscreen" : "Explore fullscreen";
      els.fullscreenIcon.textContent = isFs ? "⤡" : "⤢";
    });

    els.btnSidebarToggle.addEventListener("click", () => {
      state.sidebarExpanded = !state.sidebarExpanded;
      els.sidebarRail.dataset.expanded = String(state.sidebarExpanded);
      els.btnSidebarToggle.setAttribute(
        "aria-label",
        state.sidebarExpanded ? "Collapse sidebar" : "Expand sidebar"
      );
    });

    els.btnRailFindings.addEventListener("click", () => {
      if (state.mode !== "red") setMode("red");
      showCompletedRedRun();
      collapseWorkbench();
      requestAnimationFrame(() => {
        const panelScroll = $(".summary-scroll", els.rightPanelInner);
        if (panelScroll) panelScroll.scrollTop = panelScroll.scrollHeight;
      });
    });

    els.btnRailDemo.addEventListener("click", () => {
      collapseWorkbench();
    });

    els.btnRailTutorial.addEventListener("click", startTour);

    els.chatScroll.addEventListener("scroll", updateJumpButton);
    els.btnJumpLatest.addEventListener("click", () => {
      els.chatScroll.scrollTop = els.chatScroll.scrollHeight;
    });

    els.btnModalClose.addEventListener("click", closeQuestionModal);
    els.btnModalConfirm.addEventListener("click", confirmQuestionModal);
    els.questionModal.addEventListener("click", (e) => {
      if (e.target === els.questionModal) closeQuestionModal();
    });

    els.btnIntroClose.addEventListener("click", () => (els.introModal.hidden = true));
    els.btnIntroDismiss.addEventListener("click", () => (els.introModal.hidden = true));
    els.btnIntroStartTour.addEventListener("click", startTour);
    els.introModal.addEventListener("click", (e) => {
      if (e.target === els.introModal) els.introModal.hidden = true;
    });

    els.btnTourSkip.addEventListener("click", endTour);
    els.btnTourPrev.addEventListener("click", () => {
      if (state.tourIndex > 0) {
        state.tourIndex -= 1;
        showTourStep();
      }
    });
    els.btnTourNext.addEventListener("click", () => {
      if (state.tourIndex < DATA.tourSteps.length - 1) {
        state.tourIndex += 1;
        showTourStep();
      } else {
        endTour();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!els.questionModal.hidden) closeQuestionModal();
        else if (!els.introModal.hidden) els.introModal.hidden = true;
        else if (state.tourActive) endTour();
        else if (state.addMenuOpen) {
          state.addMenuOpen = false;
          renderRightPanel();
        }
      }
    });

    window.addEventListener("resize", () => {
      if (state.tourActive) showTourStep();
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  bindEvents();
  setMode("plan");
})();
