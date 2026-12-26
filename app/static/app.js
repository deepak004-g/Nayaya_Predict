const $ = (s) => document.querySelector(s);
const form = $("#form");
const el = (name) => form.elements[name];
const pages = [...document.querySelectorAll(".page")];
const tabs = [...document.querySelectorAll(".steps button")];
let opts, step = 0, base = null, baseInput = null;

// name, label, slider maximum (the number box accepts larger values)
const SLIDERS = [
  ["case_age_days", "Days since filing", 2500],
  ["days_in_current_stage", "Days in the current stage", 1500],
  ["days_since_last_hearing", "Days since the last hearing", 365],
  ["hearings_to_date", "Hearings held so far", 60],
  ["adjournments_to_date", "Adjournments so far", 50],
  ["pending_applications", "Pending applications", 8],
  ["number_of_parties", "Parties", 12],
  ["number_of_lawyers", "Lawyers", 8],
  ["number_of_witnesses", "Witnesses", 27],
];

// General preparation points. These are not produced by the model.
const REASON_TIPS = {
  "Witness not present": "Ask your advocate how to secure witness attendance, including a request for a witness summons.",
  "Documents awaited": "List the documents still outstanding and who must produce each one.",
  "Notice or summons not served": "Check the service status and confirm the other side's address is correct.",
  "Time sought by party": "Ask whether repeated requests for time can be opposed.",
  "Not reached in cause list": "Ask your advocate whether the matter can be mentioned for an earlier or fixed slot.",
};

const span = (d) => d < 60 ? `${d} days` : d < 730 ? `${Math.round(d / 30.4)} months` : `${(d / 365).toFixed(1)} years`;
const nice = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
const pct = (p) => `${Math.round(p * 100)}%`;

function choices(box, name, values, selected, onPick) {
  el(name).value = selected;
  box.replaceChildren(...values.map((v) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: v });
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", v === selected);
    b.onclick = () => {
      el(name).value = v;
      box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", x === b));
      if (onPick) onPick(v);
    };
    return b;
  }));
}

function syncSliders() {
  for (const [name] of SLIDERS) $(`#r_${name}`).value = el(name).value;
}

function pickType(type, stage) {
  choices($("#types"), "case_type", Object.keys(opts.case_types), type, (t) => pickType(t));
  const info = opts.case_types[type];
  const stages = Object.keys(info.stages).sort((a, b) => info.stages[a] - info.stages[b]);
  choices($("#stages"), "current_stage", stages, stage || stages[0]);
  for (const [name] of SLIDERS) el(name).value = info.typical[name];
  syncSliders();
}

function pickState(state, district) {
  el("state").value = state;
  el("district").replaceChildren(...opts.districts[state].map((d) => new Option(d, d)));
  if (district) el("district").value = district;
  pickDistrict();
}

function pickDistrict() {
  const s = opts.court_stats[el("district").value];
  el("court_pending_load").value = Math.round(s.court_pending_load);
  el("monthly_court_disposal_rate").value = s.monthly_court_disposal_rate;
}

function show(n) {
  step = n;
  pages.forEach((p, i) => (p.hidden = i !== n));
  tabs.forEach((t, i) => t.classList.toggle("on", i === n));
  $("#back").disabled = n === 0;
  $("#next").textContent = n === 2 ? "Assess my case" : "Continue";
  $("#error").textContent = "";
}

async function ask(body) {
  const res = await fetch("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Assessment failed");
  return data;
}

async function assess() {
  $("#next").disabled = true;
  $("#error").textContent = "";
  try {
    baseInput = Object.fromEntries(new FormData(form));
    base = await ask(baseInput);
    render();
    if (innerWidth < 900) $("#report").scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    $("#error").textContent = err.message;
  } finally {
    $("#next").disabled = false;
  }
}

function checklist() {
  const i = baseInput, items = [];
  if (REASON_TIPS[i.last_adjournment_reason]) items.push(REASON_TIPS[i.last_adjournment_reason]);
  if (+i.hearings_to_date && i.adjournments_to_date / i.hearings_to_date >= 0.4)
    items.push(`${i.adjournments_to_date} of ${i.hearings_to_date} hearings were adjourned. Review why with your advocate.`);
  if (+i.pending_applications) items.push(`Ask what is needed to decide the ${i.pending_applications} pending application(s).`);
  if (+i.days_since_last_hearing > 90) items.push("No hearing for over 90 days. Verify the next date of hearing.");
  if (["Civil Suit", "Property Dispute", "Family Matter", "Cheque Bounce", "Motor Accident"].includes(i.case_type))
    items.push("Ask whether settlement, mediation or Lok Adalat is suitable for this matter.");
  items.push("Keep certified copies of orders and a dated record of every hearing.");
  return items;
}

