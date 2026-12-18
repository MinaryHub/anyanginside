/**
 * 안양시 제조업·공장 현황 (Overture Maps 2026-11-18.0 실측 POI).
 * 공공데이터포털 공장등록 현황 API (3037255) 연동 시 `FACTORY_SERVICE_KEY` 로 실시간 조회할 수 있다.
 */

export interface Factory {
  name: string;
  industry: string;
  employees: number | null;
  product: string;
  address: string;
  /** 행정동 — DONG_BOUNDARIES 이름과 같다 */
  dong: string;
  lat: number;
  lng: number;
}

export const FACTORIES_AS_OF: string | null = "2026-11-18";

export const ANYANG_FACTORIES: Factory[] = [
  {
    "name": "반지대학 범계캠퍼스",
    "industry": "metal fabricator",
    "employees": null,
    "product": "",
    "address": "504호, 59 Pyeongchon-daero 223beon-gil",
    "dong": "범계동",
    "lat": 37.39004,
    "lng": 126.952562
  },
  {
    "name": "LS Automotive Technologies Headquarter",
    "industry": "auto manufacturer",
    "employees": null,
    "product": "",
    "address": "Simin-daero, 260 11F 16~20F Anyang Finance Center",
    "dong": "부림동",
    "lat": 37.393622,
    "lng": 126.95941
  },
  {
    "name": "MANN+HUMMEL",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "Daran-ro",
    "dong": "부림동",
    "lat": 37.398364,
    "lng": 126.954383
  },
  {
    "name": "대고",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "1591-10 Burim-dong",
    "dong": "부림동",
    "lat": 37.391736,
    "lng": 126.959077
  },
  {
    "name": "주식회사 루이스",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "Simin-daero, 161 KR 안양무역센터 1519호",
    "dong": "부흥동",
    "lat": 37.390469,
    "lng": 126.949173
  },
  {
    "name": "제너널마케팅그룹",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "비산2동 566-7",
    "dong": "비산2동",
    "lat": 37.397,
    "lng": 126.936572
  },
  {
    "name": "보전식품",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "시흥동 979-1",
    "dong": "석수1동",
    "lat": 37.434617,
    "lng": 126.903799
  },
  {
    "name": "씨엠엔터테인먼트",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "979-3 Siheung-dong",
    "dong": "석수1동",
    "lat": 37.434228,
    "lng": 126.903907
  },
  {
    "name": "에스아이",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "석수동 820",
    "dong": "석수1동",
    "lat": 37.418946,
    "lng": 126.920922
  },
  {
    "name": "Vườn Trang Sức Korea Luxury",
    "industry": "jewelry and watches manufacturer",
    "employees": null,
    "product": "",
    "address": "Gwangmyeong",
    "dong": "석수2동",
    "lat": 37.42636,
    "lng": 126.90352
  },
  {
    "name": "동아오츠카 물류센터",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "석수동 450-1",
    "dong": "석수2동",
    "lat": 37.427928,
    "lng": 126.900079
  },
  {
    "name": "안양불교백화점",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "622-338 Anyang 1(il)-dong",
    "dong": "안양1동",
    "lat": 37.395664,
    "lng": 126.924998
  },
  {
    "name": "안양일번가지게차",
    "industry": "industrial equipment manufacturer",
    "employees": null,
    "product": "",
    "address": "Jangnae-ro, 150 KR",
    "dong": "안양1동",
    "lat": 37.398149,
    "lng": 126.923978
  },
  {
    "name": "인켈",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양1동 674-234",
    "dong": "안양1동",
    "lat": 37.398052,
    "lng": 126.922426
  },
  {
    "name": "코칩",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양2동 817-38",
    "dong": "안양2동",
    "lat": 37.410719,
    "lng": 126.914025
  },
  {
    "name": "파이오니아",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양2동 857-48",
    "dong": "안양2동",
    "lat": 37.40819,
    "lng": 126.91397
  },
  {
    "name": "Can 즉석라면조리기",
    "industry": "appliance manufacturer",
    "employees": null,
    "product": "",
    "address": "동안구 흥안대로 415 (평촌동, 두산벤처다임 113호)",
    "dong": "안양6동",
    "lat": 37.3925,
    "lng": 126.927
  },
  {
    "name": "Hanter Technology",
    "industry": "industrial equipment manufacturer",
    "employees": null,
    "product": "",
    "address": "10, Jeonpa-ro 44beon-gil,",
    "dong": "안양7동",
    "lat": 37.389868,
    "lng": 126.937489
  },
  {
    "name": "다이아벨",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양7동 198-69",
    "dong": "안양7동",
    "lat": 37.389575,
    "lng": 126.940388
  },
  {
    "name": "대성금속",
    "industry": "metal fabricator",
    "employees": null,
    "product": "",
    "address": "218-22 안양7동",
    "dong": "안양7동",
    "lat": 37.3842,
    "lng": 126.938046
  },
  {
    "name": "세전사",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양7동 204-15",
    "dong": "안양7동",
    "lat": 37.38486,
    "lng": 126.93819
  },
  {
    "name": "에버넷전자",
    "industry": "appliance manufacturer",
    "employees": null,
    "product": "",
    "address": "Deokcheon-ro, 54 KR 에버앤비스퀘어 5층",
    "dong": "안양7동",
    "lat": 37.386394,
    "lng": 126.935954
  },
  {
    "name": "태광산업 안양공장",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "191-1 Anyang-dong",
    "dong": "안양7동",
    "lat": 37.390613,
    "lng": 126.938471
  },
  {
    "name": "파인테크닉스",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양7동 203-3",
    "dong": "안양7동",
    "lat": 37.384719,
    "lng": 126.936476
  },
  {
    "name": "한국에이버리",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "안양동 201-18",
    "dong": "안양7동",
    "lat": 37.386431,
    "lng": 126.936028
  },
  {
    "name": "(주)수림교역",
    "industry": "industrial equipment manufacturer",
    "employees": null,
    "product": "",
    "address": "Gwanyang-dong, 799번지 메가밸리 623호",
    "dong": "인덕원동",
    "lat": 37.401718,
    "lng": 126.96794
  },
  {
    "name": "MOPIC",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "B-Building Beolmal-ro, 66 #1105 14058",
    "dong": "인덕원동",
    "lat": 37.39478,
    "lng": 126.970571
  },
  {
    "name": "RFHIC 평촌사업장 (Manufacturing Facility)",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "170번길 41-14 Burim-ro",
    "dong": "인덕원동",
    "lat": 37.400832,
    "lng": 126.965907
  },
  {
    "name": "Vieworks",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "170번길 41-3 Burim-ro, Gwanyang-dong",
    "dong": "인덕원동",
    "lat": 37.399656,
    "lng": 126.965807
  },
  {
    "name": "Young Woo T & F LEAD",
    "industry": "textile manufacturer",
    "employees": null,
    "product": "",
    "address": "학의로 282 금강펜테리움IT타워 A동 12층",
    "dong": "인덕원동",
    "lat": 37.400141,
    "lng": 126.969053
  },
  {
    "name": "메디엔인터내셔날",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "관양동 954-77",
    "dong": "인덕원동",
    "lat": 37.392762,
    "lng": 126.97162
  },
  {
    "name": "서원풍력기계",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "관양동 791-2",
    "dong": "인덕원동",
    "lat": 37.400449,
    "lng": 126.967726
  },
  {
    "name": "우리넷",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "관양동 881",
    "dong": "인덕원동",
    "lat": 37.396531,
    "lng": 126.969371
  },
  {
    "name": "유양산전",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "738-2 Gwanyang-dong",
    "dong": "인덕원동",
    "lat": 37.400206,
    "lng": 126.961527
  },
  {
    "name": "이오테크닉스",
    "industry": "industrial equipment manufacturer",
    "employees": null,
    "product": "",
    "address": "벌말로 107",
    "dong": "인덕원동",
    "lat": 37.397931,
    "lng": 126.968618
  },
  {
    "name": "중원에스엠이티",
    "industry": "industrial equipment manufacturer",
    "employees": null,
    "product": "",
    "address": "799 Gwanyang-dong",
    "dong": "인덕원동",
    "lat": 37.401449,
    "lng": 126.967676
  },
  {
    "name": "큐엠씨",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "관양2동 954-8",
    "dong": "인덕원동",
    "lat": 37.393202,
    "lng": 126.971607
  },
  {
    "name": "태성산업",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "16 Simin-daero 327beon-gil, Gwanyang-dong",
    "dong": "인덕원동",
    "lat": 37.397839,
    "lng": 126.966849
  },
  {
    "name": "한미테크",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "126-1 Pyeongchon-dong",
    "dong": "인덕원동",
    "lat": 37.391584,
    "lng": 126.972998
  },
  {
    "name": "LS엠트론",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "LS-ro, 127, LS Tower, 11층",
    "dong": "호계1동",
    "lat": 37.372395,
    "lng": 126.947254
  },
  {
    "name": "동국철강",
    "industry": "metal fabricator",
    "employees": null,
    "product": "",
    "address": "호계3동 1028-3",
    "dong": "호계1동",
    "lat": 37.371397,
    "lng": 126.949197
  },
  {
    "name": "봉자씨",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "호계1동 555-9",
    "dong": "호계1동",
    "lat": 37.371616,
    "lng": 126.952081
  },
  {
    "name": "슈말츠코리아",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "LS-ro, 116번길 118, 503~507호",
    "dong": "호계1동",
    "lat": 37.374974,
    "lng": 126.947697
  },
  {
    "name": "씨피툴스 코리아",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "호계동 949",
    "dong": "호계1동",
    "lat": 37.373291,
    "lng": 126.957236
  },
  {
    "name": "청남공조",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "호계1동 555-9",
    "dong": "호계1동",
    "lat": 37.371638,
    "lng": 126.951444
  },
  {
    "name": "대영정공",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "899-1 Hogye-dong",
    "dong": "호계2동",
    "lat": 37.385946,
    "lng": 126.942147
  },
  {
    "name": "대우공업",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "호계동 898-12",
    "dong": "호계2동",
    "lat": 37.387822,
    "lng": 126.943238
  },
  {
    "name": "서호전기",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "호계2동 900-3",
    "dong": "호계2동",
    "lat": 37.386558,
    "lng": 126.942863
  },
  {
    "name": "세인플렉스(주)",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "68 Anyangcheondong-ro",
    "dong": "호계2동",
    "lat": 37.385554,
    "lng": 126.941864
  },
  {
    "name": "오리엔트텔레콤",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "938-7 호계2동",
    "dong": "호계2동",
    "lat": 37.37765,
    "lng": 126.9549
  },
  {
    "name": "커피운",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "900-2 호계2동",
    "dong": "호계2동",
    "lat": 37.387086,
    "lng": 126.943696
  },
  {
    "name": "현대드림모터스",
    "industry": "manufacturer",
    "employees": null,
    "product": "",
    "address": "호계동 896-11",
    "dong": "호계2동",
    "lat": 37.389683,
    "lng": 126.943703
  }
];
