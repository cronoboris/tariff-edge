# TariffEdge 무료 임베드 위젯 초기 확산용 글 모음 (AI 티 제거 · 네이티브 엔지니어 톤)

> **원칙**: 과장된 형용사(revolutionary, game-changing), 이모지 남발, 뻔한 불릿 나열을 100% 제거했습니다.
> 레딧·해커뉴스에서 가장 반응이 좋은 **"짧고 담백하게 뭘 만들었고 어떤 한계가 있는지 사실만 말하는 개발자 톤"**으로 작성했습니다.
> *(Render 배포 후 `https://tariff-edge.onrender.com` 부분만 실제 주소 예: `https://tariff-edge.onrender.com`으로 바꿔 복사·게시하세요.)*

---

## 1. Hacker News (`Show HN`) — 개발자·창업자 트래픽 최고
- **Title**:
  ```
  Show HN: Free 1-line embeddable US/UK/EU import duty & landed-cost widget
  ```
- **Body**:
  ```
  I got tired of seeing static or paywalled customs calculators ($50+/mo just to embed a basic widget), so I built a lightweight Shadow DOM widget backed directly by the official USITC HTS, UK HMRC Trade Tariff, and EU TARIC (XI) APIs.

  Live configurator: https://tariff-edge.onrender.com/widget

  You pick a default HS code/destination/theme, copy one <script> line, and drop it into WordPress, Shopify, Webflow, or plain HTML. No signup needed for the free tier.

  What it handles:
  - Live base MFN rates and FTA matches (e.g. KORUS, USMCA) across US, UK, and EU
  - FOB vs CIF valuation differences, US MPF fee waivers, and UK/EU import VAT
  - Optional quote lead-capture form if a freight forwarder or customs broker wants to route shipment inquiries to a webhook

  Known limitations: USITC's public API only returns base Column 1/2 rates and footnotes, so China Section 301 surcharges are surfaced as advisory flags rather than binding rulings. Always confirm edge cases with a licensed broker.

  Feedback or bug reports welcome.
  ```
- *(한국어 뜻 요약: 유료/정적 관세 계산기가 답답해서 미국 USITC·영국 HMRC·EU TARIC 공식 API를 직결한 무료 1줄 임베드 위젯을 만들었다. 가입 없이 코드 1줄만 복붙하면 되고, 포워더용 견적 폼도 옵션으로 켤 수 있다. 단, 중국 Section 301은 공식 API 한계상 참고 경고로 표시하니 통관사 최종 확인이 필요하다. 피드백 환영.)*

---

## 2. Reddit (`r/logistics` 또는 `r/SupplyChain` / `r/ecommerce`)
- **Title**:
  ```
  Built a free embeddable US/UK/EU import duty & landed-cost calculator widget (no signup)
  ```
- **Body**:
  ```
  Sharing a small tool I put together in case any freight forwarders, customs brokers, or cross-border store owners want a live duty calculator on their own site without paying $50-100/mo or hardcoding rates.

  Configurator / demo: https://tariff-edge.onrender.com/widget

  It pulls live rates straight from USITC (US), HMRC (UK), and TARIC (EU), handles US MPF + UK/EU VAT, and runs inside a Shadow DOM so it won't mess up your site's CSS. You can also toggle on a basic quote-request field that forwards shipment details (HS code, origin, FOB value) to a Zapier/Make/Slack webhook.

  Free to embed as-is (just keeps a small attribution link at the bottom). Note that China Section 301 / Chapter 99 surcharges show up as advisory warnings rather than exact binding quotes, so treat it as an estimator rather than legal customs advice.

  Happy to add other countries or fix any HS code edge cases if people find it useful.
  ```
- *(한국어 뜻 요약: 월 50~100달러 내거나 수동 입력 없이 자기 사이트에 붙일 수 있는 무료 실시간 미국/영국/EU 관세 계산기 위젯을 만들어 공유한다. CSS가 안 깨지고, 원하면 견적 요청을 Zapier/Slack 웹훅으로 받을 수 있다. 무료 버전은 하단에 작은 출처 링크만 남는다. 필요한 국가나 오류 있으면 알려달라.)*

---

## 3. 중소 포워더 / 관세사 대상 4줄 안내 이메일 (답장률 최상 포맷)
- **Subject**:
  ```
  Free live duty calculator widget for {{company_name}}'s site
  ```
- **Body**:
  ```
  Hi {{first_name}},

  I noticed {{company_name}} handles international freight/customs, so I wanted to share a free 1-line calculator widget I built that pulls live US (USITC), UK (HMRC), and EU (TARIC) duty rates + landed cost.

  You can preview it and grab the embed snippet here (no signup): https://tariff-edge.onrender.com/widget
  It also has a built-in "Request Quote" toggle that sends the visitor's HS code, origin, and FOB value straight to your team's webhook/CRM.

  If you ever want the attribution badge removed or custom branding, I offer a white-label tier, otherwise feel free to use the free version as long as you want.

  Best,
  Juwon
  ```
- *(한국어 뜻 요약: 국제 물류/통관 하시는 걸 보고 미국/영국/EU 실시간 관세 계산기 무료 1줄 위젯을 공유드린다. 가입 없이 미리보기/복사 가능하고, 방문자가 입력한 HS코드·원산지·금액으로 바로 귀사에 견적 요청하는 기능도 켜둘 수 있다. 로고 제거 원할 때만 유료, 아니면 무료로 계속 쓰셔도 된다.)*
