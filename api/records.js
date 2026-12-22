const TABLE_URL = "/rest/v1/study_items";
const MIN_QUESTION_COUNT = 3;
const MAX_QUESTION_COUNT = 5;
const CHOICE_COUNT = 4;
const ERROR_MESSAGE = "학습 기록을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  }

  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
  }
  return raw ? JSON.parse(raw) : {};
}

function isValidQuestion(question) {
  return (
    question !== null &&
    typeof question === "object" &&
    typeof question.question === "string" &&
    question.question.trim() !== "" &&
    Array.isArray(question.choices) &&
    question.choices.length === CHOICE_COUNT &&
    question.choices.every((choice) => typeof choice === "string" && choice.trim() !== "") &&
    typeof question.answer === "string" &&
    question.choices.includes(question.answer) &&
    typeof question.explanation === "string"
  );
}

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  if (!url || !key) return null;

  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost") {
      return null;
    }
    return { baseUrl: parsedUrl.toString().replace(/\/$/, ""), key };
  } catch {
    return null;
  }
}

async function supabaseRequest(config, path, options = {}) {
  const headers = {
    apikey: config.key,
    "Content-Type": "application/json",
    ...options.headers,
  };
  if (!config.key.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${config.key}`;
  }

  const response = await fetch(`${config.baseUrl}${TABLE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    console.error(`Supabase 기록 요청 실패: HTTP ${response.status}`);
    return { error: true };
  }

  const text = await response.text();
  if (!text) return { data: [] };

  try {
    return { data: JSON.parse(text) };
  } catch {
    console.error("Supabase 기록 응답을 JSON으로 읽지 못했습니다.");
    return { error: true };
  }
}

module.exports = async function recordsHandler(req, res) {
  const config = getSupabaseConfig();
  if (!config) {
    console.error("SUPABASE_URL 또는 SUPABASE_KEY 환경변수가 올바르게 설정되지 않았습니다.");
    return send(res, 500, { error: ERROR_MESSAGE });
  }

  if (req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      return send(res, 400, { error: "요청 형식이 올바르지 않아요." });
    }

    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const questions = body?.questions;
    if (
      !subject ||
      !Array.isArray(questions) ||
      questions.length < MIN_QUESTION_COUNT ||
      questions.length > MAX_QUESTION_COUNT ||
      !questions.every(isValidQuestion)
    ) {
      return send(res, 400, { error: "저장할 문항 정보가 올바르지 않아요." });
    }

    const rows = questions.map(({ question, choices, answer, explanation }) => ({
      subject,
      question,
      choices,
      answer,
      explanation,
    }));

    try {
      const result = await supabaseRequest(config, "", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(rows),
      });
      if (result.error) return send(res, 502, { error: ERROR_MESSAGE });
      return send(res, 201, { records: result.data });
    } catch {
      console.error("Supabase 기록 저장 요청 중 네트워크 오류가 발생했습니다.");
      return send(res, 502, { error: ERROR_MESSAGE });
    }
  }

  if (req.method === "GET") {
    const subject = new URL(req.url, "http://localhost").searchParams.get("subject")?.trim();
    if (!subject) {
      return send(res, 400, { error: "과목을 선택해 주세요." });
    }

    const query = new URLSearchParams({
      select: "id,subject,question,choices,answer,explanation,created_at",
      subject: `eq.${subject}`,
      order: "created_at.desc,id.desc",
    });

    try {
      const result = await supabaseRequest(config, `?${query}`);
      if (result.error) return send(res, 502, { error: ERROR_MESSAGE });
      return send(res, 200, { records: result.data });
    } catch {
      console.error("Supabase 기록 조회 요청 중 네트워크 오류가 발생했습니다.");
      return send(res, 502, { error: ERROR_MESSAGE });
    }
  }

  if (req.method === "DELETE") {
    const id = new URL(req.url, "http://localhost").searchParams.get("id");
    if (!id || !/^[1-9]\d*$/.test(id)) {
      return send(res, 400, { error: "삭제할 기록을 확인할 수 없어요." });
    }

    const query = new URLSearchParams({ id: `eq.${id}`, select: "id" });
    try {
      const result = await supabaseRequest(config, `?${query}`, {
        method: "DELETE",
        headers: { Prefer: "return=representation" },
      });
      if (result.error) return send(res, 502, { error: ERROR_MESSAGE });
      if (!Array.isArray(result.data) || result.data.length === 0) {
        return send(res, 404, { error: "이미 삭제되었거나 기록을 찾을 수 없어요." });
      }
      return send(res, 200, { deleted: true });
    } catch {
      console.error("Supabase 기록 삭제 요청 중 네트워크 오류가 발생했습니다.");
      return send(res, 502, { error: ERROR_MESSAGE });
    }
  }

  res.setHeader("Allow", "GET, POST, DELETE");
  return send(res, 405, { error: "지원하지 않는 요청입니다." });
};
