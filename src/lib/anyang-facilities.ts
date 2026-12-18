/**
 * 안양시 생활편의 시설 — Overture Maps (2026-11-18.0) 및 공개 표준데이터.
 *
 * 손으로 고치지 말 것. `scripts/fetch-overture-anyang.py` / `npm run facilities:fetch` 가 만든다.
 *
 * 공원 116곳 · 주차장 153곳 · 공중화장실 28곳
 */

export interface Park {
  name: string;
  kind: string;
  addr: string;
  /** 면적 m² */
  area: number | null;
  lat: number;
  lng: number;
}

export interface ParkingLot {
  name: string;
  kind: string;
  addr: string;
  /** 주차 구획 수 */
  slots: number | null;
  /** 유료 / 무료 */
  fee: string;
  /** 평일 운영시간 "09:00~18:00" — 비어 있으면 정보 없음 */
  weekday: string;
  charge: string;
  lat: number;
  lng: number;
}

export interface SecurityCam {
  purpose: string;
  addr: string;
  cams: number;
  lat: number;
  lng: number;
}

export interface PublicToilet {
  name: string;
  addr: string;
  hours: string;
  diaper: boolean;
  bell: boolean;
  cctv: boolean;
  disabled: boolean;
  lat: number;
  lng: number;
}

