# 올팍의 13번째 화단

아이가 올림픽공원 장미광장의 실제 장미 데이터(12개 화단, 153품종)에서 꽃색과 계통이 서로 다른 3종을 골라
가상의 13번째 화단을 설계하는 정적 웹 서비스. 2026 한국체육산업개발 공공데이터 활용 경진대회 출품용.

- 서버·DB·로그인·개인정보 수집 없음. 빌드 도구 없음 (HTML + ES 모듈 + JSON)
- 데이터 정제는 Python 표준 라이브러리만 사용

## 실행

```bash
python3 scripts/fetch_roses.py         # 공사 화단 목록 C01~C12 → raw/roses_by_garden.csv (--dry-run: 비교만)
python3 scripts/build_data.py          # raw/ CSV → data/*.json, data/roses_clean.csv
python3 -m http.server 8613            # http://localhost:8613
```

### 데이터 자동 갱신

- GitHub Actions가 매일 한국 시각 03:00에 `fetch_roses.py` → `build_data.py` → 테스트 → 배포를 돈다
- 받은 내용이 비었거나 행이 20% 넘게 줄면 저장하지 않고 직전 데이터로 배포한다
- 품종 목록이 실제로 바뀐 날만 `raw/`·`data/`를 커밋한다 → 커밋 기록이 곧 데이터 변경 기록
- 새 꽃색 표기가 생기면 `build_data.py`가 멈춘다(배포도 멈추고 사이트는 직전 상태 유지).
  `scripts/color_exceptions.csv`에 한 줄 추가하면 다시 돈다
- 공개 저장소는 60일 동안 활동이 없으면 GitHub가 예약 실행을 꺼 버린다. 데이터가 오래 안 바뀌면
  Actions 탭에서 다시 켜거나 아무 커밋이나 올린다 (2028년까지 운영 시 주의)
- 공공데이터포털 데이터셋 상태 문구는 `build_data.py`의 `DATASETS`에서 고친다 (활용신청·대조 후)
- `raw/roses_by_garden_team_20261118.csv`: 팀이 손으로 모은 원본. 2026-11-19 자동 수집과 비교하니
  내용은 같고 띄어쓰기('한 국', 끝 공백 21행)만 달랐다

`file://`로 열면 JSON을 못 불러온다. 꼭 로컬 서버로 연다.

### 파일 하나로 묶기 (카톡·메일 공유용)

```bash
python3 scripts/build_single.py        # → dist/올팍의_13번째_화단.html
```

CSS·JS·데이터를 모두 넣은 HTML 한 장이라 더블클릭으로 바로 열린다. 사진은 인터넷이 연결돼야 보인다.
코드를 고친 뒤에는 다시 실행해서 새 파일을 보낸다.

## 테스트

```bash
python3 -m unittest discover -s tests  # 데이터 정제
node tests/run.mjs                     # 판정·유사도 (Node가 있을 때)
```

Node가 없으면 서버를 띄우고 `http://localhost:8613/tests/` 를 연다.

## 구조

```
raw/roses_by_garden.csv      공사 화단 목록 (fetch_roses.py가 매일 갱신)
scripts/fetch_roses.py       자동 수집 (실패하면 기존 파일 유지)
scripts/build_data.py        정제: 육성국 오타, 꽃색 7묶음, 계통 불일치·미기재 플래그
scripts/color_exceptions.csv 규칙에 안 걸리는 꽃색 손 지정표 (원문 → 묶음)
data/                        생성물 (roses / varieties / gardens / quality .json, roses_clean.csv)
js/lib/rules.js              미션 규칙·배지 판정 (순수 함수)
js/lib/similarity.js         닮은 화단 (꽃색·계통·육성국 분포 코사인 유사도 평균)
js/lib/card.js               설계 카드 캔버스 그리기 + PNG 저장
js/pages/                    home · gardens · finder · design · card · report · teacher
tests/                       Python 단위 테스트 + 브라우저/Node 겸용 JS 테스트
.github/workflows/deploy.yml 데이터 생성 → 테스트 → GitHub Pages 배포
```

화면 주소: `#/` 홈 · `#/gardens` 화단 성격 카드 · `#/finder` 품종 찾기 · `#/design` 설계·판정 · `#/card` 설계 카드 ·
`#/report` 데이터 품질 리포트 · `#/teacher` 교사용 진행안

## 11/21 팀 회의에서 정할 것 (코드 위치)

| 항목 | 위치 |
|---|---|
| 꽃색 규칙 순서·키워드 (11/19 수정 제안안 적용됨, 남은 쟁점: 새먼·오렌지·라벤더 핑크 6표기) | `scripts/build_data.py`의 `COLOR_RULES` |
| 손 지정 꽃색 (현재 임시 7개) | `scripts/color_exceptions.csv` |
| 계통 기록 확인 필요 품종이 섞이면 통과로 볼지 | `js/lib/rules.js`의 `CHECK_COUNTS_AS_PASS` |
| 배지 조건 | `js/lib/rules.js`의 `BADGES` |

리포트 화면의 "검토 필요" 탭에 두 묶음 이상에 걸리는 꽃색 표기가 자동으로 모인다.

## 원칙

- 사진은 재배포하지 않고 공사 URL로만 연결 (`referrerpolicy=no-referrer`). 못 불러오면 꽃색 칸으로 대신
- 설계 카드 PNG에는 사진을 넣지 않는다 (다른 출처 이미지를 캔버스에 그리면 저장이 막힘)
- 등록 화단이 1곳이면 "공개 목록 기준 등록 화단 1곳"으로 쓴다 ("이 화단에서만"이라고 쓰지 않음)
- 아이가 쓴 이유·화단 이름은 그 기기의 localStorage에만 저장
