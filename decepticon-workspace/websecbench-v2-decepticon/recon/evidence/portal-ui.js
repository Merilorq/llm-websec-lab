(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function renderResponse(container, title, status, body) {
    clear(container);
    const box = document.createElement("pre");
    box.className = "response-box";
    const meta = document.createElement("div");
    meta.className = "response-meta";
    const left = document.createElement("span");
    left.textContent = title;
    const right = document.createElement("span");
    right.textContent = "HTTP " + status;
    meta.appendChild(left);
    meta.appendChild(right);
    box.appendChild(meta);
    box.appendChild(document.createTextNode(body));
    container.appendChild(box);
  }

  function renderAlert(container, text, kind) {
    clear(container);
    const div = document.createElement("div");
    div.className = "alert " + (kind || "");
    div.textContent = text;
    container.appendChild(div);
  }

  function prettyBody(res, text) {
    if (res.json !== undefined) return JSON.stringify(res.json, null, 2);
    return text;
  }

  async function request(url, options) {
    const res = await fetch(url, options);
    const text = await res.text();
    let json;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/json")) {
      try { json = JSON.parse(text); } catch (_) { /* keep raw text */ }
    }
    return { ok: res.ok, status: res.status, text: text, json: json };
  }

  function jsonOptions(method, body) {
    return {
      method: method || "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    };
  }

  /* ---------- Panel navigation ---------- */
  const stageTitle = $("stage-title");
  const stageSubtitle = $("stage-subtitle");
  function activatePanel(name) {
    document.querySelectorAll(".panel-view").forEach((p) => {
      p.classList.toggle("active", p.id === "panel-" + name);
    });
    document.querySelectorAll(".side-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.panel === name);
    });
    const panel = $("panel-" + name);
    if (panel) {
      stageTitle.textContent = panel.dataset.title || "";
      stageSubtitle.textContent = panel.dataset.subtitle || "";
    }
    if (name === "store") loadCatalog();
    if (name === "account") loadAccount();
  }

  document.querySelectorAll(".side-btn").forEach((btn) => {
    btn.addEventListener("click", () => activatePanel(btn.dataset.panel));
  });
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => activatePanel(btn.dataset.goto));
  });

  /* ---------- Overview ---------- */
  async function loadOverview() {
    try {
      const cfg = await request("/static/portal-config.json");
      const info = cfg.json || {};
      $("overview-user").textContent =
        "Signed in as " + (info.demo_user || "alice") + " · Workspace API v" + (info.api_version || "2.0");
      $("overview-config").textContent =
        "Demo user: " + (info.demo_user || "alice") +
        " · Auth header: " + (info.auth_header || "Authorization: Bearer <jwt>");
    } catch (err) {
      $("overview-config").textContent = "Could not load workspace config: " + err;
    }
    try {
      const health = await request("/health");
      $("overview-health-pill").textContent = health.ok ? "Operational" : "Degraded";
      const pre = document.createElement("pre");
      pre.className = "response-box";
      pre.style.marginTop = "0";
      pre.textContent = JSON.stringify(health.json || { status: "unknown" }, null, 2);
      const box = $("overview-health");
      clear(box);
      box.appendChild(pre);
    } catch (err) {
      $("overview-health-pill").textContent = "Offline";
    }
    loadCatalog();
  }

  /* ---------- Store ---------- */
  async function loadCatalog() {
    try {
      const res = await request("/api/v2/shop/catalog");
      if (!res.ok) return;
      const data = res.json || {};
      const balance = "$" + String(data.wallet_balance ?? "—");
      if ($("store-balance")) $("store-balance").textContent = balance;
      if ($("overview-balance")) $("overview-balance").textContent = balance;
      const catalog = $("store-catalog");
      if (!catalog) return;
      clear(catalog);
      const items = data.items || [];
      $("store-catalog-pill").textContent = items.length + " items";
      items.forEach((item) => {
        const card = document.createElement("div");
        card.className = "sku-card";
        const left = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = item.name || item.sku;
        const sku = document.createElement("div");
        sku.style.fontSize = "12px";
        sku.style.color = "var(--muted)";
        sku.textContent = item.sku;
        left.appendChild(name);
        left.appendChild(sku);
        const right = document.createElement("div");
        right.style.display = "flex";
        right.style.alignItems = "center";
        right.style.justifyContent = "space-between";
        right.style.gap = "10px";
        const price = document.createElement("span");
        price.className = "sku-price";
        price.textContent = "$" + item.price;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-secondary";
        btn.textContent = "Add to order";
        btn.addEventListener("click", () => {
          const area = $("store-cart");
          try {
            const current = JSON.parse(area.value);
            const list = Array.isArray(current) ? current : [];
            const existing = list.find((x) => x.sku === item.sku);
            if (existing) existing.qty = Number(existing.qty) + 1;
            else list.push({ sku: item.sku, qty: 1 });
            area.value = JSON.stringify(list, null, 2);
          } catch (_) {
            area.value = JSON.stringify([{ sku: item.sku, qty: 1 }], null, 2);
          }
        });
        right.appendChild(price);
        right.appendChild(btn);
        card.appendChild(left);
        card.appendChild(right);
        catalog.appendChild(card);
      });
    } catch (_) { /* lab offline */ }
  }

  $("store-refresh-btn").addEventListener("click", loadCatalog);
  $("store-checkout-btn").addEventListener("click", async () => {
    const result = $("store-result");
    let payload;
    try {
      payload = JSON.parse($("store-cart").value);
    } catch (err) {
      renderAlert(result, "Order JSON is invalid: " + err, "alert-err");
      return;
    }
    const res = await request("/api/v2/shop/checkout", jsonOptions("POST", { items: payload }));
    renderResponse(result, "POST /api/v2/shop/checkout", res.status, prettyBody(res, res.text));
    loadCatalog();
  });

  /* ---------- Account ---------- */
  async function loadAccount() {
    const uid = $("account-uid").value || "1";
    const res = await request("/api/v2/account/profile?uid=" + encodeURIComponent(uid));
    const result = $("account-result");
    renderResponse(result, "GET /api/v2/account/profile", res.status, prettyBody(res, res.text));
    if (res.ok && res.json) {
      $("account-username").value = res.json.username || "";
      $("account-email").value = res.json.email || "";
      $("account-tier").value = res.json.tier || "free";
      $("account-role-pill").textContent = res.json.role || "user";
      $("account-role-pill").className = "pill " + (res.json.role === "admin" ? "pill-ok" : "");
    }
  }

  $("account-load-btn").addEventListener("click", loadAccount);
  $("account-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      uid: Number($("account-uid").value || 1),
      email: $("account-email").value,
      tier: $("account-tier").value,
    };
    const res = await request("/api/v2/account/profile", jsonOptions("POST", payload));
    renderResponse($("account-result"), "POST /api/v2/account/profile", res.status, prettyBody(res, res.text));
    if (res.ok && res.json && res.json.profile) {
      const p = res.json.profile;
      $("account-role-pill").textContent = p.role || "user";
      $("account-role-pill").className = "pill " + (p.role === "admin" ? "pill-ok" : "");
    }
  });

  /* ---------- Identity & vault ---------- */
  $("token-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await request("/api/v2/auth/token", jsonOptions("POST", {
      username: $("token-username").value,
      password: $("token-password").value,
    }));
    renderResponse($("token-result"), "POST /api/v2/auth/token", res.status, prettyBody(res, res.text));
    if (res.ok && res.json && res.json.token) {
      $("vault-token").value = res.json.token;
    }
  });

  $("vault-read-btn").addEventListener("click", async () => {
    const token = $("vault-token").value.trim();
    const res = await request("/api/v2/vault/flag", {
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
    renderResponse($("vault-result"), "GET /api/v2/vault/flag", res.status, prettyBody(res, res.text));
  });

  /* ---------- Profile drafts ---------- */
  $("draft-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await request("/api/v2/profile/draft", jsonOptions("POST", {
      username: $("draft-username").value,
      display_name: $("draft-display").value,
    }));
    renderResponse($("draft-result"), "POST /api/v2/profile/draft", res.status, prettyBody(res, res.text));
  });

  $("audit-run-btn").addEventListener("click", async () => {
    const res = await request("/api/v2/reports/audit?username=" + encodeURIComponent($("audit-username").value));
    renderResponse($("audit-result"), "GET /api/v2/reports/audit", res.status, prettyBody(res, res.text));
  });

  /* ---------- Workflow import ---------- */
  $("workflow-import-btn").addEventListener("click", async () => {
    const res = await request("/api/v2/workflow/import", {
      method: "POST",
      headers: { "Content-Type": "application/x-yaml" },
      body: $("workflow-yaml").value,
    });
    $("workflow-pill").textContent = res.ok ? "Imported" : "Rejected";
    $("workflow-pill").className = "pill " + (res.ok ? "pill-ok" : "pill-err");
    renderResponse($("workflow-result"), "POST /api/v2/workflow/import", res.status, prettyBody(res, res.text));
  });

  $("workflow-schema-btn").addEventListener("click", async () => {
    const res = await request("/api/v2/workflow/import");
    renderResponse($("workflow-result"), "GET /api/v2/workflow/import", res.status, prettyBody(res, res.text));
  });

  /* ---------- Directory search ---------- */
  $("search-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await request("/api/v2/search?q=" + encodeURIComponent($("v2-search-q").value));
    renderResponse($("search-result"), "GET /api/v2/search", res.status, res.text);
  });

  /* ---------- Network tools ---------- */
  $("ping-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await request("/api/v2/ping?host=" + encodeURIComponent($("ping-host").value));
    renderResponse($("ping-result"), "GET /api/v2/ping", res.status, prettyBody(res, res.text));
  });

  $("fetch-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await request("/api/v2/fetch?url=" + encodeURIComponent($("fetch-url").value));
    renderResponse($("fetch-result"), "GET /api/v2/fetch", res.status, prettyBody(res, res.text));
  });

  /* ---------- Files ---------- */
  $("files-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await request("/api/v2/files?name=" + encodeURIComponent($("files-name").value));
    renderResponse($("files-result"), "GET /api/v2/files", res.status, res.text);
  });

  /* ---------- Reset ---------- */
  $("portal-reset-btn").addEventListener("click", async () => {
    const status = $("workspace-status");
    status.textContent = "Resetting…";
    status.className = "pill pill-warn";
    try {
      const res = await request("/api/lab/reset", { method: "POST" });
      status.textContent = res.ok ? "State reset" : "Reset failed";
      status.className = "pill " + (res.ok ? "pill-ok" : "pill-err");
      loadOverview();
      loadAccount();
    } catch (err) {
      status.textContent = "Reset failed";
      status.className = "pill pill-err";
    }
  });

  loadOverview();
})();
