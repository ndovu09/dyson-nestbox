// SPDX-FileCopyrightText: 2026 James Dyson (Dyson-Fereday Education)
// SPDX-License-Identifier: EUPL-1.2
// Dyson-Fereday Typing - game logic (version see APP_VERSION in i18n.js)
// Needs i18n.js and passages.js loaded first.
"use strict";

// --- 1. Storage helpers (only df_* keys; never touches other apps on this domain) ---
const PROGRESS_KEYS = ["df_stars", "df_achievements", "df_best_times", "df_history", "df_key_stats", "df_placement", "df_student_name"];
function load(key, fallback) {
  try { const v = localStorage.getItem(key); if (v === null) return fallback; const p = JSON.parse(v); return p === null ? fallback : p; }
  catch (e) { return fallback; }
}
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
function loadStr(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; } }
function saveStr(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
function clearProgress() { PROGRESS_KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (e) {} }); }

// The pupil's name is no longer stored (shared classroom computers).
try { localStorage.removeItem("df_student_name"); } catch (e) {}

// One-time upgrade from version 5 (same browser, same address):
// stars, trophies, history, language and layout are kept as they are.
// Best times are cleared because the level texts changed, so old times would make the ghost racer unfair.
const DATA_VERSION = "6";
(function migrate() {
  if (loadStr("df_data_version", "") === DATA_VERSION) return;
  try { localStorage.removeItem("df_best_times"); } catch (e) {}
  saveStr("df_data_version", DATA_VERSION);
})();

// --- 2. Audio ---
let audioCtx = null;
function getAudio() {
  if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; } }
  return audioCtx;
}
let soundEnabled = loadStr("df_sound", "on") !== "off";
function playSound(type) {
  if (!soundEnabled) return;
  const ctx = getAudio(); if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume();
  const o = ctx.createOscillator(); const g = ctx.createGain(); o.connect(g); g.connect(ctx.destination);
  const now = ctx.currentTime;
  const cfg = { type: ["sine", 800, 0.1, 0.1], error: ["sawtooth", 150, 0.2, 0.3], streak: ["triangle", 1000, 0.1, 0.2], win: ["square", 400, 0.2, 0.6] }[type];
  if (!cfg) return;
  o.type = cfg[0]; o.frequency.setValueAtTime(cfg[1], now);
  if (type === "win") o.frequency.setValueAtTime(800, now + 0.1);
  g.gain.setValueAtTime(cfg[2], now); g.gain.exponentialRampToValueAtTime(0.001, now + cfg[3]);
  o.start(); o.stop(now + cfg[3]);
}

// --- 3. Game state ---
let ninjaMode = false;
let currentLevel = 0, startTime = null, errors = 0, keyStats = {}, currentStreak = 0, bestStreak = 0;
let activeAvatar = "auto", ghostInterval = null, bestTimeForLevel = 0, isBossActive = false, bossWPM = 20;
let mode = "level"; // "level" | "placement" | "weak"
let currentText = "";

// Emoji that face LEFT on Windows, Android and Apple are mirrored so they run towards the finish (right).
// Front-facing emoji (fairy, detective, queen, robot...) and Cemi the chicken (drawn facing right) are not mirrored.
const mustFlip = (c) => ["🏃", "🐔", "🐕", "🐇", "🐉", "🚜", "🚂", "🏎️"].includes(c);
function setRunner(el, ch) {
  el.dataset.char = ch;
  if (ch === "cemi") el.innerHTML = '<img src="cemani.svg" alt="" class="cemi" width="48" height="48">';
  else el.textContent = ch;
}

const bossLevels = {
  29: { key: "typist", char: "⌨️", wpm: 20 },
  59: { key: "queen", char: "👸", wpm: 25 },
  89: { key: "hook", char: "🏴‍☠️", wpm: 30 },
  109: { key: "robot", char: "🤖", wpm: 35 },
  154: { key: "morlock", char: "⌛", wpm: 40 },
  199: { key: "moriarty", char: "🕵️‍♂️", wpm: 45 },
  249: { key: "witch", char: "🧙‍♀️", wpm: 50 }
};
const FINAL_BOSS = 249;

const achievements = [
  { id: "first_step", icon: "🌱" }, { id: "speed_demon", icon: "⚡" }, { id: "sniper", icon: "🎯" }, { id: "on_fire", icon: "🔥" },
  { id: "boss_slayer", icon: "👑" }, { id: "star_collector", icon: "🌟" }, { id: "night_owl", icon: "🌙" }, { id: "shadow_ninja", icon: "🥷" }
];

