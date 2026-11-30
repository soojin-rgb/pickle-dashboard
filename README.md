# 도토리 대시보드 · 수진 님

일정 · 카페/집 · 택배 · 채용 · 날씨 · 관심사를 한 화면에서 보는 인터랙티브 HTML 대시보드입니다.
방 그림은 외부 이미지 없이 SVG로 직접 그렸고, 방 안의 물건을 누르면 해당 카드로 이동합니다.

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 대시보드 본체. 방 SVG와 기본 데이터(`<script id="dashboard-data">`)가 안에 들어 있음 |
| `styles.css` | 화면 스타일 |
| `app.js` | 렌더링·필터·체크·접기·메모·설치 안내 |
| `data.json` | 갱신용 데이터 (아침 브리핑이 이 파일을 새로 씀) |
| `manifest.webmanifest` | 홈 화면에 추가할 때 쓰는 앱 정보 |
| `icon.svg`, `icon-180.png`, `icon-192.png`, `icon-512.png` | 앱 아이콘 (도토리) |
| `icon-1024.png` | 원본 아이콘 |
| `update_data.py` | `data.json`과 `index.html` 안의 데이터를 한 번에 갱신 |
| `README.md` | 이 문서 |

## 열어보기

- **파일로 바로**: `index.html`을 브라우저로 열면 됩니다. 데이터가 `index.html` 안에 들어 있어 `file://`에서도 그대로 보입니다.
- **웹 주소로**: GitHub Pages 등에 올리면 `https` 주소로 열 수 있고, 이때는 `data.json`을 먼저 읽어 최신 내용으로 덮어씁니다. (파일로 열면 `fetch`가 막혀 내장 데이터를 사용)

## 매일 아침 갱신

1. 지금 `data.json`과 같은 모양의 새 JSON을 준비합니다. (보통 기존 파일을 복사해 값만 바꿈)
2. 아래를 실행합니다.

```bash
cd dashboard
python3 update_data.py --input new_data.json
```

- `data.json`을 새로 쓰고, `index.html` 안의 데이터 블록도 같이 바꿉니다.
- `generated_at`·`generated_label`이 비어 있으면 지금 시각으로 채웁니다.
- 검사만 하려면 `python3 update_data.py --check --input new_data.json`.

아침 브리핑(`scheduled-actions/my-day-preparation`)에 붙일 때는, 브리핑이 오늘 일정·날씨·택배를 정리한 뒤
`update_data.py`로 갱신하고 GitHub에 푸시하는 한 줄을 넣으면 됩니다. (GitHub 연결 후)

## data.json 구조

```jsonc
{
  "version": 1,
  "generated_at": "2026-11-30T16:44:00+09:00",
  "generated_label": "11월 30일 (월) 오후 4:44 기준",
  "greeting": "오늘의 한 줄",
  "weather": { "now": {...}, "hourly": [...], "daily": [...], "air": {...} },
  "schedule": [
    { "id": "20261130-1800", "date": "2026-11-30", "start": "18:00",
      "end": null, "title": "저녁 약속", "category": "care", "note": null }
  ],
  "places": { "half_coffee": {...}, "home": {...}, "accounts": [...] },
  "parcels": { "active": 0, "items": [] },
  "jobs": { "airline": {...}, "postings": [] },
  "interests": [ { "id": "i1", "text": "...", "tag": "카페" } ]
}
```

- `category`: `care`(돌봄) · `lesson`(수업) · `fitness`(운동) · `admin`(집안일) · `social`(모임)
- 일정 `id`는 겹치지 않게. 체크 표시 저장 키로도 쓰입니다.
- `end`가 없으면 시작 시각 기준 일정으로 표시합니다.

## GitHub Pages

이 폴더는 공개 저장소 [soojin-rgb/pickle-dashboard](https://github.com/soojin-rgb/pickle-dashboard) 의 `main` 브랜치(root)로 올라가고,
GitHub Pages로 아래 주소에서 열립니다.

- 웹 주소: https://soojin-rgb.github.io/pickle-dashboard/
- 갱신: `update_data.py`로 갱신한 뒤 `git add -A && git commit -m "오늘 데이터" && git push`

공개 저장소이므로 **집·카페 상세 주소와 일정 상세명은 요약 표기로 가려 두었습니다.**
(예: `우리집 · 잠실동 (상세 주소 비공개)`, `저녁 약속`·`아이 수업`·`병원 일정` 같은 식)
검색엔진 수집은 `index.html`의 `noindex`로 막아 두었습니다. 새 일정을 넣을 때도 상세명은 그대로 올리지 말고 요약해서 쓰세요.

## 홈 화면에 추가 (갤럭시 기준)

- **크롬**: 오른쪽 위 ⋮ → 홈 화면에 추가(또는 앱 설치) → 추가
- **삼성 인터넷**: 아래 ≡ → 현재 페이지 추가 → 홈 화면 → 추가
- 아이폰(Safari)은 공유(□↑) → 홈 화면에 추가

`https` 주소에서 열 때 가장 잘 동작합니다. 페이지 안의 **📱 홈 화면에 추가** 버튼을 누르면 같은 안내가 뜹니다.

## 이 기기에만 저장되는 것

- 일정 체크 표시, 접은 카드, 직접 적은 메모, 선택한 탭, 안내 배너 닫음
- 저장 위치: 브라우저 `localStorage` (기기를 바꾸면 따라가지 않습니다)

## 방 그림 고치기 (선택)

방은 `handoffs/🎨-인터랙티브-대시보드-및-아이소메트릭-방-제작/build/`의 `roomgen.py`로 좌표를 계산해 그렸습니다.
`python3 roomgen.py → python3 build.py` 순서로 `index.html`에 다시 심을 수 있습니다.
