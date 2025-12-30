/* =========================
   Phrase Reminder (CodePen)
   - EN/ES voices only
   - Dark solid modal
   - Balanced button layout handled by CSS
   - Auto: wait until utterance ends + 3s pause
   ========================= */

const STORAGE_KEY = "phrase_reminder_phrases_v1";

/* ✅ مكان تغيير سرعة القراءة (أبطأ قليلاً):
   غيّر القيمة بين 0.80 إلى 1.05 حسب رغبتك */
const TTS_RATE = 0.7;

/* ✅ الفاصل بين الجمل في وضع Auto (3 ثواني) */
const AUTO_GAP_MS = 3000;

const $ = (id) => document.getElementById(id);

const phraseEnEl = $("phraseEn");
const phraseArEl = $("phraseAr");
const hintEl = $("hint");

const filterLevelEl = $("filterLevel");
const ttsLangEl = $("ttsLang");
const voiceSelectEl = $("voiceSelect");

const prevBtn = $("prevBtn");
const nextBtn = $("nextBtn");

const playOnceBtn = $("playOnceBtn");
const startAutoBtn = $("startAutoBtn");
const stopAutoBtn = $("stopAutoBtn");

const addBtn = $("addBtn");
const editBtn = $("editBtn");
const delBtn = $("delBtn");

const cAgain = $("cAgain");
const cHard = $("cHard");
const cGood = $("cGood");
const cEasy = $("cEasy");

const modal = $("modal");
const modalTitle = $("modalTitle");
const closeModalBtn = $("closeModalBtn");
const cancelBtn = $("cancelBtn");
const saveBtn = $("saveBtn");

const inEn = $("inEn");
const inAr = $("inAr");
const inLevel = $("inLevel");

let phrases = loadPhrases();
let filtered = [];
let currentIndex = 0;
let isAuto = false;
let editingId = null;

// voices
let availableVoices = [];
let filteredVoices = [];

// ---------- Utilities ----------
function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16);
}

function setHint(msg) {
  hintEl.textContent = msg || "";
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function normalizeLang(lang) {
  if (!lang) return "en";
  const l = lang.toLowerCase();
  if (l.startsWith("es")) return "es";
  return "en";
}

function loadPhrases() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function savePhrases() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(phrases));
}

function getFilterLevel() {
  return filterLevelEl.value || "All";
}

function applyFilter() {
  const lvl = getFilterLevel();
  if (lvl === "All") filtered = [...phrases];
  else filtered = phrases.filter((p) => p.level === lvl);

  if (currentIndex >= filtered.length) currentIndex = 0;
  render();
}

function counts() {
  const c = { Again: 0, Hard: 0, Good: 0, Easy: 0 };
  for (const p of phrases) {
    if (c[p.level] != null) c[p.level]++;
  }
  cAgain.textContent = c.Again;
  cHard.textContent = c.Hard;
  cGood.textContent = c.Good;
  cEasy.textContent = c.Easy;
}

function currentPhrase() {
  if (!filtered.length) return null;
  return filtered[currentIndex] || null;
}

function render() {
  counts();

  const p = currentPhrase();
  const hasAny = phrases.length > 0;
  const hasFiltered = filtered.length > 0;

  editBtn.disabled = !hasFiltered;
  delBtn.disabled = !hasFiltered;

  if (!hasAny) {
    phraseEnEl.textContent = "No phrases yet. Tap + Add.";
    phraseArEl.textContent = "";
    setHint("");
    return;
  }
  if (!hasFiltered) {
    phraseEnEl.textContent = "No phrases in this filter.";
    phraseArEl.textContent = "";
    setHint("Change Filter to All or add phrases to this level.");
    return;
  }

  phraseEnEl.textContent = p.en || "";
  phraseArEl.textContent = p.ar || "";

  setHint(
    `Showing ${currentIndex + 1} of ${
      filtered.length
    } (Filter: ${getFilterLevel()})`
  );
}

// ---------- Modal ----------
function openModal(mode) {
  // mode: "add" | "edit"
  if (mode === "add") {
    modalTitle.textContent = "Add Phrase";
    editingId = null;
    inEn.value = "";
    inAr.value = "";
    inLevel.value = "Good";
  } else {
    const p = currentPhrase();
    if (!p) return;
    modalTitle.textContent = "Edit Phrase";
    editingId = p.id;
    inEn.value = p.en || "";
    inAr.value = p.ar || "";
    inLevel.value = p.level || "Good";
  }

  modal.classList.add("show");
  modal.setAttribute("aria-hidden", "false");
  setHint("");
  setTimeout(() => inEn.focus(), 0);
}

function closeModal() {
  modal.classList.remove("show");
  modal.setAttribute("aria-hidden", "true");
}

// ---------- TTS ----------
function filterVoicesToEnEs(voices) {
  return voices.filter((v) => {
    const l = (v.lang || "").toLowerCase();
    return l.startsWith("en") || l.startsWith("es");
  });
}

function rebuildVoiceSelect() {
  const lang = normalizeLang(ttsLangEl.value);
  filteredVoices = availableVoices.filter((v) =>
    (v.lang || "").toLowerCase().startsWith(lang)
  );

  // keep "Auto"
  voiceSelectEl.innerHTML = `<option value="">Auto</option>`;

  for (const v of filteredVoices) {
    const opt = document.createElement("option");
    opt.value = v.name;
    opt.textContent = `${v.name} — ${v.lang}`;
    voiceSelectEl.appendChild(opt);
  }
}

