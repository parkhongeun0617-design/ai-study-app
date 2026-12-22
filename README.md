# 공부 노트 → AI 퀴즈

공부한 내용을 붙여 넣으면 AI(Groq)가 4지선다 문항 3~5개를 만들어 주고, 만든 문항을 과목별 학습 기록으로 저장·조회·삭제할 수 있는 앱입니다.

## 기능
- **AI 퀴즈**: 과목, 공부 내용(1,000자 이내), 문항 수(3~5)를 입력하면 문항을 생성합니다.
- **나의 학습 기록**: 생성한 문항을 저장하고, 과목별로 최신순 조회·삭제합니다.

## 구조
- `public/`: 화면(HTML·CSS·JS)
- `api/generate.js`: AI 문항 생성 서버 함수
- `api/records.js`: 학습 기록 저장·조회·삭제 서버 함수 (Supabase)
- `docs/`: 스펙과 API 명세
- `server.js`: 로컬 실행용 서버

## 로컬 실행
1. 프로젝트 폴더에 `.env.local`을 만들고 아래 이름으로 값을 넣습니다. (값은 저장소에 올리지 않습니다)
   - `GROQ_API_KEY`, `GROQ_MODEL`, `SUPABASE_URL`, `SUPABASE_KEY`
2. `node server.js` 실행 후 http://localhost:3001 에 접속합니다.

## 배포 (Vercel)
- GitHub 저장소와 연결되어 `main`에 푸시하면 자동으로 다시 배포됩니다.
- `vercel.json`으로 `public/`을 화면으로, `api/`를 서버 함수로 배포합니다.
- 환경변수 `GROQ_API_KEY`, `GROQ_MODEL`, `SUPABASE_URL`, `SUPABASE_KEY`는 Vercel 프로젝트 설정에만 등록합니다.

## 주의
- 실습 데이터에는 개인정보를 넣지 않습니다.
- 노트 내용은 AI 서비스(Groq)로 전송됩니다.
