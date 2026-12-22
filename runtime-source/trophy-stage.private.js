// Trophy Chart, regional reward track and Bonus Watches controls.
import { chapters as e } from "./navigation.js";

import { KEY as t } from "./storage.js";

import { modes as a, trophyProjection as r, unlockMode, unlockTitle, bonusPrefix, qualifyingText, tierName } from "./trophy-projection.private.js";

import { bellChoice as o, chooseBell as s } from "./trophy-reward.private.js";

const n = {
  classic: [ "Classic", "M10 2 12.2 6.6l5 .7-3.6 3.6.85 5.1L10 13.6 5.55 16l.85-5.1L2.8 7.3l5-.7Z", "" ],
  surge: [ "Surge", "M10 1 12.1 6.5 18 8.5 13 11l-3 7-3-7-5-2.5 5.9-2Z", '<path d="M5 4.5h1m8 0h1m-1 11h1m-10 0h1" fill="none"/>' ],
  tempest: [ "Tempest", "M10 1 12.25 6 17 4l-.8 5.1 2.5 3.1-4.8.4L10 18l-3.9-5.4-4.8-.4L3.8 9.1 3 4l4.75 2Z", '<path class="trophy-cut" d="M10 6.6 11.6 9.1 10 11.5 8.4 9.1Z"/>' ]
}, l = (e, t = !0) => '<svg viewBox="0 0 20 20" class="trophy-glyph ' + e + (t ? " filled" : " outline") + '" aria-hidden="true" focusable="false"><path d="' + n[e][1] + '"/>' + n[e][2] + "</svg>", i = e => String(e).replace(/[&<>"']/g, (e => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[e]))), d = document.createElement("dialog");

d.id = "trophy-stage", d.setAttribute("aria-labelledby", "trophy-title"), document.body.append(d);

let c = "shore", p = null, h = null, u = null, y = "";

const body = () => d.querySelector(".trophy-shell");
const completionSigil = mode => '<svg viewBox="0 0 20 20" class="trophy-glyph '+mode+'" aria-hidden="true" focusable="false"><path d="M10 1.8 17 5v7c-1 3.2-4 5.4-7 6.3-3-.9-6-3.1-7-6.3V5Z" fill="none"/><path d="m6.2 10.5 2.4 2.6 5.1-5.4" fill="none" stroke-width="1.8"/></svg>';

function m() {
  const t = h.chart.find((e => e.key === c)) || h.chart[0], r = 3 * t.rows.length, s = h.crown ? o(u) : "original", m = (e, a, r) => '<button type="button" class="minor" data-reward-run="reward:' + e + ":" + t.key + '">' + a + "<small>" + r + (t.completed[e] ? " · Badge earned" : "") + "</small></button>", g = (t.access.surge ? m("surge", "Surge Trial", "Standard budget") : "") + (t.access.tempest ? m("tempest", "Tempest No Bell", "Bell disabled") : "") + (h.unlocks.lean ? m("lean", "Lean Budget Watch", "Surge Wave 4 · 25% fewer opening shells") : ""), b = (t.access.surge ? "" : "<p>Surge Trial: clear all six islands here on Surge or Tempest.</p>") + (t.access.tempest ? "" : "<p>Tempest No Bell: clear all six islands here on Tempest.</p>") + (h.unlocks.lean ? "" : "<p>Lean Budget Watch: clear all 24 islands on Tempest.</p>"), w = a.map((e => {
    const earned = t.badges[e], via = t.access[e], completed = via && t.completed[e], count = t.cleared[e];
    return '<div data-region-badge="' + e + '" data-badge="' + (completed ? "completed" : earned ? "earned" : "locked") + '" data-watch-access="' + (via || "") + '"><b>' + (completed ? completionSigil(e) : l(e, earned)) + " " + n[e][0] + "</b><strong>" + {
      classic: "Regional badge",
      surge: "Surge Trial",
      tempest: "Tempest No Bell"
    }[e] + "</strong><small>" + (h.available ? completed ? "Badge earned" : via ? earned ? "Unlocked" : "Unlocked via " + tierName(via) : earned ? "Earned" : count + "/6 cleared · Locked" : "Status unavailable") + "</small></div>";
  })).join("");
  const unlocks = h.available ? '<section class="trophy-unlocks" aria-label="Campaign unlocks"><h3>Campaign unlocks</h3><p>Clear all 24 islands on one qualifying difficulty. Any star rating counts. Stars stay with the difficulty you played.</p>' +
    Object.entries(unlockMode).map(([key, mode]) => {
      const {by,closest,count}=h.requirements[key];
      return '<div data-unlock="' + key + '"><b>' + unlockTitle[key] + '<span>' + qualifyingText(mode) + '</span></b><small>' + (by ? 'Unlocked via '+tierName(by) : 'Locked · '+count+'/24 '+tierName(closest)) + '</small></div>';
    }).join('') + '</section>' : '';
  const mastery=h.mastery;
  const skin=(id,name)=>'<button type="button" data-bell="'+id+'" aria-pressed="'+(id===s)+'">'+name+'</button>';
  const keeper=h.available?'<section class="trophy-reward trophy-mastery" data-mastery="'+(mastery.earned?'earned':'locked')+'" aria-label="Keeper of the Four Seas reward">'+
    '<div class="trophy-seal"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="#f8d591"/><path fill="#99eee1" d="M7 15h10c-2-1-1-3-2-6a3 3 0 0 0-6 0c-1 3 0 5-2 6m4 1h2q-1 3-2 0"/><path d="M12 1v3M23 12h-3M12 23v-3M1 12h3" stroke="#efe2bc"/></svg></div>'+
    '<div><p class="trophy-kicker">All four campaigns</p><h3>Keeper of the Four Seas</h3><p>Three ranked stars on every island at every difficulty.</p>'+
    '<meter min="0" max="'+mastery.goal+'" value="'+mastery.stars+'" aria-label="Ranked stars, '+mastery.stars+' of '+mastery.goal+'"></meter><p><strong>'+mastery.stars+' / '+mastery.goal+'</strong> ranked stars earned · '+(mastery.earned?'Unlocked':'Locked')+'</p>'+
    (mastery.earned?'<div class="trophy-skins mastery-skins" role="group" aria-label="Bell appearance">'+skin('original','Original')+skin('abyss-crown','Crown Bell')+skin('keeper-bell','Keeper Bell')+'</div><p role="status">'+i(y||'Keeper Bell adds a sea-glass finish and its own chime. Cosmetic only.')+'</p><button type="button" class="primary" data-master-open>Set up a Master’s Watch</button>':'<p>Unlocks the Keeper Bell and Master’s Watch, a custom unranked replay.</p>')+'</div></section>':'';
  d.innerHTML = '<div class="trophy-top"><button type="button" data-trophy-action="close"><span aria-hidden="true">‹</span> ' + ("chart" === p?.dataset.trophyOpen ? "Back to Sea chart" : "Back to Home") + '</button><span>Kelpchime</span></div><div class="trophy-shell"><header class="trophy-hdr"><p>The Four Seas</p><h2 id="trophy-title">Trophy Chart</h2><p>Every island. All three difficulties.</p></header><nav class="trophy-regions" aria-label="Trophy regions">' + e.map((e => '<button type="button" data-trophy-region="' + e.key + '" aria-pressed="' + (e.key === t.key) + '">' + i(e.name) + "</button>")).join("") + '</nav><section class="trophy-total" aria-label="' + i(t.name) + ' star totals">' + a.map((e => "<div><span>" + l(e) + " <b>" + n[e][0] + '</b></span><strong><span data-trophy-total="' + e + '">' + t.totals[e] + "</span><small>/" + r + "</small></strong></div>")).join("") + "</section>" + (h.available ? "" : '<p class="trophy-warning" role="status">Your saved trophies could not be read. No rewards are granted here.</p>') + '<section class="trophy-track" aria-label="' + i(t.name) + ' regional rewards"><div class="trophy-track-head"><h3>Regional rewards</h3>' + (h.available ? '<button type="button" data-trophy-jump>Bonus Watches <span aria-hidden="true">↓</span></button>' : "") + '</div><p>Clear all six islands here on a difficulty. Any star rating counts.</p><div class="trophy-badges">' + w + "</div></section>" + '<div class="trophy-tablewrap"><table class="trophy-table"><caption class="sr">Stars by difficulty on ' + i(t.name) + ' islands</caption><thead><tr><th scope="col">' + i(t.name) + " island</th>" + a.map((e => '<th scope="col">' + n[e][0] + "</th>")).join("") + "</tr></thead><tbody>" + t.rows.map((e => '<tr data-trophy-island="' + e.id + '"><th scope="row"><small aria-hidden="true">' + String(e.ordinal).padStart(2, "0") + "</small>" + i(e.name) + "</th>" + a.map((t => "<td>" + ((e, t) => '<span role="img" class="trophy-stars" data-amount="' + t.stars + '" data-mode="' + e + '" aria-label="' + t.stars + " of 3 " + n[e][0] + " stars. " + i(t.state) + '.">' + [ 0, 1, 2 ].map((a => l(e, a < t.stars))).join("") + "</span>")(t, e.modes[t]) + "</td>")).join("") + "</tr>")).join("") + "</tbody></table></div>" + unlocks + (h.available ? '<section class="trophy-watches" aria-labelledby="bonus-challenge-title"><h3 id="bonus-challenge-title" tabindex="-1">Bonus Watches</h3><p>At sea, a watch is a crew’s shift on duty. Here, it’s a bonus wave you replay under special rules without changing your campaign progress.</p><p>Win one to earn its completion badge.</p>' + b + g + "</section>" : "") + '<section class="trophy-reward" data-crown="' + (h.crown ? "earned" : "locked") + '" aria-label="Abyss Crown reward"><div class="trophy-seal">' + l("tempest", h.crown) + '</div><div><p class="trophy-kicker">Abyss campaign reward</p><h3>Abyss Crown</h3><p>' + (h.available ? h.crown ? "Earned · All six Abyss islands perfected on Tempest." : "Earn all 18 Tempest stars in Abyss." : "Saved trophy status is unavailable.") + '</p><meter min="0" max="' + h.goal + '" value="' + h.tempest + '" aria-label="Abyss Tempest stars, ' + h.tempest + " of " + h.goal + '"></meter><p><strong>' + h.tempest + " of " + h.goal + " earned</strong> · " + (h.crown ? "Crown Bell skin unlocked." : "Unlocks the Crown Bell skin.") + "</p>" + (h.crown && !mastery.earned ? '<div class="trophy-skins" role="group" aria-label="Bell appearance"><button type="button" data-bell="original" aria-pressed="' + ("original" === s) + '">Original</button><button type="button" data-bell="abyss-crown" aria-pressed="' + ("abyss-crown" === s) + '">Crown Bell</button></div><p role="status">' + i(y || "Cosmetic only. Bell aiming, charges, and effects do not change.") + "</p>" : y&&!mastery.earned ? '<p role="status" tabindex="-1">' + i(y) + "</p>" : "") + "</div></section>" + keeper + "</div>";
}

function g(e) {
  const t = body().scrollTop;
  m(), body().scrollTop = t, (d.querySelector(e) || d.querySelector('[role="status"]'))?.focus({
    preventScroll: !0
  });
}

function b() {
  d.open && d.close();
}

function w(t, a) {
  const o = document.createElement("button");
  return o.type = "button", o.dataset.trophyOpen = t, o.setAttribute("aria-haspopup", "dialog"),
  o.className = "home" === t ? "minor trophy-entry" : "chartScore trophy-entry", o.innerHTML = a,
  o.addEventListener("click", (() => function(t) {
    try {
      u = localStorage;
    } catch {
      u = null;
    }
    y = "", h = r(u), p = t;
    const a = document.getElementById("chart").dataset.sea;
    "chart" === t.dataset.trophyOpen && e.some((e => e.key === a)) && (c = a), m(),
    d.showModal(), body().scrollTop = 0, d.querySelector('[data-trophy-action="close"]').focus();
  }(o))), o;
}

window.addEventListener("storage", (e => {
  if (!d.open || e.storageArea !== u || e.key !== t && null !== e.key && !e.key.startsWith(bonusPrefix)) return;
  const a = h.crown, priorMastery=h.mastery.earned, o = document.activeElement, s = o?.dataset.bell, n = o?.dataset.trophyRegion;
  h = r(u), y = priorMastery&&!h.mastery.earned?"Progress changed. Keeper Bell and Master’s Watch locked.":a&&!h.crown?"Progress changed. Crown Bell locked.":"", g(s ? '[data-bell="' + s + '"]' : n ? '[data-trophy-region="' + n + '"]' : '[data-trophy-action="close"]');
})), d.addEventListener("close", (() => {
  const e = p?.dataset.trophyOpen, t = p?.isConnected ? p : document.querySelector('[data-trophy-open="' + e + '"]');
  t?.focus({
    preventScroll: !0
  }), p = null, h = null;
})), d.addEventListener("cancel", (e => {
  e.preventDefault(), b();
})), d.addEventListener("click", (e => {
  if (e.target.closest("[data-trophy-jump]")) {
    const target = d.querySelector("#bonus-challenge-title");
    target.focus({
      preventScroll: true
    });
    target.scrollIntoView({
      block: "start"
    });
    return;
  }
  if (e.target.closest('[data-trophy-action="close"]')) return void b();
  if(e.target.closest('[data-master-open]')){
    if(!document.dispatchEvent(new CustomEvent('trophy-master',{cancelable:true})))b();
    return
  }
  const t = e.target.closest("[data-reward-run]");
  if (t) return void (document.dispatchEvent(new CustomEvent("trophy-watch", {
    cancelable: !0,
    detail: t.dataset.rewardRun
  })) || b());
  const a = e.target.closest("[data-bell]");
  if (a) {
    const e = a.dataset.bell, t = s(u, e);
    return h=r(u),y=t?(e==='original'?'Original':e==='keeper-bell'?'Keeper Bell':'Crown Bell')+' selected.':
      e==='keeper-bell'&&!h.mastery.earned?'Progress changed. Keeper Bell needs all 216 ranked stars.':
      e==='abyss-crown'&&!h.crown?'Progress changed. Crown Bell needs 18 Abyss Tempest stars.':'Could not save that appearance.',
    void g('[data-bell="' + e + '"]');
  }
  const o = e.target.closest("[data-trophy-region]");
  if (!o) return;
  c = o.dataset.trophyRegion;
  const n = body().scrollTop;
  m(), body().scrollTop = n, d.querySelector('[data-trophy-region="' + c + '"]').focus({
    preventScroll: !0
  });
})), window.addEventListener("keydown", (e => {
  d.open && ("Escape" === e.key ? (e.stopImmediatePropagation(), e.preventDefault(),
  b()) : [ "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " ", "p", "P" ].includes(e.key) && e.stopPropagation());
}), !0);

const v = document.getElementById("extras"), f = document.getElementById("chartHead");

function S() {
  const e = v.querySelector(".trophy-nav");
  e && !e.querySelector(".trophy-entry") && e.append(w("home", l("classic") + " Trophies"));
  const t = f.querySelector("span.chartScore");
  if (t) {
    const e = i(t.textContent.trim());
    t.replaceWith(w("chart", "<span>Trophies</span> <small>" + e + "</small>"));
  }
}

const k = new MutationObserver(S);

for (const e of [ v, f ]) k.observe(e, {
  childList: !0
});

S();
