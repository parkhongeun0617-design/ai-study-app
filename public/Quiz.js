const MAX_NOTE_LENGTH = 1000;
const MIN_QUESTION_COUNT = 3;
const MAX_QUESTION_COUNT = 5;
const CHOICE_COUNT = 4;

const subjectEl = document.getElementById("subject");
const noteEl = document.getElementById("note");
const countEl = document.getElementById("count");
const noteCountEl = document.getElementById("note-count");
const subjectErrorEl = document.getElementById("subject-error");
const noteErrorEl = document.getElementById("note-error");
const countErrorEl = document.getElementById("count-error");
const submitBtn = document.getElementById("submit");
const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const saveBtn = document.getElementById("save-records");
const saveStatusEl = document.getElementById("save-status");

const CIRCLED_NUMBERS = ["①", "②", "③", "④"];
let generatedQuestions = [];
let generatedSubject = "";

function updateNoteCount() {
  noteCountEl.textContent = `${noteEl.value.length} / ${MAX_NOTE_LENGTH}자`;
}

function showError(el, message) {
  el.textContent = message;
  el.hidden = !message;
}

function validate(subject, note, count) {
  const errors = {};
  if (!subject) {
    errors.subject = "과목을 선택해 주세요.";
  }
  if (!note) {
    errors.note = "공부한 내용을 입력해 주세요.";
  } else if (note.length > MAX_NOTE_LENGTH) {
    errors.note = `공부한 내용은 ${MAX_NOTE_LENGTH}자를 넘을 수 없어요.`;
  }
  if (
    !Number.isInteger(count) ||
    count < MIN_QUESTION_COUNT ||
    count > MAX_QUESTION_COUNT
  ) {
    errors.count = `문항 수는 ${MIN_QUESTION_COUNT}~${MAX_QUESTION_COUNT}개 사이로 선택해 주세요.`;
  }
  return errors;
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  if (isLoading) statusEl.textContent = "생성 중...";
}

function isValidQuestion(q) {
  return (
    q !== null &&
    typeof q === "object" &&
    typeof q.question === "string" &&
    q.question.trim() !== "" &&
    Array.isArray(q.choices) &&
    q.choices.length === CHOICE_COUNT &&
    q.choices.every((choice) => typeof choice === "string") &&
    typeof q.answer === "string" &&
    q.choices.includes(q.answer) &&
    typeof q.explanation === "string"
  );
}

function createQuestionCard(q, index) {
  const card = document.createElement("article");
  card.className = "question-card";

  const title = document.createElement("h3");
  title.textContent = `${index + 1}. ${q.question}`;
  card.append(title);

  const optionList = document.createElement("ul");
  optionList.className = "option-list";
  q.choices.forEach((option, i) => {
    const item = document.createElement("li");
    item.textContent = `${CIRCLED_NUMBERS[i] || `(${i + 1})`} ${option}`;
    optionList.append(item);
  });
  card.append(optionList);

  const answerBox = document.createElement("div");
  answerBox.className = "answer-box";
  answerBox.hidden = true;
  const answerText = document.createElement("p");
  answerText.textContent = `정답: ${q.answer}`;
  const explanationText = document.createElement("p");
  explanationText.textContent = `해설: ${q.explanation}`;
  answerBox.append(answerText, explanationText);

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "btn-toggle";
  toggleBtn.textContent = "정답·해설 보기";
  toggleBtn.addEventListener("click", () => {
    answerBox.hidden = !answerBox.hidden;
    toggleBtn.textContent = answerBox.hidden ? "정답·해설 보기" : "정답·해설 숨기기";
  });

  card.append(toggleBtn, answerBox);
  return card;
}

function renderResults(questions) {
  resultEl.replaceChildren(...questions.map(createQuestionCard));
}

function showRequestError(message) {
  statusEl.textContent = message || "문항을 만들지 못했어요. 잠시 후 다시 시도해 주세요.";
}

subjectEl.addEventListener("change", () => showError(subjectErrorEl, ""));

noteEl.addEventListener("input", () => {
  updateNoteCount();
  if (noteEl.value.trim()) showError(noteErrorEl, "");
});

countEl.addEventListener("input", () => showError(countErrorEl, ""));

submitBtn.addEventListener("click", async () => {
  const subject = subjectEl.value;
  const note = noteEl.value.trim();
  const count = Number(countEl.value);

  const errors = validate(subject, note, count);
  showError(subjectErrorEl, errors.subject || "");
  showError(noteErrorEl, errors.note || "");
  showError(countErrorEl, errors.count || "");
  if (Object.keys(errors).length > 0) return;

  resultEl.replaceChildren();
  saveBtn.hidden = true;
  saveBtn.disabled = false;
  saveBtn.textContent = "기록에 저장";
  saveStatusEl.textContent = "";
  generatedQuestions = [];
  generatedSubject = "";
  setLoading(true);

  try {
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, note, count }),
    });
    const data = await response.json();

    if (!response.ok) {
      showRequestError(data.error);
      return;
    }

    if (
      !Array.isArray(data.questions) ||
      data.questions.length !== count ||
      data.questions.length < MIN_QUESTION_COUNT ||
      data.questions.length > MAX_QUESTION_COUNT ||
      !data.questions.every(isValidQuestion)
    ) {
      showRequestError();
      return;
    }

    generatedQuestions = data.questions;
    generatedSubject = subject;
    renderResults(data.questions);
    saveBtn.hidden = false;
    statusEl.textContent = "문항을 만들었어요.";
  } catch {
    showRequestError();
  } finally {
    setLoading(false);
  }
});

saveBtn.addEventListener("click", async () => {
  if (generatedQuestions.length === 0) return;

  saveBtn.disabled = true;
  saveStatusEl.textContent = "기록을 저장하는 중...";
  try {
    const response = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject: generatedSubject,
        questions: generatedQuestions,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      saveStatusEl.textContent = data.error || "기록을 저장하지 못했어요. 다시 시도해 주세요.";
      saveBtn.disabled = false;
      return;
    }

    saveStatusEl.textContent = "문항을 학습 기록에 저장했어요.";
    saveBtn.textContent = "저장 완료";
  } catch {
    saveStatusEl.textContent = "기록을 저장하지 못했어요. 다시 시도해 주세요.";
    saveBtn.disabled = false;
  }
});

updateNoteCount();
