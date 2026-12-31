(function () {
  "use strict";

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  async function readJson(res) {
    var text = await res.text();
    try {
      return JSON.parse(text);
    } catch (err) {
      return { error: text.slice(0, 400) || "Unexpected response." };
    }
  }

  function setStatus(el, message, kind) {
    if (!el) return;
    el.textContent = message;
    el.classList.remove("is-ok", "is-error");
    if (kind) el.classList.add("is-" + kind);
  }

  // Sign in
  var loginForm = qs("#login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var errorBox = qs("#login-error");
      var button = loginForm.querySelector("button[type=submit]");
      errorBox.hidden = true;
      button.disabled = true;
      try {
        var res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: qs("#username").value,
            password: qs("#password").value
          })
        });
        var data = await readJson(res);
        if (res.ok) {
          window.location.href = "/portal";
          return;
        }
        errorBox.textContent = data.error || "Sign-in failed.";
        errorBox.hidden = false;
      } catch (err) {
        errorBox.textContent = "Could not reach the server. Try again.";
        errorBox.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  }

  // Payment search
  var paymentForm = qs("#payment-search-form");
  if (paymentForm) {
    var body = qs("#payments-body");
    var note = qs("#payment-search-note");
    var input = qs("#payment-q");
    var loadPayments = async function (query) {
      body.innerHTML = '<tr><td colspan="6" class="empty">Searching…</td></tr>';
      try {
        var res = await fetch("/api/payments/search?q=" + encodeURIComponent(query));
        var data = await readJson(res);
        if (!res.ok) {
          body.innerHTML = '<tr><td colspan="6" class="empty">' + escapeHtml(data.error || "Search failed.") + "</td></tr>";
          return;
        }
        var rows = data.rows || [];
        var shown = rows.slice(0, 100);
        note.textContent = data.count + " payment" + (data.count === 1 ? "" : "s") + " matched" +
          (rows.length > shown.length ? " — showing the first " + shown.length : "") + ".";
        if (!shown.length) {
          body.innerHTML = '<tr><td colspan="6" class="empty">No payments found.</td></tr>';
          return;
        }
        body.innerHTML = shown.map(function (row) {
          return "<tr>" +
            "<td class=\"nowrap\">" + escapeHtml(row.created_at) + "</td>" +
            "<td>" + escapeHtml(row.customer) + "</td>" +
            "<td class=\"mono\">" + escapeHtml(row.reference) + "</td>" +
            "<td>" + escapeHtml(row.tenant) + "</td>" +
            "<td class=\"num\">" + escapeHtml(row.amount) + " " + escapeHtml(row.currency) + "</td>" +
            "<td><span class=\"badge badge-" + escapeHtml(row.status) + "\">" + escapeHtml(row.status) + "</span></td>" +
            "</tr>";
        }).join("");
      } catch (err) {
        body.innerHTML = '<tr><td colspan="6" class="empty">Could not reach the payments service.</td></tr>';
      }
    };
    paymentForm.addEventListener("submit", function (event) {
      event.preventDefault();
      loadPayments(input.value.trim());
    });
    loadPayments("");
  }

  // Profile bio
  var bioButton = qs("#bio-save");
  if (bioButton) {
    bioButton.addEventListener("click", async function () {
      var status = qs("#bio-status");
      bioButton.disabled = true;
      setStatus(status, "Saving…");
      try {
        var res = await fetch("/profile/bio", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bio: qs("#bio").value })
        });
        var data = await readJson(res);
        if (res.ok && data.ok) {
          setStatus(status, "Bio saved.", "ok");
        } else {
          setStatus(status, data.error || "Could not save bio.", "error");
        }
      } catch (err) {
        setStatus(status, "Could not reach the server.", "error");
      } finally {
        bioButton.disabled = false;
      }
    });
  }

  // Avatar upload
  var avatarForm = qs("#avatar-form");
  if (avatarForm) {
    avatarForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      var status = qs("#avatar-status");
      var fileInput = qs("#avatar-file");
      if (!fileInput.files || !fileInput.files.length) {
        setStatus(status, "Choose an image first.", "error");
        return;
      }
      var button = avatarForm.querySelector("button[type=submit]");
      button.disabled = true;
      setStatus(status, "Uploading…");
      try {
        var form = new FormData();
        form.append("avatar", fileInput.files[0]);
        var res = await fetch("/upload", { method: "POST", body: form });
        var data = await readJson(res);
        if (res.ok && data.ok) {
          setStatus(status, "Avatar updated.", "ok");
          window.location.reload();
          return;
        }
        setStatus(status, data.error || "Upload failed.", "error");
      } catch (err) {
        setStatus(status, "Could not reach the server.", "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  // Webhook tester
  var webhookButton = qs("#webhook-test");
  if (webhookButton) {
    webhookButton.addEventListener("click", async function () {
      var status = qs("#webhook-status");
      var result = qs("#webhook-result");
      webhookButton.disabled = true;
      setStatus(status, "Sending test request…");
      try {
        var res = await fetch("/settings/webhooks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: qs("#webhook-url").value.trim() })
        });
        var data = await readJson(res);
        result.hidden = false;
        result.textContent = JSON.stringify(data, null, 2);
        setStatus(status, res.ok ? "Test complete." : "Test failed.", res.ok ? "ok" : "error");
      } catch (err) {
        setStatus(status, "Could not reach the server.", "error");
      } finally {
        webhookButton.disabled = false;
      }
    });
  }

  // Account email
  var emailButton = qs("#email-save");
  if (emailButton) {
    emailButton.addEventListener("click", async function () {
      var status = qs("#email-status");
      emailButton.disabled = true;
      setStatus(status, "Updating…");
      try {
        var email = qs("#account-email").value.trim();
        var res = await fetch("/account/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email })
        });
        var data = await readJson(res);
        if (res.ok && data.ok) {
          setStatus(status, "Email updated.", "ok");
          var current = qs("#email-current");
          if (current) current.innerHTML = "Currently on file: <strong>" + escapeHtml(data.email) + "</strong>";
        } else {
          setStatus(status, data.error || "Could not update email.", "error");
        }
      } catch (err) {
        setStatus(status, "Could not reach the server.", "error");
      } finally {
        emailButton.disabled = false;
      }
    });
  }
})();