// --- 4. Keyboard layouts ---
// Row 0 = number row; rows 1-3 = letter rows. "qwertz-lu" is the Luxembourg / Swiss-French layout.
const layouts = {
  qwerty:      [["1","2","3","4","5","6","7","8","9","0"], ["q","w","e","r","t","y","u","i","o","p"], ["a","s","d","f","g","h","j","k","l",";"], ["z","x","c","v","b","n","m",",",".","/"]],
  "qwertz-lu": [["1","2","3","4","5","6","7","8","9","0"], ["q","w","e","r","t","z","u","i","o","p"], ["a","s","d","f","g","h","j","k","l","é"], ["y","x","c","v","b","n","m",",",".","-"]],
  qwertz:      [["1","2","3","4","5","6","7","8","9","0"], ["q","w","e","r","t","z","u","i","o","p"], ["a","s","d","f","g","h","j","k","l","ö"], ["y","x","c","v","b","n","m",",",".","-"]],
  azerty:      [["1","2","3","4","5","6","7","8","9","0"], ["a","z","e","r","t","y","u","i","o","p"], ["q","s","d","f","g","h","j","k","l","m"], ["w","x","c","v","b","n",",",";",":","!"]],
  dvorak:      [["1","2","3","4","5","6","7","8","9","0"], ["'",",",".","p","y","f","g","c","r","l"], ["a","o","e","u","i","d","h","t","n","s"], [";","q","j","k","x","b","m","w","v","z"]],
  colemak:     [["1","2","3","4","5","6","7","8","9","0"], ["q","w","f","p","g","j","l","u","y",";"], ["a","r","s","t","d","h","n","e","i","o"], ["z","x","c","v","b","k","m",",",".","/"]]
};
// Characters that need Shift on each layout (besides capital letters).
const shiftedChars = {
  qwerty: "~!@#$%^&*()_+{}|:\"<>?", colemak: "~!@#$%^&*()_+{}|:\"<>?", dvorak: "~!@#$%^&*()_+{}|:\"<>?",
  qwertz: "!\"§$%&/()=?`*'_:;>", "qwertz-lu": "+\"*%&/()=?`!:;_>",
  azerty: "1234567890°+%µ£?./§"
};
const fingers = ["pinky-l", "ring-l", "middle-l", "index-l", "index-l", "index-r", "index-r", "middle-r", "ring-r", "pinky-r"];
let currentLayout = "qwerty";

function homeKey() { return (layouts[currentLayout] || layouts.qwerty)[2][9]; }

function changeLayout() { currentLayout = document.getElementById("layout-selector").value; saveStr("df_layout", currentLayout); renderKeyboard(); if (!document.getElementById("menu-screen").classList.contains("hidden")) renderLevelGrid(); }
function renderKeyboard() {
  const kb = document.getElementById("virtual-keyboard"); if (!kb) return;
  const rows = layouts[currentLayout] || layouts.qwerty;
  let html = "";
  rows.forEach((row, i) => {
    html += '<div class="row">';
    if (i === 3) html += `<div class="key key-shift" data-shift="left">${t("shift")}</div>`;
    row.forEach((ch, j) => {
      const home = (i === 2 && (j === 3 || j === 6)) ? " home-key" : "";
      const label = ch.toUpperCase().replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      html += `<div class="key ${fingers[j]}${home}" data-key="${ch.replace(/"/g, "&quot;")}">${label}</div>`;
    });
    if (i === 3) html += `<div class="key key-shift" data-shift="right">${t("shift")}</div>`;
    html += "</div>";
  });
  html += `<div class="row"><div class="key thumb space-bar" data-key=" ">${t("space")}</div></div>`;
  kb.innerHTML = html;
  kb.setAttribute("aria-hidden", "true");
}

function highlightNextKey(ch) {
  document.querySelectorAll(".key.active-key").forEach((k) => k.classList.remove("active-key"));
  if (!ch) return;
  const lower = ch.toLowerCase();
  const el = document.querySelector(`.key[data-key="${CSS.escape(lower)}"]`);
  if (el) el.classList.add("active-key");
  const needsShift = (ch !== lower) || (shiftedChars[currentLayout] || "").includes(ch);
  if (needsShift) {
    const leftHand = el ? /-l\b/.test(el.className) : false;
    const shiftKey = document.querySelector(`.key-shift[data-shift="${leftHand ? "right" : "left"}"]`);
    if (shiftKey) shiftKey.classList.add("active-key");
  }
}

// --- 5. Curriculum: 200 fixed levels, built from passages.js ---
const levels = [];
FOUNDATIONS.forEach((f, i) => levels.push({ theme: "found", part: i + 1, keys: f.keys, text: f.text }));
levels.push({ theme: "found", boss: 29, text: PASSAGES.bosses.typist });
PASSAGES.alice.forEach((p, i) => levels.push({ theme: "alice", part: i + 1, text: p }));
levels.push({ theme: "alice", boss: 59, text: PASSAGES.bosses.queen });
PASSAGES.pan.forEach((p, i) => levels.push({ theme: "pan", part: i + 1, text: p }));
levels.push({ theme: "pan", boss: 89, text: PASSAGES.bosses.hook });
ADVANCED.forEach((p, i) => levels.push({ theme: "adv", part: i + 1, text: p }));
levels.push({ theme: "adv", boss: 109, text: PASSAGES.bosses.robot });
PASSAGES.timeMachine.forEach((p, i) => levels.push({ theme: "tm", part: i + 1, text: p }));
levels.push({ theme: "tm", boss: 154, text: PASSAGES.bosses.morlock });
PASSAGES.sherlock.forEach((p, i) => levels.push({ theme: "sh", part: i + 1, text: p }));
levels.push({ theme: "sh", boss: 199, text: PASSAGES.bosses.moriarty });
// Levels 201-250 were added in version 6.1. New levels are only ever appended,
// so saved stars (stored by level number) stay attached to the same level.
PASSAGES.oz.forEach((p, i) => levels.push({ theme: "oz", part: i + 1, text: p }));
levels.push({ theme: "oz", boss: 249, text: PASSAGES.bosses.witch });

function levelText(idx) { return levels[idx].text.split("~").join(homeKey()); }
function levelTitle(idx) {
  const l = levels[idx];
  if (l.boss !== undefined) return `🏆 ${idx === FINAL_BOSS ? t("finalBoss") : t("boss")}: ${t("boss_" + idx)}`;
  if (l.theme === "found") return `${t("theme_found")} (${l.keys.split("~").join(homeKey().toUpperCase())})`;
  return `${t("theme_" + l.theme)} - ${t("part")} ${l.part}`;
}
function levelTitleEn(idx) { // stored in history so the dashboard stays readable in any language
  const l = levels[idx];
  if (l.boss !== undefined) return `Boss: ${i18n.en["boss_" + idx]}`;
  if (l.theme === "found") return `Foundations (${l.keys.split("~").join(homeKey().toUpperCase())})`;
  return `${i18n.en["theme_" + l.theme]} - Part ${l.part}`;
}
function requiredWPM(idx) {
  if (bossLevels[idx]) return bossLevels[idx].wpm;
  if (idx > 199) return 45; if (idx > 155) return 40; if (idx > 110) return 35; if (idx > 60) return 25; if (idx > 30) return 15; return 10;
}

