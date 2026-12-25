"use strict";
/* ---------- Which keys belong to which hand ---------- */
// Left hand letters (QWERT / ASDFG / ZXCVB rows)
const LEFT_LETTERS = new Set("qwertasdfgzxcvb".split(""));
// Right hand letters (YUIOP / HJKL; / NM,. rows)
const RIGHT_LETTERS = new Set("yuiophjklnm".split(""));

const isLeftOnlyWord = w => [...w].every(c => LEFT_LETTERS.has(c));
const isRightOnlyWord = w => [...w].every(c => RIGHT_LETTERS.has(c));

/* ---------- Word lists ---------- */
const FULL_WORDS = ("the of and a to in is you that it he was for on are as with his they i at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first been call who oil its now find long down day did get come made may part over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left few while along might close something seem next hard base those gave dog horse mountain computer keyboard typing practice speed accuracy lesson course finger thumb mouse screen monitor laptop software hardware internet website browser program code coding python javascript html css java script programming development digital network security password user data zigzag ferret").split(" ");

const LEFT_WORDS = ("a at be as we was are were see get made set read add tree start saw few base gave data date " +
"water great greatest greater sweat sweater bread seven never ever river fever cover server verse deserve reserve reverse " +
"cat bat rat fat sat eat seat beast beasts east west next text rest best test fast cast vast fact act exact " +
"red bed fed dead tread dread dad sad bad egg eggs beg edge cage wage rage grace race face case trace crab draft craft " +
"zebra breeze freeze trees free greet agree street wave cave grave scare stare scarce vex extra wax fax tax waver brave " +
"badge badger beggar cabbage sage gaze graze gazette after better carefree garage decrease create created creates secret secrets sweet grease beverage average caveat advert career freezer " +
"weed feed deed seed seeds feast sacred access abstract extract attract stress address database seaweed seabed seedbed waterbed streetcar " +
"far bar car star scar scared scarf eager grass brass gas age stage veg ferret care caress caret carafe regard regatta " +
"degrade debase debate debt decade decaf decease deer deface defeat defect defer barge barrage zed zest baggage bag").split(" ");

const RIGHT_WORDS = ("you only yon yoyo yo oy joy upon up on no my him hi in ion um " +
"moon moony noon loom loony loon nook kook kooky hook hooky hoop loop loopy pool look loo poo moo hoo " +
"oil oily oink loin join ink inn pin lip pip pupil puppy pup poppy pop polo polony poplin polyp poly " +
"hippo hippy pill pillion link pink pinky inky kink kinky mink plink uplink unlink linkup hookup honk monk pinny unpin " +
"jump jumpy lump lumpy pump pumpkin plum plump plop plunk hum humph hump yum yummy " +
"mum mummy mom mommy pom pomp pompon pompom pommy million minimum mini minim union onion minion pinion pinyon pinyin " +
"molly holly jolly lolly lollipop lol loll lull mull mullion null poll pull hill hilly kill killjoy mill hull hullo " +
"homily homonym hominy monopoly mono ninny nonny non nonno illy nilly mol uphill").split(" ");

// Effective pools: candidates are re-checked letter-by-letter, so a word can
// never sneak into a one-sided test if it needs a key from the other hand.
const POOLS = {
  full: [...new Set(FULL_WORDS)],
  left: [...new Set([...FULL_WORDS, ...LEFT_WORDS])].filter(isLeftOnlyWord),
  right: [...new Set([...FULL_WORDS, ...RIGHT_WORDS])].filter(isRightOnlyWord)
};

/* ---------- State ---------- */
let side = "full";      // full | left | right
let mode = "time";      // time | words
let timeLimit = 30;
let wordLimit = 25;

let words = [];
let typedWords = [];    // typed string per word index
let wordIndex = 0;
let started = false;
let finished = false;
let startTime = 0;
let timerId = null;
let correctStrokes = 0;
let incorrectStrokes = 0;

const $ = id => document.getElementById(id);
const els = {
  words: $("words"), wordsInner: $("wordsInner"), results: $("results"),
  liveWpm: $("liveWpm"), liveAcc: $("liveAcc"), liveRaw: $("liveRaw"),
  progressLabel: $("progressLabel"), progressValue: $("progressValue"), progressBar: $("progressBar"),
  sideInfo: $("sideInfo"), keyboard: $("keyboard"), lengthButtons: $("lengthButtons"), bestLine: $("bestLine")
};

