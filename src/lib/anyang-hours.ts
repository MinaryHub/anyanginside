/**
 * 안양시 안에서 영업시간이 적힌 곳 — OpenStreetMap (© OpenStreetMap contributors, ODbL).
 * `npm run hours:fetch` 로 갱신한다.
 */
export interface OsmHours {
  name: string;
  hours: string;
  lat: number;
  lng: number;
}

export const ANYANG_HOURS: OsmHours[] = [];