function checkPassages() { // console helper: duplicates, repeats, characters outside the keyboard
  const seen = new Map(); const problems = [];
  levels.forEach((l, i) => {
    const key = l.text.trim().toLowerCase();
    if (seen.has(key)) problems.push(`Level ${i + 1} duplicates level ${seen.get(key) + 1}`); else seen.set(key, i);
    const half = l.text.slice(0, Math.floor(l.text.length / 2)).trim();
    if (half.length > 40 && l.text.split(half).length > 2) problems.push(`Level ${i + 1} repeats itself`);
    if (/[^\x20-\x7E~]/.test(l.text)) problems.push(`Level ${i + 1} has non-keyboard characters`);
    if (((l.text.match(/"/g) || []).length) % 2) problems.push(`Level ${i + 1} has unbalanced quotes`);
  });
  return problems.length ? problems : `All ${levels.length} levels unique and clean`;
}

// --- 6. Unlocking, placement, menu ---
function stars() { return load("df_stars", {}); }
function unlockedUpTo() {
  if (loadStr("df_unlock_all", "") === "1") return levels.length - 1;
  const s = stars(); let maxDone = -1;
  Object.keys(s).forEach((k) => { if (s[k] > 0 && +k > maxDone) maxDone = +k; });
  const placement = load("df_placement", null);
  const placed = placement && Number.isInteger(placement.level) ? placement.level : 0;
  return Math.min(levels.length - 1, Math.max(maxDone + 1, placed, 0));
}

function showMenu() {
  clearInterval(ghostInterval);
  mode = "level";
  ["game-screen", "result-modal", "placement-modal"].forEach((id) => document.getElementById(id).classList.add("hidden"));
  document.getElementById("menu-screen").classList.remove("hidden");
  document.body.classList.remove("in-game");
  document.getElementById("current-level-display").textContent = "";
  renderLevelGrid(); updateAvatarLocker();
}

function updateAvatarLocker() {
  const total = Object.values(stars()).reduce((a, b) => a + (+b || 0), 0);
  document.getElementById("star-count-display").textContent = `(${total} ⭐)`;
  const sel = document.getElementById("avatar-selector");
  const opts = [["auto", "av_auto", 0], ["🐕", "av_dog", 10], ["🏎️", "av_car", 30], ["🚀", "av_rocket", 50], ["🐉", "av_dragon", 100], ["🚂", "av_train", 150]];
  sel.innerHTML = "";
  opts.filter((o) => total >= o[2]).forEach((o) => { const op = document.createElement("option"); op.value = o[0]; op.textContent = t(o[1]); sel.appendChild(op); });
  sel.value = [...sel.options].some((o) => o.value === activeAvatar) ? activeAvatar : "auto";
}

function renderLevelGrid() {
  const grid = document.getElementById("level-grid");
  const s = stars(); const upTo = unlockedUpTo();
  grid.innerHTML = "";
  levels.forEach((lvl, index) => {
    const n = s[index] || 0; const isBoss = bossLevels[index] !== undefined; const locked = index > upTo;
    const card = document.createElement("button");
    card.type = "button";
    card.className = `level-card${n > 0 ? " completed-card" : ""}${isBoss ? " boss-card" : ""}${locked ? " locked-card" : ""}`;
    card.disabled = locked;
    const title = levelTitle(index);
    card.innerHTML = `<h3>${locked ? "🔒 " : isBoss ? "👑 " : ""}${t("level")} ${index + 1}</h3><p></p><div class="stars" aria-hidden="true">${n ? "⭐".repeat(n) + "☆".repeat(3 - n) : ""}</div>`;
    card.querySelector("p").textContent = title;
    card.setAttribute("aria-label", `${t("level")} ${index + 1}: ${stripEmoji(title)}${n ? ", " + n + " ⭐" : ""}${locked ? ". " + t("locked") : ""}`);
    if (locked) card.title = t("locked");
    else card.addEventListener("click", () => startLevel(index));
    grid.appendChild(card);
  });
}

function startLevel(index) {
  mode = "level";
  currentLevel = index;
  openGame();
  loadLevel(index);
}
function openGame() {
  ["menu-screen", "result-modal", "placement-modal"].forEach((id) => document.getElementById(id).classList.add("hidden"));
  document.getElementById("game-screen").classList.remove("hidden");
  document.body.classList.add("in-game"); // compact header while typing
  document.getElementById("game-message").textContent = "";
}

// Bring the race track, passage, typing box and keyboard into view together, scrolling
// as little as possible so the compact header (Home Menu, level name) stays visible when it fits.
function scrollGameIntoView() {
  requestAnimationFrame(() => {
    const y = window.scrollY, vh = window.innerHeight;
    const gsTop = document.getElementById("game-screen").getBoundingClientRect().top + y - 6;
    const kbBottom = document.getElementById("virtual-keyboard").getBoundingClientRect().bottom + y + 8;
    const statsBottom = document.getElementById("stats-bar").getBoundingClientRect().bottom + y + 8;
    const wantBottom = statsBottom - gsTop <= vh ? statsBottom : kbBottom;
    const top = Math.min(gsTop, Math.max(0, wantBottom - vh));
    window.scrollTo({ top, behavior: "auto" });
  });
}

// --- 7. Typing screen ---
const targetDisplay = document.getElementById("target-text");
const inputField = document.getElementById("typing-input");
const playerChar = document.getElementById("player-character");
const ghostChar = document.getElementById("ghost-character");
const rt = document.getElementById("race-track");

function setPassage(text) {
  currentText = text;
  targetDisplay.innerHTML = "";
  const frag = document.createDocumentFragment();
  for (const ch of text) { const sp = document.createElement("span"); sp.textContent = ch; sp.setAttribute("aria-hidden", "true"); frag.appendChild(sp); }
  targetDisplay.appendChild(frag);
  targetDisplay.setAttribute("aria-label", `${t("passageLabel")}: ${text}`);
  targetDisplay.scrollTop = 0;
  followCaret(0, true);
  scrollGameIntoView();
}

// --- Passage window ---
// Long passages show only a few lines at once (3, or 4 on tall screens). The window scrolls
// line by line so the line being typed stays second from the top: one line of context above,
// the next line(s) below. Nothing is cut from the passage; it just scrolls on as the pupil types.
const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function followCaret(pos, instant) {
  const spans = targetDisplay.children;
  if (!spans.length) return;
  const sp = spans[Math.min(pos, spans.length - 1)];
  const lh = parseFloat(getComputedStyle(targetDisplay).lineHeight) || 30;
  const line = Math.round(sp.offsetTop / lh);
  const maxTop = Math.max(0, targetDisplay.scrollHeight - targetDisplay.clientHeight);
  const top = Math.min(maxTop, Math.max(0, (line - 1) * lh));
  if (Math.abs(targetDisplay.scrollTop - top) > 1) targetDisplay.scrollTo({ top, behavior: instant || reduceMotion ? "auto" : "smooth" });
  targetDisplay.classList.toggle("more-above", top > 1);
  targetDisplay.classList.toggle("more-below", top < maxTop - 1);
}
window.addEventListener("resize", () => { if (currentText) followCaret(inputField.value.length, true); });

function resetRun() {
  clearInterval(ghostInterval);
  inputField.value = ""; errors = 0; startTime = null; keyStats = {}; currentStreak = 0; bestStreak = 0;
  resetGuard();
  document.getElementById("streak-count").textContent = 0;
  document.getElementById("live-wpm").textContent = "0";
  document.getElementById("live-acc").textContent = "100";
  document.getElementById("combo-meter").classList.remove("combo-glow");
  playerChar.classList.remove("runner-fire");
  document.getElementById("game-message").textContent = "";
}

function loadLevel(idx) {
  resetRun();
  setPassage(levelText(idx));
  document.getElementById("current-level-display").textContent = levelTitle(idx);
  const boss = bossLevels[idx];
  const bossBanner = document.getElementById("boss-banner");
  isBossActive = !!boss;
  if (boss) {
    bossWPM = boss.wpm;
    bossBanner.classList.remove("hidden");
    document.getElementById("boss-name").textContent = t("boss_" + idx);
    document.getElementById("boss-wpm-target").textContent = boss.wpm;
  } else bossBanner.classList.add("hidden");

  const themeChars = { found: "cemi", alice: "🐇", pan: "🧚", adv: "🚜", tm: "🚀", sh: "🕵️", oz: "🌪️" };
  const themeBg = { found: "rgba(0,0,0,0.05)", alice: "rgba(220, 237, 200, 0.7)", pan: "rgba(179, 229, 252, 0.7)", adv: "rgba(255, 224, 102, 0.7)", tm: "rgba(44, 62, 80, 0.8)", sh: "rgba(108, 122, 137, 0.7)", oz: "rgba(129, 199, 132, 0.6)" };
  const theme = levels[idx].theme;
  rt.style.background = themeBg[theme];
  setRunner(playerChar, activeAvatar !== "auto" ? activeAvatar : (boss ? "cemi" : themeChars[theme]));
  setRunner(ghostChar, boss ? boss.char : playerChar.dataset.char);
  ghostChar.classList.add("hidden");
  placeRunner(playerChar, 0); placeRunner(ghostChar, 0);

  document.getElementById("target-wpm-display").textContent = requiredWPM(idx);
  bestTimeForLevel = load("df_best_times", {})[idx] || 0;
  highlightNextKey(currentText[0]);
  inputField.focus();
}

// Moves a runner along the track. translateX comes first so the shift is measured in the track's
// direction even when the emoji is mirrored (the old order pushed mirrored runners past the finish).
function placeRunner(el, pct) {
  const p = Math.max(0, Math.min(100, pct));
  el.style.left = `${p}%`;
  el.style.transform = `translateX(-${p}%)${mustFlip(el.dataset.char || el.textContent) ? " scaleX(-1)" : ""}`;
}

// --- 8. Anti-paste guard ---
// Only the typing box is locked. The progress-code box keeps normal paste.
const ALLOWED_INPUT = new Set(["insertText", "insertCompositionText", "deleteContentBackward", "deleteContentForward", "deleteWordBackward"]);
const ASSISTIVE_EXTRA = new Set(["insertReplacementText", "insertFromDictation"]);
let lastLength = 0, trustedChars = 0, keyTimes = [], flagged = false;
const assistiveMode = () => loadStr("df_assistive", "") === "1";
function resetGuard() { lastLength = 0; trustedChars = 0; keyTimes = []; flagged = false; }

["copy", "cut", "contextmenu", "dragstart", "selectstart"].forEach((ev) => targetDisplay.addEventListener(ev, (e) => e.preventDefault()));
["paste", "drop", "dragover"].forEach((ev) => inputField.addEventListener(ev, (e) => { e.preventDefault(); flagged = true; }));
inputField.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === "v" || e.key === "V")) { e.preventDefault(); flagged = true; }
  if (e.shiftKey && e.key === "Insert") { e.preventDefault(); flagged = true; }
});
inputField.addEventListener("beforeinput", (e) => {
  const assist = assistiveMode();
  const okType = ALLOWED_INPUT.has(e.inputType) || (assist && ASSISTIVE_EXTRA.has(e.inputType));
  const multi = e.inputType === "insertText" && e.data && [...e.data].length > 1;
  if (!okType || (multi && !assist)) { e.preventDefault(); flagged = true; return; }
  if (e.isTrusted && (e.inputType === "insertText" || e.inputType === "insertCompositionText") && e.data) {
    trustedChars += [...e.data].length; keyTimes.push(performance.now());
  }
});
function guardInput() {
  const len = inputField.value.length;
  if (len - lastLength > 1 && !assistiveMode()) {
    inputField.value = inputField.value.slice(0, lastLength);
    flagged = true;
    return false;
  }
  lastLength = len;
  return true;
}
function resultLooksHuman(charCount, wpm) {
  if (assistiveMode()) return true;
  if (flagged) return false;
  if (trustedChars < charCount * 0.9) return false;
  if (wpm > 160) return false;
  const gaps = keyTimes.slice(1).map((tm, i) => tm - keyTimes[i]).sort((a, b) => a - b);
  const median = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 999;
  return median > 35;
}

