import raw from "./anyang-overture-places.json";
import { dongFor, haversine } from "./geo";
import type { CategoryKey } from "./anyang";
import type { LibrariesPayload, LibraryItem, Place } from "./types";

interface OverturePlaceRow {
  id: string;
  name: string;
  category: CategoryKey;
  categoryName: string;
  phone: string;
  address: string;
  lat: number;
  lng: number;
  url: string;
}

interface OvertureLibraryRow {
  id: string;
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  homepage: string;
}

const DATASET = raw as {
  release: string;
  places: OverturePlaceRow[];
  libraries: OvertureLibraryRow[];
};

const NON_CLINIC_HP8_RE =
  /글라스바바안경|정관장|별앤필라테스|DRAX|Zextra|COCO51|그랑베이|wecean|JS-ON|앱솔로지|휴비딕|한림덴텍|비겐의료기|보청기/i;
const NON_SCHOOL_SC4_RE = /아이비클럽|공주의류점|손발연구소|삼원낚시|송지오|쉬즈몰|학생식당/i;
const NON_PUBLIC_LIBRARY_RE = /독서실|스터디카페|공부방|교육원|^재림관$|^바오밥$|^인터윈$/;

export function isValidOverturePlace(row: Pick<OverturePlaceRow, "category" | "name">): boolean {
  if (row.category === "PM9") {
    return /약국|파마시|pharmacy|메디팜|온누리|옵티마|휴베이스|참약사/i.test(row.name);
  }
  if (row.category === "HP8") {
    return !NON_CLINIC_HP8_RE.test(row.name);
  }
  if (row.category === "SC4") {
    return !NON_SCHOOL_SC4_RE.test(row.name);
  }
  return true;
}

/**
 * Overture Maps (2026-11-18.0) 안양시 실측 POI 폴백 조회.
 * 카카오 로컬·Overpass 상류 조회가 불가하거나 0건일 때 빈 지도가 되지 않도록
 * 안양시 경계 내부 검증 좌표 데이터를 즉시 반환한다.
 */
export function queryOverturePlaces(
  codes: CategoryKey[],
  rect: string,
  center: { lat: number; lng: number },
): Place[] {
  const codeSet = new Set(codes);
  const parts = rect.split(",").map(Number);
  const hasRect = parts.length === 4 && parts.every(Number.isFinite);
  const [minLng, minLat, maxLng, maxLat] = hasRect ? parts : [-180, -90, 180, 90];

  const out: Place[] = [];
  for (const row of DATASET.places) {
    if (!codeSet.has(row.category)) continue;
    if (!isValidOverturePlace(row)) continue;
    if (row.lng < minLng || row.lng > maxLng || row.lat < minLat || row.lat > maxLat) continue;
    out.push({
      id: row.id,
      name: row.name,
      category: row.category,
      categoryName: row.categoryName,
      phone: row.phone,
      address: row.address,
      roadAddress: row.address,
      lat: row.lat,
      lng: row.lng,
      distance: haversine(center.lat, center.lng, row.lat, row.lng),
      url: row.url,
    });
  }

  out.sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
  return out;
}

export function getOvertureLibraries(): LibrariesPayload {
  const libraries: LibraryItem[] = DATASET.libraries
    .filter((row) => !NON_PUBLIC_LIBRARY_RE.test(row.name.trim()))
    .map((row) => ({
      id: row.id,
      name: row.name,
      kind: "공공도서관",
      address: row.address,
      phone: row.phone,
      lat: row.lat,
      lng: row.lng,
      dong: dongFor(row.lat, row.lng) ?? "",
      seats: null,
      books: null,
      weekdayHours: "",
      weekendHours: "",
      closedDays: "",
      homepage: row.homepage || "https://www.lib.anyang.go.kr",
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));

  return {
    libraries,
    source: "overture",
    updatedAt: new Date().toISOString(),
  };
}