/* ---------- Test generation ---------- */
function pickWord(prev) {
  const pool = POOLS[side];
  let w, guard = 0;
  do { w = pool[Math.floor(Math.random() * pool.length)]; guard++; }
  while (w === prev && guard < 20);
  return w;
}
function generateWords(count) {
  const out = []; let prev = null;
  for (let i = 0; i < count; i++) { const w = pickWord(prev); out.push(w); prev = w; }
  return out;
}

/* ---------- On-screen keyboard ---------- */
const KB_ROWS = [
  ["1","2","3","4","5","6","7","8","9","0","-","="],
  ["q","w","e","r","t","y","u","i","o","p","[","]"],
  ["a","s","d","f","g","h","j","k","l",";", "'"],
  ["z","x","c","v","b","n","m",",",".","/"]
];
const LEFT_EXTRA = new Set("12345`".split(""));
const RIGHT_EXTRA = new Set("67890-=[];',./\\".split(""));
function keySide(k) {
  if (LEFT_LETTERS.has(k) || LEFT_EXTRA.has(k)) return "left";
  if (RIGHT_LETTERS.has(k) || RIGHT_EXTRA.has(k)) return "right";
  return "full";
}
function currentExpectedChar() {
  if (finished || wordIndex >= words.length) return null;
  const target = words[wordIndex];
  const typed = typedWords[wordIndex] || "";
  return typed.length < target.length ? target[typed.length] : null;
}
function buildKeyboard() {
  const next = currentExpectedChar();
  let html = "";
  KB_ROWS.forEach(row => {
    html += '<div class="kb-row">';
    row.forEach(k => {
      const s = keySide(k);
      let cls = "key";
      if (side === "full") cls += " allowed";
      else if (s === side) cls += " allowed";
      else cls += " side-disabled";
      if (next && k === next) cls += " next";
      const label = k === ";" ? ";" : (k === "'" ? "'" : k.toUpperCase());
      html += '<button type="button" class="' + cls + '" data-key="' + k + '">' + label + "</button>";
    });
    html += "</div>";
  });
  html += '<div class="kb-row"><button type="button" class="key wide space allowed' + (next === null && !finished ? "" : "") + '" data-key=" ">space</button></div>';
  els.keyboard.innerHTML = html;
}
function refreshKeyboardStates() {
  const next = currentExpectedChar();
  els.keyboard.querySelectorAll(".key").forEach(el => {
    el.classList.toggle("next", !!next && el.dataset.key === next);
  });
}
function flashKey(k) {
  const el = els.keyboard.querySelector('[data-key="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"]');
  if (!el) return;
  el.classList.add("pressed");
  setTimeout(() => el.classList.remove("pressed"), 140);
}

/* ---------- Rendering the words ---------- */
function renderWords() {
  let html = "";
  words.forEach((w, wi) => {
    const typed = typedWords[wi] || "";
    let cls = "word";
    if (wi === wordIndex && !finished) cls += " active";
    else if (wi < wordIndex || finished) cls += " done";
    html += '<span class="' + cls + '" data-wi="' + wi + '">';
    const len = Math.max(w.length, typed.length);
    for (let i = 0; i < len; i++) {
      let lcls = "letter";
      if (wi < wordIndex || (wi === wordIndex && !finished) || finished) {
        if (i < typed.length) {
          if (i < w.length) lcls += (typed[i] === w[i] ? " correct" : " incorrect");
          else lcls += " extra incorrect";
        }
      }
      if (wi === wordIndex && !finished && i === typed.length) lcls += " current";
      const ch = i < typed.length && i >= w.length ? typed[i] : w[i];
      html += '<span class="' + lcls + '">' + ch + "</span>";
    }
    html += "</span>";
  });
  els.wordsInner.innerHTML = html;
  // Scroll so the active line stays in view (words box shows ~3 lines)
  requestAnimationFrame(() => {
    const active = els.wordsInner.querySelector('[data-wi="' + wordIndex + '"]');
    if (active && !finished) {
      const lineH = 43; // approx line-height in px at desktop size
      const shift = Math.max(0, Math.floor(active.offsetTop / lineH) * lineH);
      els.wordsInner.style.transform = "translateY(-" + shift + "px)";
    } else if (finished) {
      els.wordsInner.style.transform = "";
    }
  });
}