// --- 9. Input handling ---
let typingTimer = null;
inputField.addEventListener("input", () => {
  if (!guardInput()) return;
  const gs = document.getElementById("game-screen");
  gs.classList.add("typing"); clearTimeout(typingTimer); typingTimer = setTimeout(() => gs.classList.remove("typing"), 600);
  if (!startTime) {
    startTime = Date.now();
    if (mode === "level" && (isBossActive || bestTimeForLevel > 0)) {
      ghostChar.classList.remove("hidden");
      const totalChars = currentText.length;
      const targetWPM = isBossActive ? bossWPM : (totalChars / 5) / (bestTimeForLevel / 60);
      const totalSeconds = (totalChars / 5) / (targetWPM / 60);
      ghostInterval = setInterval(() => {
        let progress = ((Date.now() - startTime) / 1000 / totalSeconds) * 100;
        if (progress >= 100) { progress = 100; clearInterval(ghostInterval); }
        placeRunner(ghostChar, progress);
      }, 100);
    }
  }

  const spans = targetDisplay.querySelectorAll("span");
  const typed = inputField.value;
  let firstError = -1;
  for (let i = 0; i < typed.length; i++) { if (typed[i] !== currentText[i]) { firstError = i; break; } }

  if (firstError !== -1 && typed.length > firstError + 1) {
    inputField.value = typed.substring(0, firstError + 1);
    lastLength = inputField.value.length;
    playSound("error"); inputField.classList.remove("input-error"); void inputField.offsetWidth; inputField.classList.add("input-error");
    currentStreak = 0; document.getElementById("streak-count").textContent = 0;
    document.getElementById("combo-meter").classList.remove("combo-glow"); playerChar.classList.remove("runner-fire");
    return;
  }
  currentStreak++; bestStreak = Math.max(bestStreak, currentStreak);
  document.getElementById("streak-count").textContent = currentStreak;
  if (currentStreak === 20) { playSound("streak"); document.getElementById("combo-meter").classList.add("combo-glow"); playerChar.classList.add("runner-fire"); }
  else playSound("type");
  inputField.classList.remove("input-error");

  placeRunner(playerChar, Math.min(100, (typed.length / currentText.length) * 100));

  const ci = typed.length - 1;
  if (ci >= 0 && ci < currentText.length) {
    const expected = currentText[ci].toLowerCase(); const got = typed[ci].toLowerCase();
    if (!keyStats[expected]) keyStats[expected] = { total: 0, missed: 0 };
    keyStats[expected].total++; if (expected !== got) keyStats[expected].missed++;
  }
  spans.forEach((sp, i) => {
    if (typed[i] == null) sp.className = "";
    else if (typed[i] === sp.textContent) sp.className = "correct";
    else { sp.className = "incorrect"; if (i === typed.length - 1) errors++; }
  });

  const secs = Math.max(1, (Date.now() - startTime) / 1000);
  document.getElementById("live-wpm").textContent = Math.round((typed.length / 5) / (secs / 60));
  document.getElementById("live-acc").textContent = Math.max(0, Math.round(((typed.length - errors) / Math.max(1, typed.length)) * 100));

  followCaret(firstError !== -1 ? firstError : typed.length);
  highlightNextKey(firstError !== -1 ? null : currentText[typed.length] || null);
  if (typed.length === currentText.length && firstError === -1) { playSound("win"); clearInterval(ghostInterval); finishRun(); }
});

