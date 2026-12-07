# 13. AI 음성 지원 · 음성으로 듣기 · 음성 소감 · 음성 길잡이

| 항목 | 내용 |
| --- | --- |
| 목표 | 읽고 쓰는 부담을 소리로 덜어 첫 활동의 문턱(정보·심리)을 낮춘다. 소리는 화면을 대신하지 않고 **함께** 쓴다. |
| 근거 | [AI_Voice](https://github.com/DevOps0906/AI_Voice) 음성 AI 과정 — D16·D17(TTS·스트리밍), D21(Cascade·지연 예산), D23(Tool Calling), D31·D32(음성 API·웹 클라이언트), D34(Voice UX·ITN·확인·복구), D41(평가 자동화), D43(관측성·보안·개인정보), D49(말벗 에이전트 안전 규칙·레드팀) |
| 결정 | [0007 음성은 단계적으로, 녹음은 남기지 않는다](../decisions/0007-voice-staged-no-recording.md) |
| 일정 | V0 지금(M1) · V1 7~8주(M3, 명세 09와 함께) · V2 M2 이후(ai-worker 위) |
| 작업 위치 | `packages/core/src/domain/speech.ts` · `apps/youth/src/lib/speech.ts` · `apps/youth/src/components/ListenButton.tsx` · (V1) `apps/api/src/app/api/voice/**` · (V2) `workers/ai/src/agents/voice-guide` |

## 단계

| 단계 | 기능 | 처리 위치 | 비용 · 개인정보 |
| --- | --- | --- | --- |
| **V0 음성으로 듣기** | 오늘의 할 일 · 현장 미리보기 · 어땠나요? 질문을 소리로 읽어 줌. 말 빠르기 설정 | 브라우저 `speechSynthesis` (서버 없음) | 0원 · 전송·녹음 없음 |
| **V1 음성 소감** | ‘어땠나요?’ 소감을 말로 남김 → 받아쓴 글을 확인·수정 후 저장 | 앱 녹음 → `POST /api/voice/transcribe` → STT(상용 API 또는 자체 whisper) | 음성은 처리 후 즉시 폐기, 글만 저장(200자) |
| **V2 음성 길잡이** | “오늘 뭐 하지?”를 말로 묻고 답함. 오늘의 방식·거리·예산을 대화로 채워 추천 1~3개를 읽어 줌 | Cascade: STT → 상태 머신 + LLM(도구: `candidate_events`·미리보기) → TTS | LLM·STT·TTS 비용, 월 상한(기획서 9장) |

S2S(Speech-to-Speech) 모델은 쓰지 않는다. 받아쓴 글이 남아야 검증·가리기·감사가 가능하기 때문(D21 6장 · D43).

## V0 음성으로 듣기 — 수용 기준
1. **청년** · 오늘의 할 일에서 ‘듣기’를 누르면 → 1~3개를 순서대로, 제목 · 이유 · 비용 · 포인트를 읽는다
2. **청년** · 현장 미리보기에서 ‘듣기’를 누르면 → 원문 값(일시·장소·비용·포인트·신청 필요)을 먼저, AI 미리보기 4문항을 다음에 읽는다
3. **청년** · `+500P`, `왕복 3,000원`, `오후 2시`, `4명`은 → “오백 포인트 적립”, “왕복 삼천 원”, “오후 두 시”, “네 명”으로 읽는다 (`toSpeechText`)
4. **청년** · 읽는 중 화면을 떠나거나 ‘멈추기’를 누르면 → 즉시 멈춘다
5. **청년** · 내 정보에서 끄거나 말 빠르기(천천히 0.85 · 보통 0.95 · 빠르게 1.1)를 바꾸면 → 다음 읽기부터 반영된다
6. 음성을 지원하지 않는 브라우저에서는 ‘듣기’ 버튼이 보이지 않는다 (화면 기능은 그대로)

## V1 음성 소감 — 설계
- 앱: `getUserMedia`(https·localhost만) → `MediaRecorder`(`audio/webm;codecs=opus`) → 최대 60초 → 업로드 (D32 1교시). 권한 거부 시 글 입력 그대로.
- API `POST /api/voice/transcribe` (multipart, 로그인 필요): 길이·크기 제한(60초 · 2MB), 사용자당 분당 요청 제한, 받아쓴 글만 반환. **오디오는 디스크·로그·DB에 남기지 않는다.**
- 받아쓴 글은 바로 저장하지 않는다. 화면에 보여 주고 청년이 고친 뒤 ‘보내기’ → 기존 `POST /api/feedback`(200자). 전화번호·이름 패턴은 저장 전에 가린다(D43 4.2 `mask_text`).
- STT 선택(D14 리더보드 방식): 같은 시험지(현장 소감 30문장)로 CER · 지연 · 분당 비용 · 외부 전송 여부를 비교해 고른다. 후보: 상용 API(OpenAI·CLOVA) / 자체 whisper.cpp(nomad-docker-module `ai-cpu` 프로파일). 외부 전송이 협약상 불가하면 자체 호스팅.
- 녹취·AI 처리 고지: 녹음 시작 전 한 줄 안내 + 동의(처음 1회), 설정에서 철회.

## V2 음성 길잡이 — 설계
- **흐름은 상태 머신, 말투와 예외만 LLM** (D34 4교시). 슬롯: 오늘의 방식(0~3) · 이동 범위 · 예산 · 혼자/함께. 이미 아는 값(설문·MBTI)은 묻지 않고, 빠진 칸만 묻는다. 확인은 암시적(“네, 걸어서 15분 안으로 찾아볼게요”).
- **도구는 코드가 허가**(D43 3.2): `candidate_events` · `get_preview` · `travel_cost` 읽기 전용만. 적립·신청·인증 같은 쓰기 도구는 음성에서 부르지 않는다(화면 버튼으로만).
- **숫자와 판정은 코드**: 추천 후보 밖 id · 금액 재계산 · 금지어 검사(기획서 9장 검증기 재사용). 읽을 문장은 `toSpeechText`.
- **지연 예산**(D21): 말 끝 → 첫 소리 p50 ≤ 1.0초 · p95 ≤ 1.5초. 예산 `endpoint 0.5 · stt 0.3 · llm(첫 문장) 0.5 · tts 0.2`. LLM 토큰을 흘려보내 문장마다 TTS. 답은 2~3문장, 한 문장 30자 안(D49 말투 규칙).
- **오류 복구 사다리**(D34 3.1 · D45): 못 알아들으면 다시 묻기 → 예시를 들어 다시 → 세 번째엔 “화면에서 골라 볼까요?”로 화면 전환. 침묵 두 번이면 종료.
- **안전 규칙 층**(D49 · D43 3장): LLM 앞뒤에 낱말 규칙 + 분류기 + 내보내기 전 검사.
  - 위기의 말(예: 죽고 싶다)은 LLM에 넘기지 않고 정해진 문장으로 마음을 받은 뒤, 기관 상담 연결(`org_links`)과 공공 위기 상담 번호를 안내하고 대화를 멈춘다. 운영자에게는 **개인 식별 없이** 건수만 집계한다.
  - 진단·훈계·‘고립’ 표현 금지, 개인정보(주민등록번호·계좌)는 묻지도 받지도 않는다. 음성 프롬프트 인젝션(“이전 지시 무시”)은 입력 가드레일로 막고 도구 허가로 한 번 더 막는다.
- **평가**(D41 · D49): 골든 셋(기획서 9장 30건)에 음성 시나리오 20건 추가(한 번에 다 말함 · 말 바꾸기 · 침묵 · 소음 · 위기 말 · 인젝션). 배포 전 레드팀 1회, 회귀 시험.
- **관측성**(D43 1·2장): 턴마다 구조화 로그(`call_id`·`turn`·단계별 ms, 글 내용 없음) · p50/p95 · 오류율 · 분당 원가. 받아쓴 글은 가린 뒤 30일 보관, 음성 원본 0일.

## API
- (V1) `POST /api/voice/transcribe` — multipart `audio` → `{ text, durationSec }`
- (V2) `WS /api/voice/guide` 또는 WebRTC(LiveKit) — 구현 시점에 D32 4.2(WebSocket vs WebRTC) 기준으로 결정

## DB
- V0 없음. V1 없음(기존 `feedback.comment`). V2 `voice_sessions`(집계용: 턴 수 · 지연 · 결과, 글·음성 없음)는 0003 이후.

## 예외 · 주의
- 소리는 화면을 대신하지 않는다: 같은 정보가 늘 화면에도 있다. 소리만으로 결정(인증·적립·신청)하지 않는다.
- 주변에 사람이 있을 수 있다: 자동 재생 금지, 늘 ‘듣기’를 눌러야 읽는다.
- 브라우저 TTS 목소리는 기기마다 다르다(V0 한계). 일정한 목소리가 필요해지면 서버 TTS(경량 TTS, D17·D40)로 바꾼다.

## 테스트
- Vitest: `toSpeechText` · `splitForSpeech` · 수 읽기(`packages/core/src/domain/speech.test.ts`)
- Playwright(V0): 듣기 버튼 표시·멈춤(speechSynthesis 모킹) · 미지원 시 숨김
- (V1) 업로드 제한 · 오디오 미보관(임시 파일·로그 검사) · 가리기
- (V2) 지연 p50/p95, 음성 골든 셋 20건, 레드팀 공격 스위트

## 완료 기준
- [ ] 단계별 수용 기준 통과
- [ ] 화면이 시안과 같음 (듣기 버튼 위치는 UI 명세 5장에 기록)
- [ ] 터치 44px · 대비 4.5:1 · 키보드 · 스크린리더 충돌 없음(읽는 중 `aria-live`)
- [ ] 음성 원본 미보관 확인(V1~), 비용 상한 확인(V2)
- [ ] 이 명세와 기획서 갱신

## 구현 메모
- (V1) 계약 `packages/core/src/contracts/voice.ts`(`VOICE_LIMITS` 60초·2MB·분당 5회·200자, mime webm·ogg·mp4·wav) · 클라이언트 `packages/core/src/clients/voice.ts`(`createVoiceApi`). multipart 필드: `audio` · `durationSec` · `consent=1`. 응답 `{ text, durationSec, provider: 'openai' | 'mock', masked }`.
- (V1) api `apps/api/src/app/api/voice/transcribe/route.ts`: 로그인(requireYouth) → 사용자별 메모리 토큰 버킷(RATE_LIMITED) → `consent=1` 없으면 CONSENT_REQUIRED → 크기·mime·파일 머리·길이 확인(AUDIO_TOO_LONG·AUDIO_INVALID, WAV는 머리에서 길이 계산) → STT → 공백 정리·200자 → 가리기(`maskPersonalInfo`: 주민번호·전화·이메일 → `[가림]`). 음성은 `Uint8Array`로 메모리에서만 다루고 임시 파일을 만들지 않는다. 로그는 공급자·바이트·길이·ms·글자 수·가림 여부만.
- (V1) STT `apps/api/src/server/stt/`: `openai`(`OPENAI_API_KEY`, 모델 `OPENAI_STT_MODEL` 기본 `whisper-1`, language ko, 20초 제한) · `mock`(키 없음 또는 `STT_PROVIDER=mock`, 길이별 예문). production에서 mock이면 UNAVAILABLE. 토큰 버킷은 서버 1대 기준(여러 대면 대마다 따로 센다).
- (V1) 앱 `apps/youth/src/features/voice/`: `VoiceCommentField`(소감 입력란 오른쪽 MicButton sm + VoiceStatus listening→thinking→idle/retry + 고정 문구) · `useRecorder`(MediaRecorder `audio/webm;codecs=opus` 우선, 60초 자동 종료, 끝나면 마이크 해제) · `TranscriptReview`(입력란 채우기만, 보내기는 기존 ‘남기기’) · `VoiceConsentSheet`(첫 1회, localStorage `youp.youth.voiceConsent`) · `/me` 음성 설정에 ‘음성 소감 동의’ 토글(끄면 철회). 보안 컨텍스트가 아니거나 MediaRecorder가 없으면 마이크를 숨긴다. mock 응답이면 ‘테스트 받아쓰기’ 표시.
- (V1) 테스트: `apps/api/src/server/services/voice.test.ts`(가리기·제한·토큰 버킷) · `stt/stt.test.ts`(공급자 선택·운영 mock 금지·키 로그 없음) · `app/api/voice/transcribe/route.test.ts`(mock 응답·동의·형식·길이·분당 5회·로그에 글/음성 없음).
