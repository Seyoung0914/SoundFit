# 우리금융아트홀 공식 시설자료

출처: [한국체육산업개발 우리금융아트홀 대관&시설자료](https://www.ksponco.or.kr/menu.es?mid=a10405050500)
자료 전달 및 확보일: 2026-11-30

- `woori_glb.zip`: 공식 실감형 콘텐츠 아카이브. 압축을 풀어 `public/models/woori_glb/WooriArtHall.glb`에 둠 (약 162 MiB).
- `stage_drawings.zip`: 공식 무대도면 PDF 아카이브. ZIP 내부 한글 파일명이 이 환경에서 깨져 원본을 그대로 보존함.
- `audio_equipment.xls`: 사용자가 제공한 공식 음향장비 목록. 검토를 위해 CSV로 변환했으며, 스피커 행만 `audio_equipment_summary.json`에 정리함.
- `../seat_plan.jpg`: 사용자가 제공한 공식 좌석배치도 JPG.

GLB header 좌표 범위: X 50.6 m, Y 23.2 m, Z 48.3 m. 이 값은 모델의 axis-aligned bounds이며 좌석도와의 좌표 정합 검증이 된 상태는 아님.
- `olympic_venue_assets.csv`: 공공데이터포털 데이터셋 15127487 원문 파일 목록 스냅샷. 포털 파일 이름 `한국체육산업개발주식회사_올림픽공원 공연장 실감형 콘텐츠_20250324`, 내려받은 날짜 2026-11-30, CP949 인코딩, 14행. 앱은 CSV를 직접 읽어 우리금융아트홀과 KSPO DOME, 티켓링크 라이브 아레나(핸드볼경기장), 88잔디마당, 수변무대의 공식 자료 목록과 다운로드 링크를 표시합니다. 추가 공간은 자료 카탈로그에 등록했으며 GLB/좌석 좌표를 시뮬레이션에 연결하지 않았습니다.
