
/* Local-first CBT engine. Question banks are loaded from JSON files in the project root. */

const CONFIG = {
  medical: {
    title: "Medical Courses — JAMB Mock",
    durationMinutes: 120,
    expected: 180,
    subjects: [
      ["english", "Use of English", 60],
      ["biology", "Biology", 40],
      ["chemistry", "Chemistry", 40],
      ["physics", "Physics", 40]
    ]
  },

  engineering: {
    title: "Engineering Courses — JAMB Mock",
    durationMinutes: 120,
    expected: 180,
    subjects: [
      ["english", "Use of English", 60],
      ["mathematics", "Mathematics", 40],
      ["chemistry", "Chemistry", 40],
      ["physics", "Physics", 40]
    ]
  },

  novel: {
    title: "JAMB Recommended Novel — CBT Practice",
    durationMinutes: 30,
    expected: null,
    subjects: [["novel", "Novel", null]]
  }
};

const $ = id => document.getElementById(id);

const examType = sessionStorage.getItem("haa_exam_type");
const verified = sessionStorage.getItem("haa_access_verified") === "true";
const config = CONFIG[examType];

let questions = [];
let currentIndex = 0;
let answers = {};
let review = {};
let endAt = 0;
let timerInterval = null;

let candidate = { name: "", phone: "" };
let started = false;

if (!verified || !config) {
  window.location.replace("index.html");
} else {
  init();
}


/* ================================
   INITIALIZE EXAM
================================ */