/* ---------- Scoring ---------- */
function countCorrectChars() {
  let n = 0;
  for (let wi = 0; wi < words.length; wi++) {
    const t = typedWords[wi] || "", w = words[wi];
    for (let i = 0; i < Math.min(t.length, w.length); i++) if (t[i] === w[i]) n++;
  }
  return n;
}
function countTypedChars() {
  return typedWords.reduce((a, t) => a + (t ? t.length : 0), 0);
}
function accuracyPct() {
  const total = correctStrokes + incorrectStrokes;
  return total === 0 ? 100 : (correctStrokes / total) * 100;
}
function elapsedSec() {
  if (!started) return 0;
  return finished ? finishElapsed : Math.max(0, (Date.now() - startTime) / 1000);
}
let finishElapsed = 0;
function wpm(typedCount) {
  const min = elapsedSec() / 60;
  if (min <= 0) return 0;
  return Math.round((typedCount / 5) / min);
}
function updateStats() {
  els.liveWpm.textContent = wpm(countCorrectChars());
  els.liveRaw.textContent = wpm(countTypedChars());
  els.liveAcc.textContent = Math.round(accuracyPct()) + "%";
  if (mode === "time") {
    const left = Math.max(0, Math.ceil(timeLimit - elapsedSec()));
    els.progressLabel.textContent = "Seconds left";
    els.progressValue.textContent = left;
    els.progressBar.style.width = (timeLimit ? (100 * (1 - left / timeLimit)) : 0) + "%";
  } else {
    els.progressLabel.textContent = "Words";
    els.progressValue.textContent = Math.min(wordIndex + 1, words.length) + " / " + words.length;
    els.progressBar.style.width = (words.length ? 100 * (wordIndex / words.length) : 0) + "%";
  }
}

/* ---------- Timer ---------- */
function startTimer() {
  started = true; startTime = Date.now();
  timerId = setInterval(() => {
    updateStats();
    if (mode === "time" && elapsedSec() >= timeLimit) finishTest();
  }, 200);
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

/* ---------- Typing logic ---------- */
function handleKey(rawKey) {
  if (finished) return;
  let key = rawKey;
  if (key === "Tab") { restart(); return; }
  if (key === "Backspace") {
    if (!started && wordIndex === 0 && !(typedWords[0] || "").length) return;
    const cur = typedWords[wordIndex] || "";
    if (cur.length > 0) {
      typedWords[wordIndex] = cur.slice(0, -1);
    } else if (wordIndex > 0) {
      // Go back to the previous word WITHOUT deleting anything from it:
      // crossing the boundary must not delete its first (or any) letter.
      // Pressing Backspace again once inside that word deletes normally.
      wordIndex--;
    }
    renderWords(); refreshKeyboardStates(); updateStats();
    return;
  }
  if (key === " ") {
    const cur = typedWords[wordIndex] || "";
    if (cur.length === 0) return;
    if (wordIndex >= words.length - 1) {
      if (mode === "words") { finishTest(); return; }
      return;
    }
    wordIndex++;
    // In timed mode, keep feeding more words so long tests never run dry
    if (mode === "time" && wordIndex > words.length - 15) {
      const more = generateWords(25);
      more.forEach(w => { words.push(w); typedWords.push(""); });
    }
    renderWords(); refreshKeyboardStates(); updateStats();
    return;
  }
  if (key.length !== 1) return;
  key = key.toLowerCase();
  // In one-sided mode, ignore keys from the other hand (they can never be right)
  if (side === "left" && RIGHT_LETTERS.has(key)) { flashKey(key); return; }
  if (side === "right" && LEFT_LETTERS.has(key)) { flashKey(key); return; }
  if (!(/[a-z0-9]/.test(key))) return;

  if (!started) startTimer();
  const target = words[wordIndex];
  const cur = typedWords[wordIndex] || "";
  if (cur.length < target.length) {
    if (key === target[cur.length]) correctStrokes++; else incorrectStrokes++;
  } else {
    incorrectStrokes++;
  }
  typedWords[wordIndex] = cur + key;
  flashKey(key);
  renderWords(); refreshKeyboardStates(); updateStats();

  if (mode === "words" && wordIndex === words.length - 1 && (typedWords[wordIndex] || "").length >= target.length) {
    finishTest();
  }
}

/* ---------- Finish / restart ---------- */
function finishTest() {
  if (finished) return;
  finishElapsed = elapsedSec(); // must run before finished=true, elapsedSec() depends on it
  finished = true;
  stopTimer();
  const correct = countCorrectChars();
  $("finalWpm").textContent = wpm(correct);
  $("finalRaw").textContent = wpm(countTypedChars());
  $("finalAcc").textContent = Math.round(accuracyPct()) + "%";
  $("finalCorrect").textContent = correct;
  $("finalTime").textContent = Math.round(finishElapsed) + "s";
  els.results.classList.remove("hidden");
  els.words.style.display = "none";
  saveScore({
    side: side, mode: mode, len: currentLen(),
    wpm: parseInt($("finalWpm").textContent, 10) || 0,
    accuracy: Math.round(accuracyPct()),
    raw: parseInt($("finalRaw").textContent, 10) || 0,
    correctChars: correct,
    seconds: Math.round(finishElapsed)
  });
  renderWords(); buildKeyboard();
}

function restart() {
  stopTimer();
  started = false; finished = false; finishElapsed = 0;
  wordIndex = 0; correctStrokes = 0; incorrectStrokes = 0; startTime = 0;
  words = generateWords(mode === "words" ? wordLimit : 60);
  typedWords = words.map(() => "");
  els.results.classList.add("hidden");
  els.words.style.display = "";
  els.wordsInner.style.transform = "";
  renderWords(); buildKeyboard(); updateStats(); fetchBest();
}

/* ---------- Optional Python backend: best scores ----------
   Works when served by server.py; silently does nothing when the page
   is opened as a local file. */
function currentLen() { return mode === "time" ? timeLimit : wordLimit; }
function renderBest(best) {
  if (!best) { els.bestLine.textContent = ""; return; }
  const sideName = best.side === "left" ? "Left side" : (best.side === "right" ? "Right side" : "Full keyboard");
  const modeName = best.mode === "time" ? "Timed " + best.len + "s" : best.len + " words";
  els.bestLine.innerHTML = "Best (" + sideName + " &middot; " + modeName + "): <b>" + best.wpm + " WPM</b> &middot; " + best.accuracy + "% accuracy";
}
function fetchBest() {
  if (!window.fetch) return;
  fetch("/api/best?side=" + side + "&mode=" + mode + "&len=" + currentLen())
    .then(r => r.ok ? r.json() : null)
    .then(d => renderBest(d && d.best))
    .catch(() => { els.bestLine.textContent = ""; });
}
function saveScore(entry) {
  if (!window.fetch) return;
  fetch("/api/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(entry)
  })
    .then(r => r.ok ? r.json() : null)
    .then(d => { if (d && d.best) renderBest(d.best); })
    .catch(() => {});
}