export const ANYANG_PARKS: Park[] = [
  {
    "name": "안양새물공원",
    "kind": "공원",
    "addr": "석천로 1",
    "area": null,
    "lat": 37.414653,
    "lng": 126.889279
  },
  {
    "name": "충훈공원",
    "kind": "공원",
    "addr": "산204-5 Seoksu-dong",
    "area": null,
    "lat": 37.41041,
    "lng": 126.901661
  },
  {
    "name": "삼막애견공원",
    "kind": "공원",
    "addr": "14-5 Seoksu-dong",
    "area": null,
    "lat": 37.429015,
    "lng": 126.91514
  },
  {
    "name": "삼덕공원관리사무소",
    "kind": "공원",
    "addr": "782-19 Anyang 4(sa)-dong",
    "area": null,
    "lat": 37.398114,
    "lng": 126.917402
  },
  {
    "name": "Samdeok Park",
    "kind": "공원",
    "addr": "106 Samdeok-ro",
    "area": null,
    "lat": 37.398224,
    "lng": 126.917084
  },
  {
    "name": "명학공원",
    "kind": "공원",
    "addr": "101 Anyang-ro",
    "area": null,
    "lat": 37.383859,
    "lng": 126.932675
  },
  {
    "name": "냉천어린이공원 공중화장실",
    "kind": "공원",
    "addr": "31 Anyang-ro 263beon-gil",
    "area": null,
    "lat": 37.395167,
    "lng": 126.922319
  },
  {
    "name": "안양예술공원",
    "kind": "공원",
    "addr": "131 Yesulgongwon-ro",
    "area": null,
    "lat": 37.418924,
    "lng": 126.920232
  },
  {
    "name": "학운공원",
    "kind": "공원",
    "addr": "비산동 1100",
    "area": null,
    "lat": 37.401114,
    "lng": 126.946397
  },
  {
    "name": "운곡공원",
    "kind": "공원",
    "addr": "249-6 Bisan-dong",
    "area": null,
    "lat": 37.402422,
    "lng": 126.948232
  },
  {
    "name": "Huimang Park",
    "kind": "공원",
    "addr": "Hogye-dong",
    "area": null,
    "lat": 37.389204,
    "lng": 126.949261
  },
  {
    "name": "Pyeonghwa Park",
    "kind": "공원",
    "addr": "1104-2 Bisan-dong",
    "area": null,
    "lat": 37.390046,
    "lng": 126.948204
  },
  {
    "name": "호계근린공원",
    "kind": "공원",
    "addr": "경기도 안양시 호계2동",
    "area": null,
    "lat": 37.377213,
    "lng": 126.948013
  },
  {
    "name": "무궁화단지 근린공원",
    "kind": "공원",
    "addr": "경기도 안양시 신촌동",
    "area": null,
    "lat": 37.381432,
    "lng": 126.955002
  },
  {
    "name": "꿈자람어린이공원",
    "kind": "공원",
    "addr": "Beomgye-dong",
    "area": null,
    "lat": 37.385461,
    "lng": 126.955562
  },
  {
    "name": "평촌공원",
    "kind": "공원",
    "addr": "동안구 부림동 1589-2",
    "area": null,
    "lat": 37.395221,
    "lng": 126.953887
  },
  {
    "name": "신촌공원",
    "kind": "공원",
    "addr": "1055-2 Hogye-dong",
    "area": null,
    "lat": 37.381164,
    "lng": 126.95448
  },
  {
    "name": "비산체육공원",
    "kind": "공원",
    "addr": "489-29 Pyeongchon-daero",
    "area": null,
    "lat": 37.41225,
    "lng": 126.95002
  },
  {
    "name": "송암어린이공원",
    "kind": "공원",
    "addr": "동안구 호계3동 811",
    "area": null,
    "lat": 37.365832,
    "lng": 126.960512
  },
  {
    "name": "중앙공원 스케이트보드 파크",
    "kind": "공원",
    "addr": "관평로 149",
    "area": null,
    "lat": 37.391424,
    "lng": 126.960362
  },
  {
    "name": "부안어린이공원",
    "kind": "공원",
    "addr": "1588-4 Burim-dong",
    "area": null,
    "lat": 37.398364,
    "lng": 126.960036
  },
  {
    "name": "Pyeongchon Central Park",
    "kind": "공원",
    "addr": "149 Gwanpyeong-ro",
    "area": null,
    "lat": 37.389779,
    "lng": 126.959293
  },
  {
    "name": "안양 중앙공원",
    "kind": "공원",
    "addr": "경기도 안양시 평안동",
    "area": null,
    "lat": 37.389999,
    "lng": 126.959185
  },
  {
    "name": "Jungang-gongwon (park i Sydkorea, lat 37,39, long 126,96)",
    "kind": "공원",
    "addr": "경기도 안양시 평안동",
    "area": null,
    "lat": 37.39,
    "lng": 126.95917
  },
  {
    "name": "Children's Park",
    "kind": "공원",
    "addr": "Burim-dong",
    "area": null,
    "lat": 37.40027,
    "lng": 126.958332
  },
  {
    "name": "희망공원",
    "kind": "공원",
    "addr": "동안구 범계동 1053",
    "area": null,
    "lat": 37.375008,
    "lng": 126.957214
  },
  {
    "name": "Eorini-gongwon (park i Sydkorea, lat 37,39, long 126,97)",
    "kind": "공원",
    "addr": "경기도 안양시 평안동",
    "area": null,
    "lat": 37.39083,
    "lng": 126.96889
  },
  {
    "name": "자유공원",
    "kind": "공원",
    "addr": "호계동 1112",
    "area": null,
    "lat": 37.38098,
    "lng": 126.964617
  },
  {
    "name": "평촌스마트스퀘어 체육공원",
    "kind": "공원",
    "addr": "1039 관양2동",
    "area": null,
    "lat": 37.398607,
    "lng": 126.964244
  },
  {
    "name": "민백공원",
    "kind": "공원",
    "addr": "933-2 Pyeongchon-dong",
    "area": null,
    "lat": 37.385445,
    "lng": 126.970144
  },
  {
    "name": "Dream Village Park",
    "kind": "공원",
    "addr": "경기도 안양시 귀인동",
    "area": null,
    "lat": 37.384943,
    "lng": 126.971141
  },
  {
    "name": "Yeonhyun Park",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 9137,
    "lat": 37.427629,
    "lng": 126.898419
  },
  {
    "name": "연현공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 1741,
    "lat": 37.431037,
    "lng": 126.900841
  },
  {
    "name": "대림아파트 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수1동",
    "area": 2120,
    "lat": 37.431432,
    "lng": 126.905349
  },
  {
    "name": "안양박물관 김중업건축박물관",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수1동",
    "area": 15939,
    "lat": 37.418629,
    "lng": 126.918085
  },
  {
    "name": "석수체육공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 78833,
    "lat": 37.421907,
    "lng": 126.903118
  },
  {
    "name": "석수현대공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 727,
    "lat": 37.416548,
    "lng": 126.908743
  },
  {
    "name": "101동 측면 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 391,
    "lat": 37.416711,
    "lng": 126.907333
  },
  {
    "name": "무림공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 168,
    "lat": 37.415607,
    "lng": 126.909758
  },
  {
    "name": "삼영어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양2동",
    "area": 3752,
    "lat": 37.413018,
    "lng": 126.914419
  },
  {
    "name": "만안교공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 29968,
    "lat": 37.413298,
    "lng": 126.912323
  },
  {
    "name": "석수초교공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 충훈동",
    "area": 4041,
    "lat": 37.406023,
    "lng": 126.899961
  },
  {
    "name": "갈뫼어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 5591,
    "lat": 37.410384,
    "lng": 126.907263
  },
  {
    "name": "일직수변공원",
    "kind": "근린공원",
    "addr": "경기도 안양시",
    "area": 44461,
    "lat": 37.412379,
    "lng": 126.883531
  },
  {
    "name": "청란공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 충훈동",
    "area": 2750,
    "lat": 37.408734,
    "lng": 126.895674
  },
  {
    "name": "충훈어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 충훈동",
    "area": 1814,
    "lat": 37.406386,
    "lng": 126.897138
  },
  {
    "name": "한신어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 박달동",
    "area": 1304,
    "lat": 37.404207,
    "lng": 126.906883
  },
  {
    "name": "박달시장소공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 박달동",
    "area": 463,
    "lat": 37.402957,
    "lng": 126.912195
  },
  {
    "name": "새샘어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양2동",
    "area": 859,
    "lat": 37.404997,
    "lng": 126.913782
  },
  {
    "name": "꿈동산어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양3동",
    "area": 772,
    "lat": 37.400085,
    "lng": 126.91771
  },
  {
    "name": "양지어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양3동",
    "area": 1087,
    "lat": 37.399985,
    "lng": 126.913601
  },
  {
    "name": "밤동산어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양4동",
    "area": 1552,
    "lat": 37.396729,
    "lng": 126.917624
  },
  {
    "name": "창박골배수지 체육공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 병목안동",
    "area": 9702,
    "lat": 37.383139,
    "lng": 126.902888
  },
  {
    "name": "병목안시민공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 병목안동",
    "area": 111116,
    "lat": 37.384936,
    "lng": 126.909142
  },
  {
    "name": "아란공원",
    "kind": "근린공원",
    "addr": "경기도 안양시",
    "area": 2468,
    "lat": 37.361594,
    "lng": 126.962779
  },
  {
    "name": "포도원놀이터",
    "kind": "근린공원",
    "addr": "경기도 안양시 호계3동",
    "area": 1876,
    "lat": 37.364565,
    "lng": 126.963228
  },
  {
    "name": "호성공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 호계3동",
    "area": 3023,
    "lat": 37.365578,
    "lng": 126.962174
  },
  {
    "name": "금정 소공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 호계1동",
    "area": 407,
    "lat": 37.369333,
    "lng": 126.948336
  },
  {
    "name": "금정 수질 정화 시설",
    "kind": "근린공원",
    "addr": "경기도 안양시",
    "area": 124,
    "lat": 37.370365,
    "lng": 126.946853
  },
  {
    "name": "오전동 꽃길공원",
    "kind": "근린공원",
    "addr": "경기도 안양시",
    "area": 24023,
    "lat": 37.369881,
    "lng": 126.965549
  },
  {
    "name": "115호 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 호계1동",
    "area": 2151,
    "lat": 37.375946,
    "lng": 126.959102
  },
  {
    "name": "갈산 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 갈산동",
    "area": 2153,
    "lat": 37.377176,
    "lng": 126.96116
  },
  {
    "name": "노송 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양6동",
    "area": 1790,
    "lat": 37.386203,
    "lng": 126.93082
  },
  {
    "name": "푸르미 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양6동",
    "area": 4205,
    "lat": 37.388567,
    "lng": 126.923837
  },
  {
    "name": "안양7동 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양7동",
    "area": 5065,
    "lat": 37.395798,
    "lng": 126.929173
  },
  {
    "name": "교화어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양6동",
    "area": 1493,
    "lat": 37.393255,
    "lng": 126.928692
  },
  {
    "name": "주접 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양7동",
    "area": 5023,
    "lat": 37.391387,
    "lng": 126.933449
  },
  {
    "name": "늘푸른어린이 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 안양6동",
    "area": 1285,
    "lat": 37.387564,
    "lng": 126.932852
  },
  {
    "name": "전파연구소 옛 터",
    "kind": "근린공원",
    "addr": "경기도 안양시 호계2동",
    "area": 2162,
    "lat": 37.387918,
    "lng": 126.945562
  },
  {
    "name": "목련공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 범계동",
    "area": 4534,
    "lat": 37.387473,
    "lng": 126.954633
  },
  {
    "name": "달안공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 달안동",
    "area": 6027,
    "lat": 37.394623,
    "lng": 126.951014
  },
  {
    "name": "안양체육공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 부림동",
    "area": 18425,
    "lat": 37.392296,
    "lng": 126.958017
  },
  {
    "name": "평촌공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 부림동",
    "area": 29125,
    "lat": 37.395218,
    "lng": 126.955756
  },
  {
    "name": "동안공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 평안동",
    "area": 1916,
    "lat": 37.389603,
    "lng": 126.965339
  },
  {
    "name": "초원공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 평안동",
    "area": 4885,
    "lat": 37.39093,
    "lng": 126.964139
  },
  {
    "name": "꿈마을공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 귀인동",
    "area": 3706,
    "lat": 37.385721,
    "lng": 126.966847
  },
  {
    "name": "귀인 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 귀인동",
    "area": 1530,
    "lat": 37.384495,
    "lng": 126.961645
  },
  {
    "name": "평안공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 평안동",
    "area": 4966,
    "lat": 37.387261,
    "lng": 126.960918
  },
  {
    "name": "안말 어린이 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 호계2동",
    "area": 1409,
    "lat": 37.385231,
    "lng": 126.950443
  },
  {
    "name": "범계공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 범계동",
    "area": 4908,
    "lat": 37.386567,
    "lng": 126.951409
  },
  {
    "name": "솔향 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 갈산동",
    "area": 2707,
    "lat": 37.379807,
    "lng": 126.961127
  },
  {
    "name": "신기공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 신촌동",
    "area": 3841,
    "lat": 37.382098,
    "lng": 126.956901
  },
  {
    "name": "산촌공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 신촌동",
    "area": 2948,
    "lat": 37.382675,
    "lng": 126.958276
  },
  {
    "name": "먹거리촌 공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 귀인동",
    "area": 3628,
    "lat": 37.382488,
    "lng": 126.963586
  },
  {
    "name": "안양시 어린이 교통공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 갈산동",
    "area": 9598,
    "lat": 37.380034,
    "lng": 126.962696
  },
  {
    "name": "자유공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 갈산동",
    "area": 173509,
    "lat": 37.379424,
    "lng": 126.964242
  },
  {
    "name": "자유공원 테니스장",
    "kind": "근린공원",
    "addr": "경기도 안양시 갈산동",
    "area": 12726,
    "lat": 37.380221,
    "lng": 126.969775
  },
  {
    "name": "흥안공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 갈산동",
    "area": 6698,
    "lat": 37.380746,
    "lng": 126.968168
  },
  {
    "name": "새마을 놀이터",
    "kind": "근린공원",
    "addr": "경기도 안양시 인덕원동",
    "area": 1905,
    "lat": 37.400322,
    "lng": 126.975546
  },
  {
    "name": "오비즈공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 인덕원동",
    "area": 5662,
    "lat": 37.399117,
    "lng": 126.969641
  },
  {
    "name": "목련놀이터",
    "kind": "근린공원",
    "addr": "경기도 안양시 인덕원동",
    "area": 1510,
    "lat": 37.402205,
    "lng": 126.974087
  },
  {
    "name": "부림공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 인덕원동",
    "area": 1547,
    "lat": 37.40348,
    "lng": 126.969718
  },
  {
    "name": "황금어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 1866,
    "lat": 37.40563,
    "lng": 126.968232
  },
  {
    "name": "해오름공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 31005,
    "lat": 37.409472,
    "lng": 126.970646
  },
  {
    "name": "소능골공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 605,
    "lat": 37.407783,
    "lng": 126.97032
  },
  {
    "name": "소공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 6629,
    "lat": 37.407629,
    "lng": 126.973469
  },
  {
    "name": "초롱공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 1853,
    "lat": 37.409048,
    "lng": 126.97314
  },
  {
    "name": "동편근린공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 13800,
    "lat": 37.409977,
    "lng": 126.974434
  },
  {
    "name": "간촌공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 16374,
    "lat": 37.410988,
    "lng": 126.967245
  },
  {
    "name": "너랑나랑어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 비산3동",
    "area": 3139,
    "lat": 37.40787,
    "lng": 126.949042
  },
  {
    "name": "꽃동산어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 비산3동",
    "area": 1628,
    "lat": 37.405261,
    "lng": 126.950754
  },
  {
    "name": "수목공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 1058,
    "lat": 37.405107,
    "lng": 126.953542
  },
  {
    "name": "중촌 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 1685,
    "lat": 37.405877,
    "lng": 126.965591
  },
  {
    "name": "증촌 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 인덕원동",
    "area": 1835,
    "lat": 37.403707,
    "lng": 126.965919
  },
  {
    "name": "동안 어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 관양동",
    "area": 1647,
    "lat": 37.402832,
    "lng": 126.96089
  },
  {
    "name": "학운공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 부림동",
    "area": 7002,
    "lat": 37.400128,
    "lng": 126.952205
  },
  {
    "name": "희성공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 달안동",
    "area": 3416,
    "lat": 37.397341,
    "lng": 126.949493
  },
  {
    "name": "학운공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 달안동",
    "area": 36649,
    "lat": 37.399208,
    "lng": 126.94865
  },
  {
    "name": "운동시설공간",
    "kind": "근린공원",
    "addr": "경기도 안양시 비산1동",
    "area": 491,
    "lat": 37.402457,
    "lng": 126.938198
  },
  {
    "name": "정자",
    "kind": "근린공원",
    "addr": "경기도 안양시 비산1동",
    "area": 20,
    "lat": 37.402034,
    "lng": 126.936633
  },
  {
    "name": "학운공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 부흥동",
    "area": 19146,
    "lat": 37.397198,
    "lng": 126.944267
  },
  {
    "name": "수명어린이공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 비산1동",
    "area": 2305,
    "lat": 37.400802,
    "lng": 126.931129
  },
  {
    "name": "임곡공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 비산3동",
    "area": 9333,
    "lat": 37.406328,
    "lng": 126.940683
  },
  {
    "name": "안양예술공원",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수1동",
    "area": 92364,
    "lat": 37.419448,
    "lng": 126.927378
  },
  {
    "name": "서울대학교 관악수목원",
    "kind": "휴양·녹지",
    "addr": "경기도 안양시 석수1동",
    "area": 584479,
    "lat": 37.421486,
    "lng": 126.943634
  },
  {
    "name": "Doosan Park 2",
    "kind": "근린공원",
    "addr": "경기도 안양시 석수2동",
    "area": 504,
    "lat": 37.434175,
    "lng": 126.901553
  }
];

