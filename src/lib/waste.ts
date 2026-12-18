/**
 * 안양시 생활쓰레기 배출 규정.
 *
 * 출처: 안양시청 자원순환과 안내
 *   - 배출시간: 일요일 ~ 목요일 20:00 ~ 24:00 (금·토요일 배출 금지)
 *   - 대형폐기물 신고: https://www.anyang.go.kr/main/contents.do?key=807
 */

export interface WasteKind {
  id: string;
  label: string;
  emoji: string;
  color: string;
  container: string;
  notes: string[];
}

export const DISCHARGE_WINDOW = {
  from: "일~목요일 20:00",
  to: "24:00",
  label: "일요일~목요일 저녁 8시 ~ 자정 (금·토요일 배출 금지)",
} as const;

export const COLLECTION_TIME = {
  normal: "다음날 새벽~오전 (동별 상이)",
  summer: "다음날 새벽~오전 (하절기 조기 수거)",
} as const;

export const WASTE_KINDS: WasteKind[] = [
  {
    id: "general",
    label: "일반쓰레기",
    emoji: "🗑️",
    color: "#64748b",
    container: "안양시 일반 종량제봉투",
    notes: [
      "단독주택·상가는 내 집(상가) 앞, 공동주택은 지정 장소에 배출",
      "금·토요일은 수거 휴무 전날이므로 배출 금지",
    ],
  },
  {
    id: "food",
    label: "음식물쓰레기",
    emoji: "🍚",
    color: "#f59e0b",
    container: "음식물 전용 종량제봉투 또는 전용 수거용기(RFID)",
    notes: [
      "물기와 이물질을 충분히 제거한 뒤 배출",
      "뼈·조개껍데기·달걀껍데기·씨앗은 일반쓰레기로 분류",
    ],
  },
  {
    id: "recycle",
    label: "재활용품",
    emoji: "♻️",
    color: "#16a34a",
    container: "품목별로 묶거나 투명봉투에 담아 배출",
    notes: [
      "종이·플라스틱·투명페트병·캔·병·비닐을 품목별로 분리",
      "내용물을 비우고 헹군 뒤 라벨 제거 후 배출",
    ],
  },
  {
    id: "bulky",
    label: "대형폐기물",
    emoji: "🛋️",
    color: "#7c3aed",
    container: "온라인 신고 후 납부필증(스티커) 부착",
    notes: [
      "안양시청 홈페이지에서 배출 신고 후 스티커 출력·부착",
      "가전제품은 무상방문수거(1599-0903) 활용 가능",
    ],
  },
];

export const WASTE_CONTACT = {
  dept: "안양시청 자원순환과",
  phone: "031-8045-2251",
  bulkyPhone: "031-8045-5755",
  bulkyUrl: "https://www.anyang.go.kr/main/contents.do?key=807",
  guideUrl: "https://www.anyang.go.kr/main/contents.do?key=803",
} as const;

export const HAS_DONG_SCHEDULE = false;