function mergeKeyStats() {
  const all = load("df_key_stats", {});
  for (const k in keyStats) {
    if (!all[k]) all[k] = { total: 0, missed: 0 };
    all[k].total += keyStats[k].total; all[k].missed += keyStats[k].missed;
  }
  save("df_key_stats", all);
}
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function addHistory(entry) { const h = load("df_history", []); h.push(Object.assign({ date: todayISO() }, entry)); save("df_history", h.slice(-2000)); }

function finishRun() {
  const seconds = Math.max(0.5, (Date.now() - startTime) / 1000);
  const chars = inputField.value.length;
  const wpm = Math.round((chars / 5) / (seconds / 60)) || 0;
  const accuracy = Math.max(0, Math.round(((chars - errors) / Math.max(1, chars)) * 100));
  const assist = assistiveMode();

  if (!resultLooksHuman(chars, wpm)) {
    document.getElementById("game-message").textContent = t("notSaved");
    inputField.value = ""; resetGuard();
    setTimeout(() => { if (mode === "level") loadLevel(currentLevel); else if (mode === "placement") startPlacement(); else startWeakPractice(); }, 2500);
    return;
  }
  mergeKeyStats();

  if (mode === "placement") return finishPlacement(wpm, accuracy, assist);
  if (mode === "weak") {
    addHistory({ level: -1, title: "Weak keys practice", wpm, acc: accuracy, mode: "weak", assistive: assist || undefined });
    return showResult(wpm, accuracy, null, assist);
  }

  addHistory({ level: currentLevel, title: levelTitleEn(currentLevel), wpm, acc: accuracy, mode: "level", assistive: assist || undefined });
  const best = load("df_best_times", {});
  if (!best[currentLevel] || seconds < best[currentLevel]) { best[currentLevel] = seconds; save("df_best_times", best); }

  const req = requiredWPM(currentLevel);
  let earned = 1; if (accuracy >= 98 && wpm >= req) earned = 3; else if (accuracy >= 90) earned = 2;
  const bossLost = isBossActive && wpm < bossWPM;
  if (bossLost) earned = 0; // a boss must be beaten to count, and to unlock the next level
  if (earned > 0) { const s = stars(); s[currentLevel] = Math.max(s[currentLevel] || 0, earned); save("df_stars", s); }
  checkAchievements(wpm, accuracy, currentLevel, bossLost);
  showResult(wpm, accuracy, earned, assist, req, bossLost);
}