function initVoices() {
  if (!window.speechSynthesis) return;

  const grab = () => {
    const v = window.speechSynthesis.getVoices() || [];
    availableVoices = filterVoicesToEnEs(v);
    rebuildVoiceSelect();
  };

  grab();

  // Some browsers load voices async
  window.speechSynthesis.onvoiceschanged = () => {
    grab();
  };
}

function pickVoice() {
  const selectedName = voiceSelectEl.value;
  const lang = normalizeLang(ttsLangEl.value);

  if (selectedName) {
    const exact = availableVoices.find((v) => v.name === selectedName);
    if (exact) return exact;
  }

  // Auto: pick first matching language
  return (
    availableVoices.find((v) =>
      (v.lang || "").toLowerCase().startsWith(lang)
    ) || null
  );
}

function stopSpeaking() {
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch {}
}

function speakText(text) {
  return new Promise((resolve) => {
    if (!text || !text.trim()) {
      resolve();
      return;
    }

    if (!window.speechSynthesis) {
      setHint("TTS is not supported in this browser.");
      resolve();
      return;
    }

    // cancel any ongoing speech
    stopSpeaking();

    const u = new SpeechSynthesisUtterance(text);
    const lang = normalizeLang(ttsLangEl.value);
    u.lang = lang;
    u.rate = TTS_RATE;

    const v = pickVoice();
    if (v) u.voice = v;

    u.onend = () => resolve();
    u.onerror = () => resolve();

    window.speechSynthesis.speak(u);
  });
}

// ---------- Actions ----------
function next() {
  if (!filtered.length) return;
  currentIndex = (currentIndex + 1) % filtered.length;
  render();
}

function prev() {
  if (!filtered.length) return;
  currentIndex = (currentIndex - 1 + filtered.length) % filtered.length;
  render();
}

async function playCurrentOnce() {
  const p = currentPhrase();
  if (!p) return;
  setHint("Playing...");
  await speakText(p.en || "");
  setHint("Done.");
}

async function startAuto() {
  if (isAuto) return;
  const p = currentPhrase();
  if (!p) return;

  isAuto = true;
  startAutoBtn.disabled = true;
  stopAutoBtn.disabled = false;
  playOnceBtn.disabled = true;
  setHint("Auto started.");

  while (isAuto) {
    const cur = currentPhrase();
    if (!cur) break;

    // Speak fully then wait 3 seconds
    await speakText(cur.en || "");
    if (!isAuto) break;

    await sleep(AUTO_GAP_MS);
    if (!isAuto) break;

    next();
  }

  // Cleanup UI
  isAuto = false;
  startAutoBtn.disabled = false;
  stopAutoBtn.disabled = true;
  playOnceBtn.disabled = false;
  setHint("Auto stopped.");
}

function stopAuto() {
  if (!isAuto) return;
  isAuto = false;
  stopSpeaking();
}

function saveFromModal() {
  const en = (inEn.value || "").trim();
  const ar = (inAr.value || "").trim();
  const level = inLevel.value || "Good";

  if (!en) {
    setHint("Please type a phrase first.");
    inEn.focus();
    return;
  }

  if (editingId) {
    const idx = phrases.findIndex((p) => p.id === editingId);
    if (idx !== -1) {
      phrases[idx] = { ...phrases[idx], en, ar, level };
      savePhrases();
      applyFilter();
      setHint("Updated.");
    }
  } else {
    phrases.unshift({
      id: uid(),
      en,
      ar,
      level
    });
    savePhrases();
    applyFilter();
    currentIndex = 0;
    render();
    setHint("Saved.");
  }

  closeModal();
}

function deleteCurrent() {
  const p = currentPhrase();
  if (!p) return;

  // إلغاء الكلام قبل الحذف لتجنب أي أثر بصري/تزامني
  stopAuto();
  stopSpeaking();

  phrases = phrases.filter((x) => x.id !== p.id);
  savePhrases();
  applyFilter();
  setHint("Deleted.");
}

function setCurrentLevel(level) {
  const p = currentPhrase();
  if (!p) return;

  const idx = phrases.findIndex((x) => x.id === p.id);
  if (idx === -1) return;

  phrases[idx] = { ...phrases[idx], level };
  savePhrases();
  applyFilter();
  setHint(`Moved to: ${level}`);
}

// ---------- Events ----------
filterLevelEl.addEventListener("change", () => applyFilter());

ttsLangEl.addEventListener("change", () => {
  rebuildVoiceSelect();
  setHint("Language changed.");
});

prevBtn.addEventListener("click", () => prev());
nextBtn.addEventListener("click", () => next());

playOnceBtn.addEventListener("click", () => playCurrentOnce());
startAutoBtn.addEventListener("click", () => startAuto());
stopAutoBtn.addEventListener("click", () => stopAuto());

addBtn.addEventListener("click", () => openModal("add"));
editBtn.addEventListener("click", () => openModal("edit"));
delBtn.addEventListener("click", () => deleteCurrent());

document.querySelectorAll(".pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const level = btn.getAttribute("data-level");
    setCurrentLevel(level);
  });
});

closeModalBtn.addEventListener("click", () => closeModal());
cancelBtn.addEventListener("click", () => closeModal());
saveBtn.addEventListener("click", () => saveFromModal());

modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modal.classList.contains("show")) closeModal();
});

// ---------- Init ----------
initVoices();
applyFilter();
render();
