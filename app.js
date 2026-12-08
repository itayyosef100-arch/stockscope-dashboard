const $ = (id) => document.getElementById(id);
let allRows = [];
let deferredInstall = null;

function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell); cell = "";
      if (row.some(v => v.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows.shift().map(h => h.replace(/^\uFEFF/, "").trim());
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, (values[i] ?? "").trim()])));
}

function yes(value) { return String(value).toLowerCase() === "true"; }
function number(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
function formatNumber(value, digits = 2) {
  const n = number(value);
  return n === null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: digits });
}
function formatPercent(value) {
  const n = number(value);
  return n === null ? "—" : (n * 100).toFixed(1) + "%";
}
function pill(value, label) {
  if (value === true) return '<span class="status-pill pass">' + label + '</span>';
  if (value === false) return '<span class="status-pill fail">לא עבר</span>';
  return '<span class="status-pill unknown">אין מספיק נתונים</span>';
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function renderCard(r) {
  const strong = yes(r.STRONG), quality = yes(r.QUALITY), valuation = yes(r.VALUATION);
  const missing = r.missing_data ? safe(r.missing_data.split(";").map(s => s.trim()).filter(Boolean).join(" · ")) : "";
  const failed = r.failed ? safe(r.failed.split(";").map(s => s.trim()).filter(Boolean).join(" · ")) : "";
  return `<article class="company-card">
    <div class="card-top">
      <div class="company-id">
        <div class="ticker">${safe(r.ticker || "—")}</div>
        <div class="company-name">${safe(r.name || "שם החברה לא זמין")}</div>
        <div class="sector">${safe(r.sector || "תחום לא זמין")}</div>
      </div>
      ${pill(strong, strong ? "עבר את שני הסינונים" : "תוצאת הסינון")}
    </div>
    <div class="scores">
      <div class="score"><span>סינון איכות</span><strong>${safe(r.quality_score || "—")} ${pill(quality, quality ? "עבר" : "לא עבר")}</strong></div>
      <div class="score"><span>סינון תמחור</span><strong>${safe(r.valuation_score || "—")} ${pill(valuation, valuation ? "עבר" : "לא עבר")}</strong></div>
    </div>
    <div class="metric-grid">
      <div class="metric"><span>מחיר מדווח</span><strong>${formatNumber(r.price)}</strong></div>
      <div class="metric"><span>מכפיל רווח P/E</span><strong>${formatNumber(r.pe, 1)}</strong></div>
      <div class="metric"><span>תשואת FCF</span><strong>${formatPercent(r.fcf_yield)}</strong></div>
      <div class="metric"><span>ROIC ממוצע</span><strong>${formatPercent(r.roic_avg)}</strong></div>
    </div>
    ${failed || missing || r.flags ? `<div class="card-notes">${failed ? '<div><strong>קריטריונים שלא עברו:</strong> ' + failed + '</div>' : ''}${missing ? '<div><strong>נתונים חסרים:</strong> ' + missing + '</div>' : ''}${r.flags ? '<div><strong>הערות:</strong> ' + safe(r.flags) + '</div>' : ''}</div>` : ''}
  </article>`;
}

function applyFilters() {
  const q = $("searchInput").value.trim().toLowerCase();
  const f = $("filterSelect").value;
  const filtered = allRows.filter(r => {
    const matchesText = !q || String(r.ticker || "").toLowerCase().includes(q) || String(r.name || "").toLowerCase().includes(q);
    const matchesFilter = f === "all" || (f === "strong" && yes(r.STRONG)) ||
      (f === "quality" && yes(r.QUALITY)) || (f === "valuation" && yes(r.VALUATION));
    return matchesText && matchesFilter;
  });
  $("visibleCount").textContent = `${filtered.length} מתוך ${allRows.length} חברות`;
  $("companyGrid").innerHTML = filtered.length ? filtered.map(renderCard).join("") :
    '<div class="empty">לא נמצאו חברות שמתאימות לחיפוש או לסינון שבחרת.</div>';
}

async function loadReport() {
  $("notice").className = "notice";
  $("notice").textContent = "טוען את קובץ התוצאות…";
  $("dataStatus").textContent = "מעדכן נתונים";
  $("refreshButton").disabled = true;
  try {
    const response = await fetch("./results.csv?updated=" + Date.now(), { cache: "no-store" });
    if (!response.ok) throw new Error("קובץ התוצאות עדיין לא פורסם באתר.");
    const csv = await response.text();
    allRows = parseCSV(csv);
    if (!allRows.length) throw new Error("קובץ התוצאות ריק כרגע.");
    allRows.sort((a,b) => Number(yes(b.STRONG)) - Number(yes(a.STRONG)) || Number(yes(b.QUALITY)) - Number(yes(a.QUALITY)));
    $("totalCount").textContent = allRows.length;
    $("qualityCount").textContent = allRows.filter(r => yes(r.QUALITY)).length;
    $("valueCount").textContent = allRows.filter(r => yes(r.VALUATION)).length;
    $("strongCount").textContent = allRows.filter(r => yes(r.STRONG)).length;
    const modified = response.headers.get("last-modified");
    $("lastUpdated").textContent = modified ? new Date(modified).toLocaleString("he-IL") : "העדכון האחרון זמין";
    $("dataStatus").textContent = "הנתונים נטענו";
    $("notice").textContent = "";
    $("notice").className = "notice";
    applyFilters();
  } catch (err) {
    $("dataStatus").textContent = "אין נתונים זמינים";
    $("notice").textContent = err.message + " אפשר לרענן אחרי שהסריקה הבאה תישמר.";
    $("notice").className = "notice error";
    $("companyGrid").innerHTML = "";
    $("visibleCount").textContent = "";
  } finally { $("refreshButton").disabled = false; }
}

$("searchInput").addEventListener("input", applyFilters);
$("filterSelect").addEventListener("change", applyFilters);
$("refreshButton").addEventListener("click", loadReport);

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstall = event;
  $("installButton").hidden = false;
});
$("installButton").addEventListener("click", async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  $("installButton").hidden = true;
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
loadReport();
