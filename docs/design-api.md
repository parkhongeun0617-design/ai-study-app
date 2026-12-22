# 서버 함수 명세 · 공부 노트 → AI 퀴즈

`docs/spec.md`의 기능 1(AI 처리 포함)을 따른다.

## 함수
- 이름: `generateQuiz`
- 호출 경로: 브라우저 → 서버 엔드포인트(`POST /api/generate`) → `generateQuiz`
- 위치: 서버 코드만 (브라우저 코드에서 직접 호출하지 않는다)
- 구현: [api/generate.js](/c:/Users/유아122-00/Desktop/ai-study-app/api/generate.js)

## 입력
| 필드 | 타입 | 규칙 |
|------|------|------|
| `subject` | string | 필수. 과목명 |
| `note` | string | 필수. 앞뒤 공백 제거 후 1자 이상, 1,000자 이하 |
| `count` | integer | 필수. 3 이상 5 이하 |

입력이 규칙에 맞지 않으면 AI를 호출하지 않고 `400`과 안내 문구를 돌려준다.

## 출력 (성공)
```json
{
  "questions": [
    {
      "question": "문제 내용",
      "choices": ["보기1", "보기2", "보기3", "보기4"],
      "answer": "정답 (choices 중 하나와 같은 문자열)",
      "explanation": "해설"
    }
  ]
}
```
- `questions`의 길이는 `count`와 같아야 한다.
- 각 문항의 `choices`는 정확히 4개이고, `answer`는 `choices` 안에 있어야 한다.

## 출력 (실패)
```json
{ "error": "문항을 만들지 못했어요. 잠시 후 다시 시도해 주세요." }
```

## AI 호출
- 공급자: Groq (OpenAI 호환 Chat Completions API)
- 요청 내용: 과목, 공부 내용, 문항 수, 위 출력 형식(JSON)을 프롬프트로 전달
- 응답 형식: JSON 모드 사용
- 환경변수
  - `GROQ_API_KEY`: Groq API 키
  - `GROQ_MODEL`: 사용할 모델 이름
- 환경변수 값은 코드에 적지 않고 서버 환경에서 읽는다.

## 실패 처리
1. AI 응답을 JSON으로 파싱하고, 구조를 검사한다.
   - JSON 형식이 틀림
   - `questions` 길이가 `count`와 다름
   - 문항의 `choices`가 4개가 아님
   - `answer`가 `choices`에 없음
2. 위 검사에 하나라도 걸리면 **한 번만** 다시 요청한다.
3. 두 번째에도 실패하면 실패 출력(`error`)을 돌려준다. 부분 결과는 돌려주지 않는다.
4. AI 호출 자체가 실패(네트워크 오류, 인증 오류 등)하면 재시도 없이 실패 출력을 돌려주고, 서버 로그에만 원인을 남긴다.

## 보안
- API 키는 서버 환경변수 `GROQ_API_KEY`에서만 읽는다.
- 브라우저 코드(`public/`)에 API 키를 넣지 않는다. Groq API는 서버에서만 호출한다.
- 응답과 로그에 API 키를 포함하지 않는다.

## 저장
이 함수는 저장하지 않는다. 저장은 별도 기능(나의 학습 기록)에서 다룬다.

## 학습 기록 API
- 위치: `api/records.js` (서버 전용)
- 경로: `/api/records`
- Supabase 접속 정보는 서버 환경변수 `SUPABASE_URL`, `SUPABASE_KEY`에서 읽는다. 값은 코드나 브라우저에 넣지 않는다.
- RLS가 켜져 있고 정책이 없으므로, `SUPABASE_KEY`에는 RLS를 우회하는 서버 전용 Secret/service-role 권한이 필요하다. 키는 서버에만 보관한다.
- 로그인은 구현하지 않으므로 이 API는 인증되지 않은 호출에도 열려 있다. 인터넷에 공개 배포하기 전에는 접근 통제를 추가해야 한다.

### 저장 (`POST`)
- 요청 본문: `{ "subject": "과학", "questions": [...] }`
- 한 번의 요청으로 문항 묶음을 `study_items`에 저장한다. 문항은 3~5개이며 각 문항은 문제, 보기 4개, 정답, 해설을 포함한다.
- 성공 응답: `{ "records": [...] }`

### 과목별 조회 (`GET`)
- 쿼리: `?subject=과학`
- 선택한 과목의 문항만 `created_at` 내림차순으로 돌려준다.
- 성공 응답: `{ "records": [...] }`

### 삭제 (`DELETE`)
- 쿼리: `?id=<기록 ID>`
- 지정한 문항 기록만 삭제한다. 성공 응답은 `{ "deleted": true }`이다.
- 기록이 없으면 `404`, 잘못된 요청은 `400`, Supabase 작업 실패는 안내 문구와 함께 오류 상태를 반환한다.