function showResult(wpm, accuracy, earned, assist, req, bossLost) {
  const missed = [], bestKeys = [];
  const hm = document.getElementById("certificate-heatmap"); hm.innerHTML = "";
  for (const k in keyStats) {
    if (k === " ") continue;
    const m = keyStats[k].missed;
    const el = document.createElement("div");
    el.className = `heat-key ${m === 0 ? "heat-perfect" : m === 1 ? "heat-okay" : "heat-bad"}`;
    el.textContent = k.toUpperCase();
    hm.appendChild(el);
    if (m > 0) missed.push({ k, m }); else if (keyStats[k].total > 1) bestKeys.push(k);
  }
  missed.sort((a, b) => b.m - a.m);
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const practise = missed.length ? missed.slice(0, 3).map((x) => `<b>${esc(x.k.toUpperCase())}</b>`).join(", ") : "🌟";
  const bestTxt = bestKeys.length ? bestKeys.slice(0, 3).map((k) => `<b>${esc(k.toUpperCase())}</b>`).join(", ") : "...";
  const bossOutcome = (mode === "level" && isBossActive) ? (bossLost ? t("bossWon") : t("bossDefeated")) : "";
  document.getElementById("cert-stars").textContent = earned ? "⭐".repeat(earned) : (earned === 0 ? "☆☆☆" : "🛠️");
  document.getElementById("cert-level-name").textContent = mode === "weak" ? document.getElementById("current-level-display").textContent : levelTitle(currentLevel);
  document.getElementById("final-stats").innerHTML = `
    ${bossOutcome ? `<p class="boss-outcome"><b>${bossOutcome}</b></p>` : ""}
    <p>⏱️ <b>${t("speedLabel")}</b> ${wpm} WPM &nbsp;|&nbsp; 🎯 <b>${t("accLabel")}</b> ${accuracy}% ${assist ? t("assistiveTag") : ""}</p>
    <p>🌟 <b>${t("bestKeys")}</b> ${bestTxt} &nbsp;|&nbsp; 🛠️ <b>${t("practiseKeys")}</b> ${practise}</p>
    ${req ? `<p class="small-note">${t("starsNeed", { n: req })}</p>` : ""}`;
  document.getElementById("student-name").value = "";
  document.getElementById("next-btn").classList.toggle("hidden", mode !== "level" || currentLevel >= levels.length - 1 || bossLost);
  document.getElementById("result-modal").classList.remove("hidden");
  document.getElementById("game-screen").classList.add("hidden");
  document.getElementById("result-title").focus();
}

// --- 10. Achievements ---
function checkAchievements(wpm, accuracy, idx, bossLost) {
  const unlocked = load("df_achievements", []);
  const unlock = (id) => { if (!unlocked.includes(id)) { unlocked.push(id); save("df_achievements", unlocked); const a = achievements.find((x) => x.id === id); if (a) showAchievementToast(a); } };
  if (idx >= 0) unlock("first_step"); if (wpm >= 30) unlock("speed_demon");
  if (accuracy === 100) unlock("sniper"); if (bestStreak >= 20) unlock("on_fire");
  if (bossLevels[idx] && !bossLost) unlock("boss_slayer");
  if (document.body.classList.contains("dark-mode")) unlock("night_owl");
  if (ninjaMode) unlock("shadow_ninja");
  if (Object.values(stars()).reduce((a, b) => a + (+b || 0), 0) >= 30) unlock("star_collector");
}
function showAchievementToast(item) {
  const toast = document.getElementById("achievement-toast"); if (!toast) return;
  document.getElementById("toast-icon").textContent = item.icon;
  document.getElementById("toast-title").textContent = t("ach_" + item.id + "_t");
  document.getElementById("toast-desc").textContent = t("ach_" + item.id + "_d");
  toast.classList.remove("hidden"); playSound("win");
  setTimeout(() => toast.classList.add("hidden"), 4000);
}
function toggleTrophies() {
  const modal = document.getElementById("trophy-modal");
  modal.classList.toggle("hidden");
  if (!modal.classList.contains("hidden")) { renderTrophyCabinet(); modal.querySelector(".close-btn").focus(); }
}
function renderTrophyCabinet() {
  const unlocked = load("df_achievements", []);
  document.getElementById("trophy-grid").innerHTML = achievements.map((a) => `<div class="trophy-card ${unlocked.includes(a.id) ? "unlocked" : "locked"}">
    <div class="trophy-icon" aria-hidden="true">${a.icon}</div><h4>${t("ach_" + a.id + "_t")}</h4><p class="small-note">${t("ach_" + a.id + "_d")}</p></div>`).join("");
}

