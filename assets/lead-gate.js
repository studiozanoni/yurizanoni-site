/* fluxo.yz: lead gate. Every free tool/download asks for an e-mail first.
 *
 * Two modes:
 *  1) ENDPOINT set (Google Apps Script web app, recommended): the e-mail is
 *     logged in the Sheet "fluxo.yz: leads" and the script returns the file
 *     link. File links do not live in the page source. Leave FALLBACK_FILES {}.
 *  2) ENDPOINT empty (today): the e-mail goes to the existing Google Form
 *     "fluxo.yz: guias gratuitos" and the link comes from FALLBACK_FILES.
 */
(function () {
  "use strict";
  var ENDPOINT = ""; // e.g. "https://script.google.com/macros/s/XXXX/exec"
  var FORM = "https://docs.google.com/forms/d/e/1FAIpQLScZCw4SaNJBnQZeBSn_jXH-y4fc8Y5uE5KhXxFJecq5L3yS2A/formResponse";
  var CONSENT = "Concordo em receber o guia por e-mail e que a fluxo.yz use meu e-mail para isso (LGPD)";
  var FALLBACK_FILES = {
    "guia-13o": "https://drive.google.com/uc?export=download&id=1ta5Y0rEcA_2fTBYO8usmteX2OuBapapo",
    "guia-black-friday": "https://drive.google.com/uc?export=download&id=1j6q8s7koUNPYP6vxp4F3Oi5a4Y-6E_BQ",
    "cny-2027-letter": "https://drive.google.com/uc?export=download&id=1m7ZbBPIL0hkAcV4xwubyNUq5Vx3DwimR",
    "cny-2027-a4": "https://drive.google.com/uc?export=download&id=1AlhxrKFKo4yoBOEZG7SHGsCAFri_gLv9",
    "amostra-casamento": "/assets/amostras/amostra-planner-casamento.pdf"
  };
  var KEY = "fyz_lead_v1";
  var RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var T = {
    pt: { email: "Seu melhor e-mail", ph: "voce@exemplo.com",
      ok: "Concordo em receber o material por e-mail e novidades da fluxo.yz (LGPD). Posso sair quando quiser.",
      bad: "Confira o e-mail digitado.", tick: "Marque a caixa para liberar.", wait: "Liberando...",
      fail: "N\u00e3o consegui agora. Tente de novo em instantes.", dl: "Baixar PDF" },
    en: { email: "Your email", ph: "you@example.com",
      ok: "I agree to get this free printable by email and occasional FluxoYZ updates. I can unsubscribe any time.",
      bad: "Please check your email address.", tick: "Please tick the box to unlock.", wait: "Unlocking...",
      fail: "That didn't go through. Please try again in a moment.", dl: "Download PDF" }
  };

  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function save(email) { try { localStorage.setItem(KEY, JSON.stringify({ email: email, t: Date.now() })); } catch (e) {} }
  function utm() {
    var q = new URLSearchParams(location.search), o = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "src"].forEach(function (k) { if (q.get(k)) o[k] = q.get(k).slice(0, 64); });
    return o;
  }

  function pick(assets) {
    var files = {}; assets.forEach(function (a) { if (FALLBACK_FILES[a]) files[a] = FALLBACK_FILES[a]; });
    return files;
  }

  // Sends the lead and resolves with { files: { assetKey: url } }.
  function send(email, assets, source) {
    if (ENDPOINT) {
      return fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ email: email, consent: true, assets: assets, source: source,
          page: location.pathname, lang: document.documentElement.lang, utm: utm(), referrer: document.referrer.slice(0, 200) })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !j.ok) throw new Error("lead");
        save(email); return { files: j.files || {} };
      });
    }
    var b = new URLSearchParams();
    b.append("entry.1968226666", email);
    b.append("entry.810422351", CONSENT);
    return fetch(FORM, { method: "POST", mode: "no-cors", body: b }).then(function () {
      save(email);
      return { files: pick(assets) };
    });
  }

  // Builds the e-mail form inside `host`. opts: { assets[], source, lang, button, onUnlock(files) }
  function mount(host, opts) {
    var t = T[opts.lang || "pt"], id = "g" + Math.random().toString(36).slice(2, 7);
    var prev = saved();
    if (prev && prev.email && opts.auto !== false) {
      // Known lead: no second form. In ENDPOINT mode we still ask the script for the file links.
      host.innerHTML = '<p class="fyz-gate-msg">' + (opts.lang === "en" ? "Unlocking..." : "Liberando...") + "</p>";
      // Fallback (Google Form) mode: do not post the same e-mail again, just hand over the files.
      var p = ENDPOINT ? send(prev.email, opts.assets || [], opts.source) : Promise.resolve({ files: pick(opts.assets || []) });
      p.then(function (r) { host.innerHTML = ""; opts.onUnlock(r.files); },
        function () { try { localStorage.removeItem(KEY); } catch (e) {} mount(host, opts); });
      return;
    }
    host.innerHTML =
      '<form class="fyz-gate-form" novalidate>' +
      '<label for="' + id + 'e">' + t.email + "</label>" +
      '<div class="fyz-gate-row"><input id="' + id + 'e" type="email" inputmode="email" autocomplete="email" required placeholder="' + t.ph + '">' +
      '<button class="btn" type="submit">' + opts.button + "</button></div>" +
      '<label class="fyz-gate-ok"><input type="checkbox"><span>' + t.ok + "</span></label>" +
      '<p class="fyz-gate-msg" role="status" aria-live="polite"></p></form>';
    var f = host.querySelector("form"), msg = f.querySelector(".fyz-gate-msg"), btn = f.querySelector("button");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = f.querySelector('input[type="email"]').value.trim();
      if (!RE.test(email)) { msg.textContent = t.bad; return; }
      if (!f.querySelector('input[type="checkbox"]').checked) { msg.textContent = t.tick; return; }
      btn.disabled = true; msg.textContent = t.wait;
      send(email, opts.assets || [], opts.source).then(function (r) { host.innerHTML = ""; opts.onUnlock(r.files); },
        function () { btn.disabled = false; msg.textContent = t.fail; });
    });
  }

  function dlButtons(files, labels, lang) {
    return Object.keys(files).map(function (k) {
      return '<a class="btn" href="' + files[k].replace(/"/g, "&quot;") + '" target="_blank" rel="noopener" download>' + ((labels && labels[k]) || T[lang || "pt"].dl) + "</a>";
    }).join(" ");
  }

  // Calculator lock: results stay blurred until the e-mail is in.
  // opts: { card, result, also[], assets[], source, title, text, button, labels{} }
  function lockResults(opts) {
    var card = document.querySelector(opts.card), result = document.querySelector(opts.result);
    if (!card || !result) return;
    var also = (opts.also || []).map(function (s) { return document.querySelector(s); }).filter(Boolean);
    var panel = document.createElement("div");
    panel.className = "fyz-gate";
    panel.hidden = true;
    panel.innerHTML = '<p class="fyz-gate-badge">\uD83D\uDD12 Gr\u00e1tis com seu e-mail</p><h3>' + opts.title + "</h3><p>" + opts.text + '</p><div class="fyz-gate-host"></div>';
    result.parentNode.insertBefore(panel, result.nextSibling);
    var unlocked = false;
    function lock(on) {
      [card].concat(also).forEach(function (el) { el.classList.toggle("fyz-locked", on); });
    }
    function unlock(files) {
      unlocked = true; lock(false);
      panel.innerHTML = '<p class="fyz-gate-badge">\u2705 Liberado</p><p>Seu resultado est\u00e1 acima. Seu guia gr\u00e1tis:</p>' + dlButtons(files, opts.labels);
      panel.hidden = false;
    }
    function sync() {
      if (unlocked) return;
      var shown = !result.hidden;
      lock(true);
      panel.hidden = !shown;
      if (shown && !panel.dataset.mounted) {
        panel.dataset.mounted = "1";
        mount(panel.querySelector(".fyz-gate-host"), { assets: opts.assets, source: opts.source, button: opts.button, onUnlock: unlock });
      }
    }
    new MutationObserver(sync).observe(result, { attributes: true, attributeFilter: ["hidden"] });
    sync();
  }

  // Download lock: a button that opens the e-mail form, then the download.
  // opts: { host, assets[], source, lang, button, labels{} }
  function lockDownload(opts) {
    var host = typeof opts.host === "string" ? document.querySelector(opts.host) : opts.host;
    if (!host) return;
    mount(host, { assets: opts.assets, source: opts.source, lang: opts.lang, button: opts.button, auto: false,
      onUnlock: function (files) {
        host.innerHTML = '<p class="fyz-gate-badge">' + (opts.lang === "en" ? "\uD83C\uDF89 It's yours!" : "\u2705 Pronto!") + "</p>" + dlButtons(files, opts.labels, opts.lang);
        if (opts.onUnlock) opts.onUnlock(files);
      } });
  }

  window.FYZGate = { lockResults: lockResults, lockDownload: lockDownload, saved: saved };
})();