export const ANYANG_PARKING: ParkingLot[] = [
  {
    "name": "충훈동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 충훈동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.410473,
    "lng": 126.892357
  },
  {
    "name": "충훈동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 충훈동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.40947,
    "lng": 126.896975
  },
  {
    "name": "충훈동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 충훈동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.409068,
    "lng": 126.897022
  },
  {
    "name": "충훈동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 충훈동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.407324,
    "lng": 126.89478
  },
  {
    "name": "충훈동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 충훈동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.405384,
    "lng": 126.901337
  },
  {
    "name": "충훈동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 충훈동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406273,
    "lng": 126.901093
  },
  {
    "name": "박달동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 박달동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406054,
    "lng": 126.905659
  },
  {
    "name": "박달동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 박달동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.404473,
    "lng": 126.909617
  },
  {
    "name": "박달시장 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 박달동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.402948,
    "lng": 126.911547
  },
  {
    "name": "안양2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406395,
    "lng": 126.912346
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.41232,
    "lng": 126.912324
  },
  {
    "name": "안양2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.410974,
    "lng": 126.91474
  },
  {
    "name": "안양2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.411367,
    "lng": 126.914683
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.412588,
    "lng": 126.912524
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.411273,
    "lng": 126.903496
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.411055,
    "lng": 126.902964
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.414696,
    "lng": 126.909166
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.42278,
    "lng": 126.907916
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.423401,
    "lng": 126.908083
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.423209,
    "lng": 126.908311
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.425184,
    "lng": 126.902186
  },
  {
    "name": "호현동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호현동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.416053,
    "lng": 126.890747
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.426551,
    "lng": 126.903248
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.426149,
    "lng": 126.903223
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.425957,
    "lng": 126.903711
  },
  {
    "name": "석수2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.426453,
    "lng": 126.903532
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.427563,
    "lng": 126.905439
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.436773,
    "lng": 126.924247
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.435881,
    "lng": 126.922381
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.433994,
    "lng": 126.920262
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.417112,
    "lng": 126.946512
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.414435,
    "lng": 126.94506
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.416392,
    "lng": 126.942522
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.418451,
    "lng": 126.933352
  },
  {
    "name": "석수1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.420679,
    "lng": 126.916132
  },
  {
    "name": "안양예술공원 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 석수1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.418886,
    "lng": 126.919753
  },
  {
    "name": "안양1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.402935,
    "lng": 126.921875
  },
  {
    "name": "비산1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.402894,
    "lng": 126.929691
  },
  {
    "name": "비산1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.403603,
    "lng": 126.931614
  },
  {
    "name": "비산1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.403166,
    "lng": 126.931612
  },
  {
    "name": "이마트 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.39795,
    "lng": 126.936392
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.391909,
    "lng": 126.94235
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.388429,
    "lng": 126.945925
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.390585,
    "lng": 126.942163
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.386566,
    "lng": 126.94269
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.385778,
    "lng": 126.944905
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.386647,
    "lng": 126.945979
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.385325,
    "lng": 126.945615
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.384823,
    "lng": 126.945006
  },
  {
    "name": "안양 장례식장 전용 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.379752,
    "lng": 126.941133
  },
  {
    "name": "안양6동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양6동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.385561,
    "lng": 126.931242
  },
  {
    "name": "만안구청 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양6동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.386781,
    "lng": 126.931992
  },
  {
    "name": "안양6동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양6동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.387025,
    "lng": 126.933478
  },
  {
    "name": "명학동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 명학동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.382027,
    "lng": 126.929535
  },
  {
    "name": "명학동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 명학동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.380068,
    "lng": 126.929164
  },
  {
    "name": "명학동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 명학동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.380309,
    "lng": 126.928347
  },
  {
    "name": "명학동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 명학동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.380728,
    "lng": 126.928189
  },
  {
    "name": "명학동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 명학동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.381054,
    "lng": 126.925664
  },
  {
    "name": "안양5동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양5동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.391405,
    "lng": 126.91949
  },
  {
    "name": "수암복개공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.401724,
    "lng": 126.920539
  },
  {
    "name": "안양1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.400679,
    "lng": 126.922267
  },
  {
    "name": "안양4동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 안양4동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.396984,
    "lng": 126.915883
  },
  {
    "name": "병목안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 병목안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.391305,
    "lng": 126.906384
  },
  {
    "name": "호현동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호현동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.389249,
    "lng": 126.884408
  },
  {
    "name": "병목안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 병목안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.385941,
    "lng": 126.907777
  },
  {
    "name": "병목안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 병목안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.389019,
    "lng": 126.908325
  },
  {
    "name": "병목안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 병목안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.372462,
    "lng": 126.904531
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.377143,
    "lng": 126.945932
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.373213,
    "lng": 126.946085
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.371035,
    "lng": 126.948821
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.371793,
    "lng": 126.949555
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.372561,
    "lng": 126.949801
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367921,
    "lng": 126.950788
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.368466,
    "lng": 126.950953
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367687,
    "lng": 126.9536
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.37074,
    "lng": 126.953004
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.370501,
    "lng": 126.953416
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.37138,
    "lng": 126.956581
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.369383,
    "lng": 126.956192
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.368608,
    "lng": 126.955982
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.36877,
    "lng": 126.955575
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.368628,
    "lng": 126.955192
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367906,
    "lng": 126.964636
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.368256,
    "lng": 126.964761
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.369448,
    "lng": 126.959679
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367801,
    "lng": 126.961407
  },
  {
    "name": "면회인주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.36729,
    "lng": 126.960867
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367817,
    "lng": 126.959241
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.368641,
    "lng": 126.958801
  },
  {
    "name": "호계3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367903,
    "lng": 126.958709
  },
  {
    "name": "KT 호계지점 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.367644,
    "lng": 126.957479
  },
  {
    "name": "찹찹유료주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.371475,
    "lng": 126.958841
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.374989,
    "lng": 126.95736
  },
  {
    "name": "귀인동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 귀인동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.382004,
    "lng": 126.961425
  },
  {
    "name": "갈산동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 갈산동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.380677,
    "lng": 126.962137
  },
  {
    "name": "공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 갈산동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.379231,
    "lng": 126.962439
  },
  {
    "name": "갈산동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 갈산동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.380836,
    "lng": 126.962551
  },
  {
    "name": "평안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 평안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.391775,
    "lng": 126.962835
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.394379,
    "lng": 126.96233
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.395351,
    "lng": 126.960551
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.395113,
    "lng": 126.959695
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.395207,
    "lng": 126.960112
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.395846,
    "lng": 126.961754
  },
  {
    "name": "평안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 평안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.392246,
    "lng": 126.961885
  },
  {
    "name": "평안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 평안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.391971,
    "lng": 126.961224
  },
  {
    "name": "평안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 평안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.389422,
    "lng": 126.961054
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.392411,
    "lng": 126.960049
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.392291,
    "lng": 126.958009
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.394356,
    "lng": 126.958637
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.39505,
    "lng": 126.959408
  },
  {
    "name": "부림동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부림동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.394062,
    "lng": 126.955206
  },
  {
    "name": "달안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 달안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.393333,
    "lng": 126.953548
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.376245,
    "lng": 126.956904
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.375582,
    "lng": 126.956843
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.376485,
    "lng": 126.956392
  },
  {
    "name": "호계1동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계1동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.376827,
    "lng": 126.956213
  },
  {
    "name": "신촌동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 신촌동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.377269,
    "lng": 126.956344
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.377188,
    "lng": 126.955292
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.378038,
    "lng": 126.952982
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.384735,
    "lng": 126.951036
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.38612,
    "lng": 126.950363
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.385513,
    "lng": 126.949975
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.383829,
    "lng": 126.951038
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.38308,
    "lng": 126.951678
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.383875,
    "lng": 126.951655
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.379728,
    "lng": 126.951126
  },
  {
    "name": "호계중학교 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.378556,
    "lng": 126.951028
  },
  {
    "name": "한국전력공사 안양지사 주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.384096,
    "lng": 126.947525
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.381882,
    "lng": 126.947919
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.382732,
    "lng": 126.948256
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.388058,
    "lng": 126.947678
  },
  {
    "name": "부흥동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 부흥동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.391,
    "lng": 126.948386
  },
  {
    "name": "호계2동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 호계2동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.388489,
    "lng": 126.948278
  },
  {
    "name": "달안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 달안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.392839,
    "lng": 126.951223
  },
  {
    "name": "달안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 달안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.392028,
    "lng": 126.950932
  },
  {
    "name": "달안동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 달안동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.393551,
    "lng": 126.950979
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406404,
    "lng": 126.947145
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.411151,
    "lng": 126.950671
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.401705,
    "lng": 126.951921
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406769,
    "lng": 126.952438
  },
  {
    "name": "비산3동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 비산3동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.416344,
    "lng": 126.94806
  },
  {
    "name": "관양동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.405724,
    "lng": 126.961006
  },
  {
    "name": "관양동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406426,
    "lng": 126.961149
  },
  {
    "name": "관양동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406338,
    "lng": 126.960369
  },
  {
    "name": "관양동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.406993,
    "lng": 126.970192
  },
  {
    "name": "관양동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.410692,
    "lng": 126.971355
  },
  {
    "name": "관악3노상주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.404117,
    "lng": 126.973886
  },
  {
    "name": "관양동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.409261,
    "lng": 126.974159
  },
  {
    "name": "공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 관양동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.408331,
    "lng": 126.972486
  },
  {
    "name": "인덕원역환승주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 인덕원동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.400972,
    "lng": 126.979349
  },
  {
    "name": "인덕원동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 인덕원동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.398893,
    "lng": 126.975092
  },
  {
    "name": "평촌동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 평촌동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.38901,
    "lng": 126.974132
  },
  {
    "name": "평촌동 공영주차장",
    "kind": "공영/노외",
    "addr": "경기도 안양시 평촌동",
    "slots": null,
    "fee": "정보 없음",
    "weekday": "",
    "charge": "",
    "lat": 37.388866,
    "lng": 126.972154
  }
];