async function init() {
  $("examMode").textContent = examType.toUpperCase() + " CBT";

  $("instructionTitle").textContent = config.title;

  $("instructionIntro").textContent =
    examType === "novel"
      ? "A separate practice examination based on the current recommended novel."
      : "A single continuous examination. You may move freely between all four subjects.";

  const total = config.expected || "Configurable";

  $("instructionFacts").innerHTML = `
    <div class="fact">
      <small>QUESTION COUNT</small>
      <strong>${total}</strong>
    </div>

    <div class="fact">
      <small>DURATION</small>
      <strong>${config.durationMinutes} min</strong>
    </div>

    <div class="fact">
      <small>SUBJECTS</small>
      <strong>${config.subjects.length}</strong>
    </div>
  `;

  try {
    for (const [key, label, count] of config.subjects) {

      const response = await fetch(`${key}.json`, {
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error(`Could not load ${key}.json`);
      }

      const bank = await response.json();

      if (!Array.isArray(bank.questions)) {
        throw new Error(`${key}.json must contain a questions array.`);
      }

      const valid = bank.questions
        .map(q => {
          const normalizedOptions = normalizeOptions(q.options);

          return {
            ...q,
            options: normalizedOptions,
            subjectKey: key,
            subjectName: label
          };
        })
        .filter(isValidQuestion);

      if (valid.length !== bank.questions.length) {
        console.warn(
          `${key}.json: loaded ${valid.length} of ${bank.questions.length} questions. Check invalid question entries.`
        );
      }

      questions.push(...valid);
    }

    if (questions.length === 0) {
      throw new Error("No valid questions were found in the selected question bank.");
    }

    $("instructionFacts").insertAdjacentHTML(
      "beforeend",
      `
        <div class="fact">
          <small>QUESTIONS LOADED</small>
          <strong>${questions.length}</strong>
        </div>
      `
    );

    $("startExamBtn").disabled = !$("agreeRules").checked;

  } catch (error) {

    console.error("CBT loading error:", error);

    const startButton = $("startExamBtn");

    startButton.textContent = "EXAMINATION UNAVAILABLE";

    const intro = $("instructionIntro");

    intro.textContent =
      "This examination is temporarily unavailable. Please contact the academy for assistance.";

    $("startExamBtn").disabled = true;
  }

  $("agreeRules").addEventListener("change", () => {
    $("startExamBtn").disabled =
      !$("agreeRules").checked || questions.length === 0;
  });

  $("startExamBtn").addEventListener("click", startExam);

  $("previousBtn").addEventListener("click", () => move(-1));
  $("nextBtn").addEventListener("click", () => move(1));

  $("clearAnswerBtn").addEventListener("click", clearAnswer);
  $("reviewBtn").addEventListener("click", toggleReview);

  $("submitExamBtn").addEventListener("click", openSubmitDialog);

  $("cancelSubmit").addEventListener("click", closeSubmitDialog);
  $("keepWorking").addEventListener("click", closeSubmitDialog);
  $("confirmSubmit").addEventListener("click", submitExam);

  $("paletteToggle").addEventListener("click", () => {
    $("palettePanel")?.classList.toggle("collapsed");
  });
}


/* ================================
   NORMALIZE QUESTION OPTIONS
================================ */

/*
 Supports both formats:

 ARRAY FORMAT:
 ["Option A", "Option B", "Option C", "Option D"]

 OBJECT FORMAT:
 {
   "A": "Option A",
   "B": "Option B",
   "C": "Option C",
   "D": "Option D"
 }

 Also supports five-option questions (A-E).
*/

function normalizeOptions(options) {

  const letters = ["A", "B", "C", "D", "E"];

  if (Array.isArray(options)) {

    return Object.fromEntries(
      options
        .slice(0, 5)
        .map((value, index) => [letters[index], value])
    );

  }

  if (options && typeof options === "object") {

    return Object.fromEntries(
      letters
        .filter(letter => typeof options[letter] === "string")
        .map(letter => [letter, options[letter]])
    );

  }

  return {};
}


/* ================================
   VALIDATE QUESTIONS
================================ */

function isValidQuestion(q) {

  if (
    !q ||
    typeof q.id !== "string" ||
    typeof q.question !== "string" ||
    !q.options ||
    typeof q.options !== "object"
  ) {
    return false;
  }

  const letters = Object.keys(q.options);

  return (
    letters.length >= 4 &&
    letters.every(letter =>
      ["A", "B", "C", "D", "E"].includes(letter) &&
      typeof q.options[letter] === "string"
    ) &&
    letters.includes(q.answer)
  );
}


/* ================================
   START EXAMINATION
================================ */

function startExam() {

  const name = $("candidateName").value.trim();

  const phone = $("candidatePhone")
    .value
    .trim()
    .replace(/[\s()-]/g, "");

  if (!name || !phone) {
    alert("Please enter your full name and phone number.");
    return;
  }

  if (!/^\+?[0-9]{10,15}$/.test(phone)) {
    alert("Enter a valid phone number, including country code if necessary.");
    return;
  }

  if (!$("agreeRules").checked) return;

  const attemptKey =
    `haa_attempt_${examType}_${phone.replace(/\D/g, "")}`;

  if (localStorage.getItem(attemptKey)) {

    alert(
      "A submitted attempt already exists for this phone number and examination on this device. Your one attempt has been used."
    );

    return;
  }

  candidate = { name, phone };

  started = true;

  endAt = Date.now() + config.durationMinutes * 60000;

  $("instructionsView").classList.add("hidden");
  $("examView").classList.remove("hidden");

  renderSubjects();
  renderPalette();
  renderQuestion();

  timerInterval = setInterval(updateTimer, 1000);

  updateTimer();

  saveDraft();
}


/* ================================
   SUBJECT NAVIGATION
================================ */

function renderSubjects() {

  const host = $("subjectTabs");

  host.innerHTML = "";

  const groups = config.subjects.map(([key, label]) => ({
    key,
    label,
    items: questions
      .map((q, i) => q.subjectKey === key ? i : null)
      .filter(i => i !== null)
  }));

  groups.forEach(group => {

    const btn = document.createElement("button");

    btn.className = "subject-tab";

    btn.dataset.subject = group.key;

    btn.innerHTML = `
      <b>${escapeHtml(group.label)}</b>
      <small>${group.items.length} question(s)</small>
    `;

    btn.addEventListener("click", () => {

      if (group.items.length) {

        currentIndex = group.items[0];

        renderAll();

      }

    });

    host.appendChild(btn);

  });
}


/* ================================
   RENDER CURRENT QUESTION
================================ */

function renderQuestion() {

  const q = questions[currentIndex];

  if (!q) return;

  $("questionSubject").textContent =
    q.subjectName.toUpperCase();

  $("questionNumber").textContent =
    `QUESTION ${currentIndex + 1}`;

  $("questionTopic").textContent =
    q.topic || "GENERAL";

  $("questionText").textContent = q.question;

  const imageWrap = $("questionImageWrap");

  if (q.image) {

    $("questionImage").src = q.image;

    imageWrap.classList.remove("hidden");

  } else {

    imageWrap.classList.add("hidden");

    $("questionImage").removeAttribute("src");

  }

  const host = $("optionsList");

  host.innerHTML = "";

  Object.keys(q.options).forEach(letter => {

    const btn = document.createElement("button");

    btn.className =
      "option" +
      (answers[currentIndex] === letter ? " selected" : "");

    btn.innerHTML = `
      <span class="option-letter">${letter}</span>
      <span>${escapeHtml(q.options[letter])}</span>
    `;

    btn.addEventListener("click", () => {

      answers[currentIndex] = letter;

      saveDraft();

      renderQuestion();
      renderPalette();

    });

    host.appendChild(btn);

  });

  $("reviewBtn").classList.toggle(
    "active",
    !!review[currentIndex]
  );

  $("reviewBtn").textContent =
    review[currentIndex]
      ? "★ Marked for review"
      : "☆ Mark for review";

  $("positionLabel").textContent =
    `${currentIndex + 1} / ${questions.length}`;

  $("progressText").textContent =
    `Question ${currentIndex + 1} of ${questions.length}`;

  $("progressBar").style.width =
    `${((currentIndex + 1) / questions.length) * 100}%`;

  $("previousBtn").disabled = currentIndex === 0;

  $("nextBtn").disabled =
    currentIndex === questions.length - 1;

  document.querySelectorAll(".subject-tab").forEach(tab => {

    tab.classList.toggle(
      "active",
      tab.dataset.subject === q.subjectKey
    );

  });

}


/* ================================
   QUESTION PALETTE
================================ */

function renderPalette() {

  const host = $("questionPalette");

  host.innerHTML = "";

  questions.forEach((q, i) => {

    const btn = document.createElement("button");

    btn.className =
      "palette-number" +
      (answers[i] ? " answered" : "") +
      (review[i] ? " review" : "") +
      (i === currentIndex ? " current" : "");

    btn.textContent = i + 1;

    btn.title =
      `${q.subjectName} — Question ${i + 1}`;

    btn.addEventListener("click", () => {

      currentIndex = i;

      renderAll();

    });

    host.appendChild(btn);

  });

  const answered = Object.keys(answers).length;

  const marked = Object.keys(review)
    .filter(k => review[k]).length;

  $("paletteSummary").textContent =
    `Answered: ${answered} · Unanswered: ${questions.length - answered} · Marked for review: ${marked}`;

}


function renderAll() {

  renderQuestion();

  renderPalette();

}


/* ================================
   QUESTION CONTROLS
================================ */

function move(delta) {

  const next = currentIndex + delta;

  if (next >= 0 && next < questions.length) {

    currentIndex = next;

    renderAll();

  }

}


function clearAnswer() {

  delete answers[currentIndex];

  saveDraft();

  renderAll();

}


function toggleReview() {

  review[currentIndex] = !review[currentIndex];

  saveDraft();

  renderAll();

}


/* ================================
   EXAM TIMER
================================ */

function updateTimer() {

  const remaining = Math.max(0, endAt - Date.now());

  const seconds = Math.floor(remaining / 1000);

  const h = String(
    Math.floor(seconds / 3600)
  ).padStart(2, "0");

  const m = String(
    Math.floor((seconds % 3600) / 60)
  ).padStart(2, "0");

  const s = String(
    seconds % 60
  ).padStart(2, "0");

  $("timer").textContent = `${h}:${m}:${s}`;

  $("timer").parentElement.classList.toggle(
    "urgent",
    remaining <= 5 * 60000
  );

  if (remaining <= 0) {

    clearInterval(timerInterval);

    submitExam(true);

  }

}


/* ================================
   SUBMISSION DIALOG
================================ */

function openSubmitDialog() {

  const unanswered =
    questions.length - Object.keys(answers).length;

  $("submitSummary").textContent =
    `You have answered ${Object.keys(answers).length} of ${questions.length} questions. ${unanswered} question(s) are unanswered. Once submitted, you cannot return to this attempt.`;

  $("submitDialog").classList.remove("hidden");

}


function closeSubmitDialog() {

  $("submitDialog").classList.add("hidden");

}


/* ================================
   SUBMIT EXAM
================================ */

function submitExam(auto = false) {

  if (!started) return;

  clearInterval(timerInterval);

  const sections = {};

  config.subjects.forEach(([key, label]) => {

    const indices = questions
      .map((q, i) => q.subjectKey === key ? i : null)
      .filter(i => i !== null);

    let correct = 0;

    indices.forEach(i => {

      if (answers[i] === questions[i].answer) {
        correct++;
      }

    });

    sections[key] = {
      label,
      answered: indices.filter(i => answers[i]).length,
      questionCount: indices.length,
      correct
    };

  });

  const totalCorrect = questions.reduce(
    (sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0),
    0
  );

  const record = {

    id: `${examType}-${Date.now()}`,

    examType,

    title: config.title,

    candidate,

    submittedAt: new Date().toISOString(),

    questionCount: questions.length,

    answeredCount: Object.keys(answers).length,

    totalCorrect,

    sections,

    status: "completed",

    durationMinutes: config.durationMinutes

  };

  const records = JSON.parse(
    localStorage.getItem("haa_submissions") || "[]"
  );

  records.push(record);

  localStorage.setItem(
    "haa_submissions",
    JSON.stringify(records)
  );

  localStorage.setItem(
    "haa_latest_submission",
    JSON.stringify(record)
  );

  localStorage.setItem(
    `haa_attempt_${examType}_${candidate.phone.replace(/\D/g, "")}`,
    record.id
  );

  localStorage.removeItem("haa_exam_draft");

  sessionStorage.removeItem("haa_access_verified");

  sessionStorage.removeItem("haa_exam_type");

  window.location.href = "result.html";

}


/* ================================
   SAVE EXAM DRAFT
================================ */

function saveDraft() {

  localStorage.setItem(
    "haa_exam_draft",
    JSON.stringify({
      examType,
      candidate,
      answers,
      review,
      currentIndex,
      endAt
    })
  );

}


/* ================================
   HTML ESCAPE
================================ */

function escapeHtml(value) {

  return String(value).replace(
    /[&<>"']/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c])
  );

}

