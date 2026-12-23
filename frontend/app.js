(() => {
  const cfg = window.TRAVEL_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const chat = $("chat"), form = $("form"), input = $("input"), sendBtn = $("send");
  const KEY = "yatra_session";
  let sessionId = localStorage.getItem(KEY) || newSession();
  let busy = false, lastText = "";

  function newSession() {
    const id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
    localStorage.setItem(KEY, id);
    return id;
  }

  // ---- tiny safe markdown renderer (escapes HTML first) ----
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function inline(s) {
    s = esc(s);
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|\W)\*([^*\n]+)\*(?=\W|$)/g, "$1<em>$2</em>");
    return s;
  }
  function md(text) {
    const lines = String(text).replace(/\r/g, "").split("\n");
    let out = "", i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) {
        const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        const head = row(l); i += 2; let body = "";
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { body += "<tr>" + row(lines[i]).map((c) => "<td>" + inline(c) + "</td>").join("") + "</tr>"; i++; }
        out += '<div class="tablewrap"><table><thead><tr>' + head.map((c) => "<th>" + inline(c) + "</th>").join("") + "</tr></thead><tbody>" + body + "</tbody></table></div>";
        continue;
      }
      const h = l.match(/^(#{1,4})\s+(.*)/);
      if (h) { out += "<h3>" + inline(h[2]) + "</h3>"; i++; continue; }
      if (/^\s*[-*•]\s+/.test(l)) {
        out += "<ul>"; while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) { out += "<li>" + inline(lines[i].replace(/^\s*[-*•]\s+/, "")) + "</li>"; i++; } out += "</ul>"; continue;
      }
      if (/^\s*\d+[.)]\s+/.test(l)) {
        out += "<ol>"; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { out += "<li>" + inline(lines[i].replace(/^\s*\d+[.)]\s+/, "")) + "</li>"; i++; } out += "</ol>"; continue;
      }
      let p = [];
      while (i < lines.length && lines[i].trim() && !/^(\s*[-*•]\s+|\s*\d+[.)]\s+|#{1,4}\s|\s*\|)/.test(lines[i])) { p.push(inline(lines[i])); i++; }
      out += "<p>" + p.join("<br>") + "</p>";
    }
    return out;
  }

  // ---- UI helpers ----
  function add(role, html, cls) {
    $("welcome")?.remove();
    const m = document.createElement("div");
    m.className = "msg " + role + (cls ? " " + cls : "");
    const b = document.createElement("div");
    b.className = "bubble"; b.innerHTML = html;
    m.appendChild(b); chat.appendChild(m); scroll();
    return m;
  }
  const scroll = () => { chat.scrollTop = chat.scrollHeight; };
  function setBusy(v) { busy = v; sendBtn.disabled = v; input.disabled = v; if (!v) input.focus(); }
  function typing() {
    return add("bot", '<div class="typing"><span class="rail"></span><span id="status">Checking options…</span></div>');
  }

  async function ask(text) {
    if (busy || !text.trim()) return;
    if (!cfg.CHAT_URL) { add("bot", "Chat URL is missing. Set CHAT_URL in config.js.", "err"); return; }
    lastText = text.trim();
    add("user", esc(lastText).replace(/\n/g, "<br>"));
    input.value = ""; resize(); setBusy(true);
    const t = typing();
    const steps = ["Checking options…", "Looking up trains and flights…", "Finding the nearest station…", "Almost there…"];
    let k = 0; const timer = setInterval(() => { const s = $("status"); if (s && k < steps.length - 1) s.textContent = steps[++k]; }, 9000);
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), (cfg.TIMEOUT_SECONDS || 120) * 1000);
    try {
      const res = await fetch(cfg.CHAT_URL, {
        method: "POST", signal: ctl.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sendMessage", sessionId, chatInput: lastText })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const reply = Array.isArray(data) ? data[0] : data;
      const out = reply.output ?? reply.text ?? reply.message ?? "";
      t.remove();
      add("bot", out ? md(out) : "I didn't get an answer. Please try again.");
    } catch (e) {
      t.remove();
      const why = e.name === "AbortError" ? "The request took too long." : "I couldn't reach the travel agent.";
      const m = add("bot", why + " Check your connection and that the n8n workflow is published, then retry.", "err");
      const r = document.createElement("button");
      r.className = "retry"; r.textContent = "Retry";
      r.onclick = () => { m.remove(); chat.lastElementChild?.classList.contains("user") && chat.lastElementChild.remove(); ask(lastText); };
      m.firstChild.appendChild(r);
    } finally { clearInterval(timer); clearTimeout(to); setBusy(false); }
  }

  function resize() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; }
  input.addEventListener("input", resize);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
  document.querySelectorAll(".ticket").forEach((b) => b.addEventListener("click", () => ask(b.dataset.q)));
  $("newTrip").addEventListener("click", () => { sessionId = newSession(); location.reload(); });
})();
