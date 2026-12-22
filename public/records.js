const CHOICE_COUNT = 4;
const CIRCLED_NUMBERS = ["①", "②", "③", "④"];

const subjectEl = document.getElementById("subject");
const recordsEl = document.getElementById("records");
const statusEl = document.getElementById("records-status");
let requestSequence = 0;

function showMessage(message) {
  const paragraph = document.createElement("p");
  paragraph.className = "empty-message";
  paragraph.textContent = message;
  recordsEl.replaceChildren(paragraph);
}

function formatCreatedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR");
}

function createRecordCard(record) {
  const card = document.createElement("article");
  card.className = "question-card";

  const title = document.createElement("h3");
  title.textContent = record.question;

  const meta = document.createElement("p");
  meta.className = "record-meta";
  meta.textContent = `만든 날짜: ${formatCreatedAt(record.created_at)}`;

  const optionList = document.createElement("ul");
  optionList.className = "option-list";
  record.choices.forEach((choice, index) => {
    const item = document.createElement("li");
    item.textContent = `${CIRCLED_NUMBERS[index] || `(${index + 1})`} ${choice}`;
    optionList.append(item);
  });

  const answer = document.createElement("p");
  answer.textContent = `정답: ${record.answer}`;

  const explanation = document.createElement("p");
  explanation.textContent = `해설: ${record.explanation}`;

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "btn-delete";
  deleteButton.textContent = "삭제";
  deleteButton.addEventListener("click", () => deleteRecord(record.id, deleteButton));

  card.append(title, meta, optionList, answer, explanation, deleteButton);
  return card;
}

function isValidRecord(record) {
  return (
    record !== null &&
    typeof record === "object" &&
    (typeof record.id === "string" || Number.isInteger(record.id)) &&
    typeof record.question === "string" &&
    typeof record.created_at === "string" &&
    Array.isArray(record.choices) &&
    record.choices.length === CHOICE_COUNT &&
    record.choices.every((choice) => typeof choice === "string") &&
    typeof record.answer === "string" &&
    typeof record.explanation === "string"
  );
}

async function loadRecords() {
  const sequence = ++requestSequence;
  const subject = subjectEl.value;
  statusEl.textContent = "";

  if (!subject) {
    showMessage("과목을 선택하면 문항이 보여요.");
    return;
  }

  showMessage("기록을 불러오는 중...");
  try {
    const response = await fetch(`/api/records?subject=${encodeURIComponent(subject)}`);
    const data = await response.json();
    if (sequence !== requestSequence) return;
    if (!response.ok) {
      statusEl.textContent = data.error || "기록을 불러오지 못했어요.";
      showMessage("기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }
    if (!Array.isArray(data.records) || !data.records.every(isValidRecord)) {
      statusEl.textContent = "기록 응답 형식이 올바르지 않아요.";
      showMessage("기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      return;
    }

    if (data.records.length === 0) {
      showMessage("이 과목에 남아 있는 문항이 없습니다.");
      return;
    }
    recordsEl.replaceChildren(...data.records.map(createRecordCard));
  } catch {
    if (sequence !== requestSequence) return;
    statusEl.textContent = "기록을 불러오지 못했어요. 연결을 확인해 주세요.";
    showMessage("기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}

async function deleteRecord(id, button) {
  button.disabled = true;
  statusEl.textContent = "기록을 삭제하는 중...";
  try {
    const response = await fetch(`/api/records?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await response.json();
    if (!response.ok) {
      statusEl.textContent = data.error || "기록을 삭제하지 못했어요.";
      button.disabled = false;
      return;
    }
    await loadRecords();
  } catch {
    statusEl.textContent = "기록을 삭제하지 못했어요. 연결을 확인해 주세요.";
    button.disabled = false;
  }
}

subjectEl.addEventListener("change", loadRecords);
loadRecords();
