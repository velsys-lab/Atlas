# Travel Atlas — Tokyo 통합판

기존 Atlas-main.zip 및 Atlas-stage3-update.zip의 정보, 어두운 색상 테마, 지도/먹거리 탭, 일본어 보여주기 기능을 기반으로 정리했습니다. 별도 API 키·백엔드·로그인·DB가 없는 정적 사이트입니다.

## 적용
1. 기존 Atlas 저장소를 백업하세요.
2. 이 ZIP의 내용물을 기존 저장소 **루트**에 덮어씁니다. `index.html`, `css/`, `js/`, `data/`, `image/`, `images/`가 같은 위치에 있어야 합니다.
3. GitHub Pages를 새로 배포/업데이트합니다. 로컬에서 확인하려면 해당 폴더에서 `python -m http.server 8000` 실행 후 http://localhost:8000 을 여세요. JSON fetch 때문에 HTML 단독 더블클릭은 지원하지 않습니다.
4. 기존 `data/toyko/` 및 사용하지 않는 원본 PNG는 백업 이후 직접 제거할 수 있습니다. 원본 PNG는 이 패키지에 포함하지 않았습니다. 기존 JPG는 12장 모두 동일한 이름의 1200px 이하 JPEG로 다시 생성했습니다. 사용자가 별도로 만든 JPG를 유지하려면 ZIP을 덮어쓸 때 `image/Tokyo/Food/`만 제외해도 됩니다.

## 구조
- index.html: HTML
- css/style.css: 독립 CSS, 반응형 레이아웃
- js/app.js: 지도, 지역/장소 검색, 필터, 음식 표시 동작
- data/cities.json: 도시 데이터 경로
- data/tokyo/districts.json: 관광 지역, 장소, 역, 인접 지역, 교통 정보
- data/tokyo/map.json: 실제 23개 행정구역을 단순화·투영한 SVG path 데이터
- data/tokyo/boundary-source/: 원본 TopoJSON (ODbL)
- data/tokyo/food.json: 음식 도감
- data/tokyo/photos.json: 지역 사진, 저작자, 라이선스, 출처
- image/Tokyo/Food/: 기존 음식 이미지 재압축 JPG
- images/areas/: 공개 라이선스 지역 사진 WebP

다른 도시는 같은 형태로 JSON을 추가할 수 있으나 도시 전환과 제목/지도 기본 영역은 별도 구현이 필요합니다. 이번 판은 도쿄만 제공합니다.

## 지도와 정보
실제 23구 경계는 OpenStreetMap 기반 중간 수준 단순화 데이터이며 행정기관의 경계 측량용 정밀지도는 아닙니다.
관광지역 핀은 지점 중심 표시이며 관광권역 자체의 법적 경계는 아닙니다. 도쿄역·신바시는 별개 역으로 지도 핀은 도쿄역에 두었습니다. 오다이바는 여러 구에 걸칩니다.
나카메구로 사진 등 일부 대표 사진은 실제 여행 계절과 다를 수 있습니다.
영업시간·가격·최신 운행은 고정된 정보가 아닙니다. 사이트에서 직접 제공하는 실시간 길찾기는 없으며 Google Maps 외부 링크로 정확한 경로를 확인합니다. 일반 정보: https://www.gotokyo.org/en/see-and-do/index.html / 노선도: https://www.tokyometro.jp/en/subwaymap/index.html

## 라이선스
지도: © OpenStreetMap contributors (https://www.openstreetmap.org/copyright). ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/). Source: https://github.com/hwcharlton/geo-data/tree/v1.0.0 — Tokyo 23 ward admin / med, v1.0.0; source data bundled. Transform: topo delta decode, simple equirectangular projection at 35.7° latitude to SVG paths. Derived boundary database distributed under ODbL 1.0.
사진: Wikimedia Commons 원본의 각 공개 라이선스는 data/tokyo/photos.json 및 사이트 하단에 연결합니다. 크기 조정·WebP 전환 외 내용은 수정하지 않았으며, 저작권은 각 원저작자에게 있습니다. 음식 사진은 사용자 제공 원본에서 파생했습니다.