export const ANYANG_SECURITY_CAMS: SecurityCam[] = [];

export const ANYANG_TOILETS: PublicToilet[] = [
  {
    "name": "석수1동 공중화장실",
    "addr": "경기도 안양시 석수1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.417633,
    "lng": 126.912948
  },
  {
    "name": "석수1동 공중화장실",
    "addr": "경기도 안양시 석수1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.434019,
    "lng": 126.921243
  },
  {
    "name": "석수1동 공중화장실",
    "addr": "경기도 안양시 석수1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.432284,
    "lng": 126.919164
  },
  {
    "name": "석수1동 공중화장실",
    "addr": "경기도 안양시 석수1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.419337,
    "lng": 126.93502
  },
  {
    "name": "석수1동 공중화장실",
    "addr": "경기도 안양시 석수1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.419053,
    "lng": 126.919577
  },
  {
    "name": "석수1동 공중화장실",
    "addr": "경기도 안양시 석수1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.419395,
    "lng": 126.925799
  },
  {
    "name": "안양2동 공중화장실",
    "addr": "경기도 안양시 안양2동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.402005,
    "lng": 126.92748
  },
  {
    "name": "안양1동 공중화장실",
    "addr": "경기도 안양시 안양1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.40104,
    "lng": 126.922951
  },
  {
    "name": "호계1동 공중화장실",
    "addr": "경기도 안양시 호계1동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.369439,
    "lng": 126.948168
  },
  {
    "name": "신촌동 공중화장실",
    "addr": "경기도 안양시 신촌동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.382863,
    "lng": 126.958335
  },
  {
    "name": "평안동 공중화장실",
    "addr": "경기도 안양시 평안동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.386972,
    "lng": 126.96079
  },
  {
    "name": "귀인동 공중화장실",
    "addr": "경기도 안양시 귀인동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.385513,
    "lng": 126.961322
  },
  {
    "name": "갈산동 공중화장실",
    "addr": "경기도 안양시 갈산동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.379326,
    "lng": 126.962733
  },
  {
    "name": "갈산동 공중화장실",
    "addr": "경기도 안양시 갈산동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.377622,
    "lng": 126.964681
  },
  {
    "name": "귀인동 공중화장실",
    "addr": "경기도 안양시 귀인동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.382553,
    "lng": 126.963754
  },
  {
    "name": "평안동 공중화장실",
    "addr": "경기도 안양시 평안동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.39115,
    "lng": 126.963808
  },
  {
    "name": "평안동 공중화장실",
    "addr": "경기도 안양시 평안동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.390016,
    "lng": 126.961396
  },
  {
    "name": "평안동 공중화장실",
    "addr": "경기도 안양시 평안동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.389225,
    "lng": 126.957425
  },
  {
    "name": "부림동 공중화장실",
    "addr": "경기도 안양시 부림동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.395192,
    "lng": 126.956236
  },
  {
    "name": "부림동 공중화장실",
    "addr": "경기도 안양시 부림동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.395109,
    "lng": 126.955012
  },
  {
    "name": "범계동 공중화장실",
    "addr": "경기도 안양시 범계동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.387858,
    "lng": 126.954572
  },
  {
    "name": "범계동 공중화장실",
    "addr": "경기도 안양시 범계동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.385676,
    "lng": 126.95527
  },
  {
    "name": "신촌동 공중화장실",
    "addr": "경기도 안양시 신촌동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.38118,
    "lng": 126.954604
  },
  {
    "name": "신촌동 공중화장실",
    "addr": "경기도 안양시 신촌동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.381908,
    "lng": 126.956635
  },
  {
    "name": "부흥동 공중화장실",
    "addr": "경기도 안양시 부흥동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.393414,
    "lng": 126.947619
  },
  {
    "name": "관양동 공중화장실",
    "addr": "경기도 안양시 관양동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.414445,
    "lng": 126.964809
  },
  {
    "name": "관양동 공중화장실",
    "addr": "경기도 안양시 관양동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.414245,
    "lng": 126.958039
  },
  {
    "name": "관양동 공중화장실",
    "addr": "경기도 안양시 관양동",
    "hours": "",
    "diaper": false,
    "bell": false,
    "cctv": false,
    "disabled": false,
    "lat": 37.410604,
    "lng": 126.970142
  }
];