// --- 11. Placement test ---
function placementLevelFor(wpm, acc) {
  const bands = [[10, 0], [15, 20], [20, 30], [28, 60], [35, 90], [40, 110], [45, 155], [Infinity, 200]]; // [below this WPM, start index]
  let i = bands.findIndex((b) => wpm < b[0]);
  if (acc < 85 && i > 0) i--;
  return bands[i][1];
}
function startPlacement() {
  mode = "placement";
  openGame();
  resetRun();
  isBossActive = false; document.getElementById("boss-banner").classList.add("hidden");
  setPassage(PLACEMENT_TEXT);
  document.getElementById("current-level-display").textContent = t("placementTitle");
  document.getElementById("game-message").textContent = t("placementIntro");
  document.getElementById("target-wpm-display").textContent = "-";
  rt.style.background = "rgba(0,0,0,0.05)";
  setRunner(playerChar, "cemi"); placeRunner(playerChar, 0); ghostChar.classList.add("hidden");
  highlightNextKey(currentText[0]);
  inputField.focus();
}
function finishPlacement(wpm, acc, assist) {
  const lvl = placementLevelFor(wpm, acc);
  save("df_placement", { level: lvl, wpm, acc, date: todayISO() });
  addHistory({ level: -2, title: "Placement test", wpm, acc, mode: "placement", assistive: assist || undefined });
  document.getElementById("game-screen").classList.add("hidden");
  const modal = document.getElementById("placement-modal");
  document.getElementById("placement-result").textContent = t("placementResult", { wpm, acc, lvl: lvl + 1 });
  const btn = document.getElementById("placement-start");
  btn.textContent = t("startHere", { lvl: lvl + 1 });
  btn.onclick = () => startLevel(lvl);
  modal.classList.remove("hidden");
  btn.focus();
}

// --- 12. Weak-key practice ---
let weakWordBank = null;
function buildWordBank() {
  if (weakWordBank) return weakWordBank;
  const words = new Set();
  [PASSAGES.alice, PASSAGES.pan, PASSAGES.timeMachine, PASSAGES.sherlock, PASSAGES.oz].flat().join(" ").toLowerCase()
    .replace(/[^a-z' ]/g, " ").split(/\s+/).forEach((w) => { w = w.replace(/^'+|'+$/g, ""); if (w.length >= 3 && w.length <= 9) words.add(w); });
  weakWordBank = [...words].sort();
  return weakWordBank;
}
function weakKeys() {
  const all = load("df_key_stats", {});
  return Object.keys(all).filter((k) => /^[a-z]$/.test(k) && all[k].total >= 5 && all[k].missed > 0)
    .sort((a, b) => (all[b].missed / all[b].total) - (all[a].missed / all[a].total)).slice(0, 4);
}
function startWeakPractice() {
  const keys = weakKeys();
  if (!keys.length) { document.getElementById("menu-message").textContent = t("weakNone"); return; }
  const scored = buildWordBank().map((w) => ({ w, s: [...w].filter((c) => keys.includes(c)).length / w.length })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.w.localeCompare(b.w));
  const pool = scored.slice(0, 40).map((x) => x.w);
  const picked = []; let len = 0, i = 0;
  while (pool.length && (len < 140 || i < Math.min(pool.length, 12)) && i < 200) { // ~140 characters, repeats allowed for short pools
    const w = pool[i % pool.length];
    if (picked[picked.length - 1] !== w) { picked.push(w); len += w.length + 1; }
    i++;
  }
  mode = "weak";
  openGame(); resetRun();
  isBossActive = false; document.getElementById("boss-banner").classList.add("hidden");
  setPassage(picked.join(" "));
  document.getElementById("current-level-display").textContent = t("weakTitle", { keys: keys.map((k) => k.toUpperCase()).join(", ") });
  document.getElementById("target-wpm-display").textContent = "-";
  rt.style.background = "rgba(255, 224, 102, 0.5)";
  setRunner(playerChar, "cemi"); placeRunner(playerChar, 0); ghostChar.classList.add("hidden");
  highlightNextKey(currentText[0]);
  inputField.focus();
}

// --- 13. Settings toggles ---
function toggleSound() { soundEnabled = !soundEnabled; saveStr("df_sound", soundEnabled ? "on" : "off"); updateToggleLabels(); }
function toggleDarkMode() { document.body.classList.toggle("dark-mode"); saveStr("df_dark", document.body.classList.contains("dark-mode") ? "1" : ""); updateToggleLabels(); }
function toggleDyslexia() { document.body.classList.toggle("dyslexia-mode"); saveStr("df_dyslexia", document.body.classList.contains("dyslexia-mode") ? "1" : ""); updateToggleLabels(); }
function toggleNinja() { ninjaMode = !ninjaMode; document.body.classList.toggle("ninja-mode", ninjaMode); updateToggleLabels(); }
function changeAvatar() { activeAvatar = document.getElementById("avatar-selector").value; }
function updateToggleLabels() {
  const set = (id, txt, pressed) => { const b = document.getElementById(id); if (!b) return; b.textContent = txt; b.setAttribute("aria-label", stripEmoji(txt)); if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed)); };
  set("sound-btn", soundEnabled ? t("soundOn") : t("soundOff"), soundEnabled);
  set("ninja-btn", ninjaMode ? t("ninjaOn") : t("ninjaOff"), ninjaMode);
  set("dark-btn", t("darkMode"), document.body.classList.contains("dark-mode"));
  set("dyslexia-btn", t("dyslexia"), document.body.classList.contains("dyslexia-mode"));
}
function changeLanguage() {
  saveStr("df_lang", document.getElementById("lang-selector").value);
  applyAll();
}
function applyAll() {
  applyI18n();
  updateToggleLabels();
  renderKeyboard();
  if (!document.getElementById("menu-screen").classList.contains("hidden")) { renderLevelGrid(); updateAvatarLocker(); }
  else if (mode === "level") { document.getElementById("current-level-display").textContent = levelTitle(currentLevel); highlightNextKey(currentText[inputField.value.length]); }
}