function chart(curve, max) {
  const W = 520, H = 210, L = 38, B = 24;
  const x = (d) => L + (d / max) * (W - L - 8), y = (p) => 8 + (1 - p) * (H - B - 8);
  const pts = curve.map((c) => `${x(c.days)},${y(c.disposed)}`).join(" ");
  const grid = [0, 0.25, 0.5, 0.75, 1].map((p) =>
    `<line x1="${L}" x2="${W - 8}" y1="${y(p)}" y2="${y(p)}" stroke="#e2dccd"/><text x="4" y="${y(p) + 4}">${p * 100}%</text>`).join("");
  const years = [1, 2, 3, 4, 5, 6].map((n) => `<text x="${x(n * 365) - 16}" y="${H - 6}">${n} yr</text>`).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chance of disposal over time">${grid}${years}
    <polygon points="${x(0)},${y(0)} ${pts} ${x(max)},${y(0)}" fill="#b08d4526"/>
    <polyline points="${pts}" fill="none" stroke="#14233b" stroke-width="2.5"/>
    <line id="cursor" y1="8" y2="${H - B}" stroke="#b08d45" stroke-dasharray="4" visibility="hidden"/></svg>`;
}

function hover(svg, curve, max) {
  const tip = $("#tip"), cursor = svg.querySelector("#cursor");
  svg.onpointermove = (e) => {
    const box = svg.getBoundingClientRect();
    const vx = ((e.clientX - box.left) / box.width) * 520;
    const days = Math.max(0, Math.min(max, ((vx - 38) / (520 - 46)) * max));
    const k = Math.max(1, curve.findIndex((c) => c.days >= days));
    const a = curve[k - 1], b = curve[k];
    const p = a.disposed + ((b.disposed - a.disposed) * (days - a.days)) / (b.days - a.days);
    const cx = 38 + (days / max) * (520 - 46);
    cursor.setAttribute("x1", cx);
    cursor.setAttribute("x2", cx);
    cursor.setAttribute("visibility", "visible");
    tip.hidden = false;
    tip.textContent = `Within ${span(Math.round(days))}: ${pct(p)}`;
    tip.style.left = `${Math.min(e.clientX + 12, innerWidth - 180)}px`;
    tip.style.top = `${e.clientY - 34}px`;
  };
  svg.onpointerleave = () => { tip.hidden = true; cursor.setAttribute("visibility", "hidden"); };
}

function render() {
  const r = base, i = baseInput;
  const beyond = `beyond ${span(r.max_horizon_days)}`;
  const when = (p) => (p.date ? nice(p.date) : beyond);
  const d = r.likely.days;
  const outlook = d !== null && d <= 365 ? "Near term: within a year" : d !== null && d <= 1095 ? "Medium term: 1 to 3 years" : "Long pendency: over 3 years";
  const stages = opts.case_types[i.case_type].stages;
  const now = stages[i.current_stage];
  const journey = Object.keys(stages).sort((a, b) => stages[a] - stages[b]).map((s) =>
    `<li class="${stages[s] < now ? "done" : stages[s] === now ? "now" : ""}">${s}</li>`).join("");
  const horizons = Object.keys(r.probability);

  $("#report").innerHTML = `
    <div class="panel verdict">
      <p class="muted">${i.case_type} · ${i.district}, ${i.state} · assessed ${nice(r.as_of)}</p>
      <span class="tag">${outlook}</span>
      <p class="muted">Estimated judgment or disposal by</p>
      <p class="date">${when(r.likely)}</p>
      <p>${d === null ? "" : `About <b>${span(d)}</b> from the assessment date. `}8 in 10 similar cases fall between <b>${when(r.early)}</b> and <b>${when(r.late)}</b>.</p>
      <button type="button" class="noprint" onclick="window.print()">Print or save as PDF</button>
    </div>
    <div class="panel"><h2>Stages of the matter</h2><ol class="journey">${journey}</ol></div>
    <div class="panel"><h2>Chance of disposal</h2>
      <div class="dial"><div class="ring" id="ring"><b id="ringv"></b></div>
        <div><p class="muted">Choose a time frame</p><div class="chips" id="horizons">${horizons.map((h) => `<button type="button">${h}</button>`).join("")}</div></div></div>
      <h3>Over time <span class="muted">(point at the chart)</span></h3>${chart(r.curve, r.max_horizon_days)}
    </div>
    <div class="panel whatif"><h2>What if?</h2>
      <p class="muted">Change a factor to see how the estimate for similar cases differs. These are patterns in the data, not proof that the change would cause it.</p>
      <label class="slider"><span>Adjournments so far</span><input type="range" id="w_adj" min="0" max="${i.hearings_to_date}" value="${i.adjournments_to_date}"><b id="w_adjv">${i.adjournments_to_date}</b></label>
      <label class="slider"><span>Pending applications</span><input type="range" id="w_app" min="0" max="${Math.max(8, i.pending_applications)}" value="${i.pending_applications}"><b id="w_appv">${i.pending_applications}</b></label>
      <p id="w_out" class="muted">Move a slider to compare.</p>
    </div>
    <div class="panel checks"><h2>Points to discuss with your advocate</h2>
      <p class="muted">General preparation suggestions based on your answers, not legal advice.</p>
      ${checklist().map((t) => `<label><input type="checkbox"><span>${t}</span></label>`).join("")}
    </div>`;

  const buttons = [...document.querySelectorAll("#horizons button")];
  const pick = (n) => {
    buttons.forEach((b, k) => b.setAttribute("aria-checked", k === n));
    const p = r.probability[horizons[n]];
    $("#ring").style.setProperty("--p", p * 100);
    $("#ringv").textContent = pct(p);
  };
  buttons.forEach((b, n) => { b.setAttribute("role", "radio"); b.onclick = () => pick(n); });
  pick(1);
  hover($("#report .chart"), r.curve, r.max_horizon_days);

  let latest = 0;
  const whatIf = async () => {
    const ticket = ++latest, out = $("#w_out");
    $("#w_adjv").textContent = $("#w_adj").value;
    $("#w_appv").textContent = $("#w_app").value;
    try {
      const alt = await ask({ ...baseInput, adjournments_to_date: $("#w_adj").value, pending_applications: $("#w_app").value });
      if (ticket !== latest || !out.isConnected) return;
      const diff = alt.probability["1 year"] - base.probability["1 year"];
      const points = Math.round(diff * 100);
      const cls = points > 0 ? "good" : points < 0 ? "bad" : "";
      out.innerHTML = `Estimated date: <b>${when(alt.likely)}</b><br>Chance within 1 year: <b>${pct(alt.probability["1 year"])}</b>
        <span class="delta ${cls}">(${points > 0 ? "+" : ""}${points} points)</span>`;
    } catch (err) {
      out.textContent = err.message;
    }
  };
  $("#w_adj").onchange = whatIf;
  $("#w_app").onchange = whatIf;
}

tabs.forEach((t, i) => (t.onclick = () => show(i)));
$("#back").onclick = () => show(step - 1);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (step < 2) show(step + 1);
  else assess();
});

(async function init() {
  $("#sliders").innerHTML = SLIDERS.map(([n, label, max]) =>
    `<div class="slider"><span>${label}</span><input type="range" id="r_${n}" min="0" max="${max}" aria-label="${label}"><input type="number" name="${n}" min="0" aria-label="${label}"></div>`).join("");
  for (const [n] of SLIDERS) {
    $(`#r_${n}`).oninput = (e) => (el(n).value = e.target.value);
    el(n).oninput = () => ($(`#r_${n}`).value = el(n).value);
  }
  show(0);
  try {
    opts = await (await fetch("/api/options")).json();
  } catch {
    $("#error").textContent = "Could not reach the server. Is it running?";
    return;
  }
  el("state").replaceChildren(...Object.keys(opts.districts).map((s) => new Option(s, s)));
  el("last_adjournment_reason").replaceChildren(...opts.reasons.map((s) => new Option(s, s)));
  el("last_adjournment_reason").value = "None";
  el("as_of").value = new Date().toLocaleDateString("en-CA");
  el("state").onchange = () => pickState(el("state").value);
  el("district").onchange = pickDistrict;
  choices($("#complexity"), "case_complexity", opts.complexity, "Medium");
  pickType("Civil Suit" in opts.case_types ? "Civil Suit" : Object.keys(opts.case_types)[0]);
  pickState(Object.keys(opts.districts)[0]);

  $("#sample").onclick = () => {
    pickType("Civil Suit", "Evidence");
    pickState("Tamil Nadu", "Tiruchirappalli");
    const values = { case_age_days: 558, days_in_current_stage: 127, days_since_last_hearing: 13, hearings_to_date: 10,
      adjournments_to_date: 4, pending_applications: 1, number_of_parties: 3, number_of_lawyers: 3, number_of_witnesses: 7 };
    for (const [n, v] of Object.entries(values)) el(n).value = v;
    syncSliders();
    el("last_adjournment_reason").value = "Witness not present";
    show(2);
    assess();
  };
})();
