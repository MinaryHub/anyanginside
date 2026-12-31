"use client";

import { useState } from "react";
import Icon from "@/components/Icon";
import { LEVEL_COLOR, LEVEL_LABEL } from "@/lib/traffic";
import {
  DONG_METRIC_META,
  MAP_FILTER_MAP,
  type Dong3DMetric,
  type MapFilterId,
  type PublicLayerState,
} from "@/lib/map3d";

interface LegendEntry {
  key: string;
  title: string;
  items: { color: string; label: string; shape?: "bar" | "dashed" | "dot" }[];
}

/**
 * 활성화된 지도 레이어에 맞춰 자동 구성되는 컴팩트 범례.
 */
export default function Map3DLegend({
  layers,
  activeFilters = [],
  dongMetric,
  hasTraffic,
  winterSafetyActive = false,
}: {
  layers: PublicLayerState;
  activeFilters?: MapFilterId[];
  dongMetric: Dong3DMetric;
  hasTraffic: boolean;
  winterSafetyActive?: boolean;
}) {
  const [open, setOpen] = useState(false);

  const sections: LegendEntry[] = [];

  if (winterSafetyActive) {
    sections.push({
      key: "winterSafety",
      title: "겨울 안전 (결빙·제설)",
      items: [
        { color: "#f59e0b", label: "결빙 취약구간", shape: "dashed" },
        { color: "#f97316", label: "제설함", shape: "dot" },
        { color: "#0284c7", label: "한파쉼터", shape: "dot" },
      ],
    });
  }

  if (layers.dong3d) {
    const meta = DONG_METRIC_META[dongMetric];
    sections.push({
      key: "dong3d",
      title: `행정동 3D · ${meta.label}`,
      items: [
        { color: meta.colorLow, label: "낮음", shape: "dot" },
        { color: meta.colorHigh, label: `높음 (${meta.unit})`, shape: "dot" },
      ],
    });
  }

  if (layers.transit) {
    sections.push({
      key: "transit",
      title: "대중교통",
      items: [
        { color: "#0052a4", label: "1호선 (지상)", shape: "bar" },
        { color: "#00a5de", label: "4호선 (지하 · B2)", shape: "dashed" },
        { color: "#0284c7", label: "정류소", shape: "dot" },
        { color: "#1c7ed6", label: "시내", shape: "dot" },
        { color: "#16a34a", label: "마을", shape: "dot" },
        { color: "#dc2626", label: "광역", shape: "dot" },
        { color: "#d97706", label: "공항", shape: "dot" },
      ],
    });
  }

  if (layers.vision) {
    sections.push({
      key: "vision",
      title: "안양 비전 · 스마트 행복도시",
      items: [
        { color: "#10b981", label: "안양천·학의천 국가정원", shape: "bar" },
        { color: "#6366f1", label: "박달 스마트시티", shape: "dot" },
        { color: "#06b6d4", label: "인덕원 4중역세권", shape: "dot" },
        { color: "#f59e0b", label: "청년·문화축", shape: "dot" },
      ],
    });
  }

  if (layers.futureRail) {
    sections.push({
      key: "futureRail",
      title: "미래 철도망 (공사 중)",
      items: [
        { color: "#8b5cf6", label: "GTX-C · B4", shape: "dashed" },
        { color: "#f97316", label: "인동선 · B3", shape: "dashed" },
        { color: "#06b6d4", label: "월판선 · B3", shape: "dashed" },
      ],
    });
  }

  if (layers.trails) {
    sections.push({
      key: "trails",
      title: "등산 · 호수 산책로",
      items: [
        { color: "#0ea5e9", label: "호수 둘레길", shape: "bar" },
        { color: "#16a34a", label: "초급 등산", shape: "bar" },
        { color: "#d97706", label: "중급 능선", shape: "bar" },
      ],
    });
  }

  if (layers.traffic && hasTraffic) {
    sections.push({
      key: "traffic",
      title: "교통상황",
      items: [
        ...(["congested", "slow", "smooth"] as const).map((lv) => ({
          color: LEVEL_COLOR[lv],
          label: LEVEL_LABEL[lv],
          shape: "bar" as const,
        })),
        { color: "#e11d48", label: "돌발사고", shape: "dot" as const },
      ],
    });
  }

  if (layers.cctv) {
    sections.push({
      key: "cctv",
      title: "실시간 CCTV",
      items: [
        { color: "#0c4a6e", label: "시내 교차로", shape: "dot" },
        { color: "#38bdf8", label: "고속도로·간선", shape: "dot" },
      ],
    });
  }

  if (layers.medical) {
    sections.push({
      key: "medical",
      title: "병원·응급",
      items: [
        { color: "#e11d48", label: "병원·응급", shape: "dot" },
        { color: "#0d9488", label: "진료중 약국", shape: "dot" },
      ],
    });
  }

  if (layers.library) {
    sections.push({
      key: "library",
      title: "공공도서관",
      items: [{ color: "#2563eb", label: "안양시 도서관", shape: "dot" }],
    });
  }

  const activePlaceFilters = activeFilters
    .map((id) => MAP_FILTER_MAP[id])
    .filter((m) => m?.placeCategory && m.id !== "hospital");
  if (activePlaceFilters.length > 0) {
    sections.push({
      key: "places",
      title: "장소",
      items: activePlaceFilters.map((m) => ({
        color: m.color,
        label: m.label,
        shape: "dot" as const,
      })),
    });
  }

  if (layers.ev) {
    sections.push({
      key: "ev",
      title: "전기차 충전",
      items: [
        { color: "#0d9488", label: "가능", shape: "dot" },
        { color: "#64748b", label: "사용중", shape: "dot" },
      ],
    });
  }

  if (layers.civic) {
    sections.push({
      key: "civic",
      title: "쉼터·상품권",
      items: [
        { color: "#0284c7", label: "쉼터", shape: "dot" },
        { color: "#0d9488", label: "상품권", shape: "dot" },
      ],
    });
  }

  if (layers.factories) {
    sections.push({
      key: "factories",
      title: "공장",
      items: [{ color: "#0284c7", label: "밀집 구역", shape: "dot" }],
    });
  }

  if (sections.length === 0) return null;

  return (
    <div className="pointer-events-none absolute bottom-[calc(var(--dock-h)+28px)] left-2.5 z-20 sm:bottom-[calc(var(--dock-h)+26px)] sm:left-3">
      <div className="pointer-events-auto">
        {!open ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-expanded={false}
            title="지도 범례 보기"
            className="glass press flex h-8 items-center gap-1.5 rounded-[var(--radius-full)] px-3 text-[11.5px] font-bold text-[var(--text)]"
          >
            <Icon name="info" size={14} strokeWidth={1.8} className="text-[var(--text-muted)]" />
            <span>범례</span>
          </button>
        ) : (
          <div className="glass pop-in max-w-[260px] rounded-[var(--radius-lg)] px-3.5 py-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-extrabold text-[var(--text)]">지도 범례</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="범례 닫기"
                className="grid h-6 w-6 place-items-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
              >
                <Icon name="close" size={13} />
              </button>
            </div>
            <div className="space-y-1.5">
              {sections.map((sec) => (
                <div key={sec.key}>
                  <p className="text-[10.5px] font-bold text-[var(--text-faint)]">{sec.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {sec.items.map((it) => (
                      <span
                        key={it.label}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)]"
                      >
                        {it.shape === "bar" ? (
                          <span
                            aria-hidden
                            className="inline-block h-[4px] w-3.5 rounded-full"
                            style={{ background: it.color }}
                          />
                        ) : it.shape === "dashed" ? (
                          <span
                            aria-hidden
                            className="inline-block w-4 border-t-[3px] border-dashed"
                            style={{ borderColor: it.color }}
                          />
                        ) : (
                          <span
                            aria-hidden
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ background: it.color }}
                          />
                        )}
                        <span>{it.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