// --- 14. Result screen actions ---
function prepareAndPrint() { document.getElementById("print-name").textContent = document.getElementById("student-name").value || t("typingHero"); window.print(); }
function nextLevel() { document.getElementById("result-modal").classList.add("hidden"); if (mode === "level" && currentLevel < levels.length - 1) startLevel(currentLevel + 1); else showMenu(); }
function togglePrivacy() { const m = document.getElementById("privacy-modal"); m.classList.toggle("hidden"); if (!m.classList.contains("hidden")) m.querySelector(".close-btn").focus(); }
function resetProgress() { if (!confirm(t("confirmReset"))) return; clearProgress(); window.location.reload(); }

// --- 15. Progress code (save / load / finish & clear) ---
const SYNC_KEYS = { df_stars: "object", df_achievements: "array", df_best_times: "object", df_history: "array", df_key_stats: "object", df_placement: "object" };
const toB64 = (s) => btoa(unescape(encodeURIComponent(s)));
const fromB64 = (s) => decodeURIComponent(escape(atob(s)));
function setSyncStatus(msg) { document.getElementById("sync-status").textContent = msg; }
function toggleSync() {
  const m = document.getElementById("sync-modal"); m.classList.toggle("hidden");
  document.getElementById("finish-panel").classList.add("hidden"); setSyncStatus("");
  if (!m.classList.contains("hidden")) m.querySelector(".close-btn").focus();
}
function generateSyncCode() {
  try {
    const data = {}; Object.keys(SYNC_KEYS).forEach((k) => { const v = loadStr(k, null); if (v !== null) data[k] = v; });
    document.getElementById("sync-code").value = toB64(JSON.stringify({ v: 2, data }));
    setSyncStatus(t("codeMade"));
    return true;
  } catch (e) { setSyncStatus(t("codeError")); return false; }
}
function validShape(value, shape) {
  try { const p = JSON.parse(value); return shape === "array" ? Array.isArray(p) : (p !== null && typeof p === "object" && !Array.isArray(p)); } catch (e) { return false; }
}
function loadSyncCode() {
  const input = document.getElementById("sync-code").value.trim(); if (!input) return;
  try {
    const parsed = JSON.parse(fromB64(input));
    let data = {};
    if (parsed && parsed.v === 2 && parsed.data) data = parsed.data;
    else if (parsed) data = { df_stars: parsed.stars, df_achievements: parsed.achievements }; // version 5 codes (old best times no longer match the new texts)
    const ok = Object.keys(data).filter((k) => SYNC_KEYS[k] && typeof data[k] === "string" && validShape(data[k], SYNC_KEYS[k]));
    if (!ok.length) throw new Error("empty");
    ok.forEach((k) => saveStr(k, data[k]));
    setSyncStatus(t("codeLoaded"));
    setTimeout(() => window.location.reload(), 1200);
  } catch (e) { setSyncStatus(t("codeInvalid")); }
}
function startFinish() {
  if (!generateSyncCode()) return;
  document.getElementById("finish-panel").classList.remove("hidden");
  document.getElementById("sync-code").select();
}
function confirmFinish() {
  clearProgress();
  setSyncStatus(t("finishDone"));
  document.getElementById("finish-panel").classList.add("hidden");
  setTimeout(() => { document.getElementById("sync-code").value = ""; window.location.reload(); }, 2500);
}

// --- 16. Start-up ---
window.addEventListener("load", () => {
  const lang = getLang();
  document.getElementById("lang-selector").value = lang;
  const savedLayout = loadStr("df_layout", null);
  currentLayout = layouts[savedLayout] ? savedLayout : (lang === "en" ? "qwerty" : "qwertz-lu");
  document.getElementById("layout-selector").value = currentLayout;
  if (loadStr("df_dark", "") === "1") document.body.classList.add("dark-mode");
  if (loadStr("df_dyslexia", "") === "1") document.body.classList.add("dyslexia-mode");
  applyAll();
  showMenu();

  // Install button (browsers that support it)
  let deferredPrompt = null;
  const installBtn = document.getElementById("pwa-install-btn");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredPrompt = e;
    if (installBtn) installBtn.classList.remove("hidden");
  });
  if (installBtn) installBtn.addEventListener("click", () => {
    if (!deferredPrompt) return;
    installBtn.classList.add("hidden"); deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => { deferredPrompt = null; });
  });

  // Offline support, limited to /type/ so other apps on the domain are not affected.
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});

  // Close any open dialog with Escape.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    ["trophy-modal", "privacy-modal", "sync-modal"].forEach((id) => document.getElementById(id).classList.add("hidden"));
  });
});