/* ---------- Controls ---------- */
function buildLengthButtons() {
  const options = mode === "time" ? [15, 30, 60, 120] : [10, 25, 50, 100];
  const current = mode === "time" ? timeLimit : wordLimit;
  els.lengthButtons.innerHTML = options.map(v =>
    '<button type="button" data-len="' + v + '"' + (v === current ? ' class="active"' : "") + ">" +
    (mode === "time" ? v + "s" : v + " words") + "</button>"
  ).join("");
  els.lengthButtons.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = parseInt(btn.dataset.len, 10);
      if (mode === "time") timeLimit = v; else wordLimit = v;
      buildLengthButtons(); restart();
    });
  });
}
const SIDE_INFO = {
  full: "All letter keys",
  left: "Left hand only — QWERT ASDFG ZXCVB (keys 1–5)",
  right: "Right hand only — YUIOP HJKL; NM,. (keys 6–0)"
};
document.querySelectorAll("#sideButtons button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#sideButtons button").forEach(b => b.classList.toggle("active", b === btn));
    side = btn.dataset.side;
    els.sideInfo.textContent = SIDE_INFO[side];
    restart();
  });
});
document.querySelectorAll("#modeButtons button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#modeButtons button").forEach(b => b.classList.toggle("active", b === btn));
    mode = btn.dataset.mode;
    buildLengthButtons(); restart();
  });
});
$("restartBtn").addEventListener("click", restart);
$("restartBtn2").addEventListener("click", restart);

document.addEventListener("keydown", e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Tab") { e.preventDefault(); restart(); return; }
  if (e.key === " " || e.key === "Backspace") e.preventDefault();
  if (finished && e.key === "Enter") { restart(); return; }
  handleKey(e.key);
});
els.keyboard.addEventListener("click", e => {
  const btn = e.target.closest("button.key");
  if (!btn) return;
  handleKey(btn.dataset.key);
});

/* ---------- Go ---------- */
buildLengthButtons();
restart();