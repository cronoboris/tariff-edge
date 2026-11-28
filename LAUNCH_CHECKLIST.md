# TariffEdge 1호기 실전 런칭 체크리스트 (사용자 직접 클릭 항목만 남김)

코드·테스트(7/7 통과)·OpenAPI 3.1·Docker·Apify 스키마·GitHub 원격 저장소 푸시까지 모두 완료되었습니다.
로컬 테스트 서버는 현재 `http://localhost:3000` 에서 실행 중입니다.

아래 **외부 플랫폼 로그인 및 정산 연결 3단계(약 10~15분, 비용 $0)**만 완료하면 3개 자동화 수익 채널이 동시에 가동됩니다.

---

## Step 1. Apify Store 배포 (가장 빠른 첫 달러 — Pay-Per-Event + MCP)
*(로컬 CLI 설치 없이 GitHub 직연동으로 3분 컷)*
1. [https://apify.com](https://apify.com) 가입 → **Settings → Monetization**에서 **Wise 또는 PayPal** 정산 계좌 연결
2. Apify Console → **Actors → Create new → Link Git repository** 클릭 후 아래 주소 입력:
   - Repository URL: `https://github.com/cronoboris/tariff-edge`
   - Branch: `main` → **Build** 클릭 (`.actor/actor.json`과 `Dockerfile` 자동 인식)
3. 빌드 완료 후 **Publication / Monetization** 탭:
   - **Make Public** 활성화
   - Pricing Model: **Pay per event** 선택 후 이벤트 4개 등록 (`.actor/pay_per_event.json` 기준):
     - `tariff-lookup`: `$0.005`
     - `landed-cost-simulation`: `$0.015`
     - `sourcing-arbitrage-analysis`: `$0.03`
     - `batch-sku-audit-item`: `$0.01`

---

## Step 2. 무료 웹·REST·MCP 서버 1-Click 배포 (Render.com)
1. 아래 1-Click Blueprint 링크를 열고 GitHub로 로그인 → **Apply** 클릭 (`render.yaml` 자동 배포, 무료 티어):
   - https://render.com/deploy?repo=https://github.com/cronoboris/tariff-edge
2. 배포 완료된 HTTPS URL 확인 (예: `https://tariff-edge.onrender.com`):
   - Render 환경변수 `PUBLIC_BASE_URL`에 배포 URL 입력
   - Google Search Console에 `https://<배포URL>/sitemap.xml` 제출 (36개 핵심 HS 코드 SEO 페이지 자동 색인 시작)

---

## Step 3. RapidAPI & 직접 구독 자동 과금 연결
1. [https://rapidapi.com/studio](https://rapidapi.com/studio) → **Add API → Import OpenAPI Spec** → 이 폴더의 `openapi.json` 업로드 (4개 엔드포인트 자동 생성)
2. Base URL에 Step 2에서 받은 Render HTTPS URL 입력 → RapidAPI **Proxy Secret** 복사 후 Render 환경변수 `RAPIDAPI_PROXY_SECRET`에 붙여넣기
3. RapidAPI 요금제 설정:
   - Basic: Free (50 req/mo)
   - Pro: `$49/mo` (5,000 req/mo)
   - Ultra: `$199/mo` (30,000 req/mo)
   - Mega: `$499/mo` (250,000 req/mo)
4. (선택) LemonSqueezy / Paddle / Stripe 결제 링크 생성 후 Webhook URL을 `https://<배포URL>/webhooks/billing` (`x-webhook-secret` 헤더 = Render `WEBHOOK_SECRET`)으로 연결하면 결제 즉시 고객용 API 키가 자동 발급됩니다.
