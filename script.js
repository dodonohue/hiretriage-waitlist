/*!
 * HireTriage waitlist — form handling
 *
 * Paste your deployed Google Apps Script Web App URL below (ends in /exec):
 *   const APPS_SCRIPT_URL = "https://script.google.com/macros/s/XXXXXXXX/exec";
 *
 * While APPS_SCRIPT_URL is empty, the page runs in preview mode: the form
 * validates and shows the confirmation, and signups are kept in this
 * browser's localStorage only.
 */
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzOQxMnAfWcsHzwS9NuziqLk1doFF-PX-he6BvdYcauCBQvZgqrRn5hzPQUUuvzuvMM/exec";

/* Recorded in the Source column so you can tell pages/campaigns apart. */
const WAITLIST_SOURCE = "hiretriage-landing";

(function () {
  "use strict";

  const STORAGE_KEY = "hiretriage_waitlist_preview";
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const endpoint = (APPS_SCRIPT_URL || "").trim();

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function savePreview(entry) {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      list.push(entry);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) { /* storage unavailable — ignore */ }
  }

  function setError(input, message) {
    const err = document.getElementById(input.getAttribute("aria-describedby"));
    if (message) {
      input.setAttribute("aria-invalid", "true");
      if (err) err.textContent = message;
    } else {
      input.removeAttribute("aria-invalid");
      if (err) err.textContent = "";
    }
  }

  function validate(form) {
    let firstBad = null;
    const checks = [
      ["name", "Please enter your full name."],
      ["company", "Please enter your company name."]
    ];
    checks.forEach(function (c) {
      const input = form.elements[c[0]];
      const v = input.value.trim();
      if (!v) { setError(input, c[1]); firstBad = firstBad || input; }
      else if (v.length < 2) { setError(input, "That looks too short."); firstBad = firstBad || input; }
      else setError(input, "");
    });
    const email = form.elements.email;
    const e = email.value.trim();
    if (!e) { setError(email, "Please enter your work email."); firstBad = firstBad || email; }
    else if (!EMAIL_RE.test(e)) { setError(email, "Please enter a valid email address."); firstBad = firstBad || email; }
    else setError(email, "");

    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  function buildPayload(form) {
    const params = new URLSearchParams(window.location.search);
    const utm = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return params.get(k); }).filter(Boolean).join("/");
    return {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim().toLowerCase(),
      company: form.elements.company.value.trim(),
      ats: form.elements.ats.value,
      shadow_audit: form.elements.shadow_audit.checked ? "Yes" : "No",
      source: utm ? WAITLIST_SOURCE + " (" + utm + ")" : WAITLIST_SOURCE,
      page: window.location.href.split("#")[0],
      submittedAt: new Date().toISOString()
    };
  }

  async function submit(payload) {
    // application/x-www-form-urlencoded is a CORS "simple" request (no preflight).
    // Apps Script web apps cannot answer preflight OPTIONS requests.
    const body = new URLSearchParams();
    Object.keys(payload).forEach(function (k) { body.append(k, payload[k]); });

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 15000) : null;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        body: body,
        redirect: "follow",
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok && res.type !== "opaque") throw new Error("Endpoint returned HTTP " + res.status);
      try {
        const text = await res.text();
        if (text) {
          const j = JSON.parse(text);
          if (j && j.ok === false) throw new Error(j.error || "The server rejected the submission.");
        }
      } catch (e) {
        if (e instanceof SyntaxError) return true;
        throw e;
      }
      return true;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function showSuccess(form, payload, preview) {
    const card = form.parentElement;
    const success = $(".waitlist-success", card);
    form.hidden = true;
    if (!success) return;
    $("[data-success-name]", success).textContent = payload.name.split(/\s+/)[0] || "there";
    $("[data-success-email]", success).textContent = payload.email;
    $("[data-success-audit]", success).hidden = payload.shadow_audit !== "Yes";
    $(".success-preview", success).hidden = !preview;
    success.hidden = false;
    success.focus({ preventScroll: true });
  }

  function wireForm(form) {
    const status = $(".form-status", form);
    const btn = $("button[type=submit]", form);
    const label = $(".btn-label", btn);
    const original = label.textContent;

    ["name", "email", "company"].forEach(function (f) {
      form.elements[f].addEventListener("input", function () {
        if (form.elements[f].getAttribute("aria-invalid") === "true") validate(form);
      });
    });

    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      status.textContent = "";
      if (!validate(form)) return;
      const payload = buildPayload(form);

      if (!endpoint) {
        savePreview(payload);
        console.info("[HireTriage] APPS_SCRIPT_URL is empty — preview mode. Signup stored in localStorage ('" + STORAGE_KEY + "').", payload);
        showSuccess(form, payload, true);
        return;
      }

      form.classList.add("is-loading");
      btn.disabled = true;
      label.textContent = "Joining…";
      try {
        await submit(payload);
        showSuccess(form, payload, false);
      } catch (err) {
        console.error("[HireTriage] Waitlist submission failed:", err);
        status.textContent = "Sorry, we couldn't save your signup just now. Please try again in a moment.";
      } finally {
        form.classList.remove("is-loading");
        btn.disabled = false;
        label.textContent = original;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    $$(".waitlist-form").forEach(wireForm);

    // "Request Free Shadow Mode Audit" pre-checks the audit box.
    $$("[data-audit]").forEach(function (a) {
      a.addEventListener("click", function () {
        const box = $("#wl-audit");
        if (box) box.checked = true;
      });
    });

    const toggle = $(".nav-toggle");
    const menu = $("#mobile-menu");
    if (toggle && menu) {
      toggle.addEventListener("click", function () {
        const open = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!open));
        toggle.setAttribute("aria-label", open ? "Open menu" : "Close menu");
        menu.hidden = open;
      });
      $$("a", menu).forEach(function (a) {
        a.addEventListener("click", function () {
          toggle.setAttribute("aria-expanded", "false");
          menu.hidden = true;
        });
      });
    }

    const year = $("#year");
    if (year) year.textContent = String(new Date().getFullYear());

    // Only show the setup notice on local previews, never on the public site.
    const isLocal = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(location.hostname) || location.protocol === "file:";
    if (!endpoint && isLocal) {
      const banner = $("#setup-banner");
      const dismissed = (function () { try { return sessionStorage.getItem("ht_banner_dismissed") === "1"; } catch (e) { return false; } })();
      if (banner && !dismissed) {
        banner.hidden = false;
        $(".setup-close", banner).addEventListener("click", function () {
          banner.hidden = true;
          try { sessionStorage.setItem("ht_banner_dismissed", "1"); } catch (e) {}
        });
      }
    }
  });
})();
