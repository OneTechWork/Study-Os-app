import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient as SvgGradient,
  Rect,
  Stop,
} from "react-native-svg";
import type { DailySeriesPoint } from "@/types";
import { formatDurationCompact } from "@/lib/date-utils";
import { colors, radius, spacing } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

/* ======================= PROGRESS RING ======================= */

export function ProgressRing({
  progress,
  size = 86,
  strokeWidth = 8,
  centerTitle,
  centerSubtitle,
  startColor = colors.violetBright,
  endColor = colors.cyan,
}: {
  progress: number; // 0..1
  size?: number;
  strokeWidth?: number;
  centerTitle: string;
  centerSubtitle?: string;
  startColor?: string;
  endColor?: string;
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped);
  const gradId = `ring-${size}-${Math.round(clamped * 100)}`;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size}>
        <Defs>
          <SvgGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={startColor} />
            <Stop offset="100%" stopColor={endColor} />
          </SvgGradient>
        </Defs>
        <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {clamped > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={`url(#${gradId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={offset}
              fill="transparent"
            />
          ) : null}
        </G>
      </Svg>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.ringCenter}>
          <Text style={styles.ringValue}>{centerTitle}</Text>
          {centerSubtitle ? (
            <Text style={styles.ringSub}>{centerSubtitle}</Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/* ======================= WEEKLY BAR CHART ======================= */

export function WeeklyBarChart({
  data,
  dailyGoalHours,
  todayKey,
  height = 156,
}: {
  data: DailySeriesPoint[];
  dailyGoalHours: number;
  todayKey: string;
  height?: number;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const maxHours = useMemo(() => {
    const dataMax = Math.max(0, ...data.map((d) => d.hours));
    return Math.max(dailyGoalHours * 1.15, dataMax * 1.15, 1);
  }, [data, dailyGoalHours]);

  const chartH = height - 30;
  const goalY = Math.max(8, chartH - (dailyGoalHours / maxHours) * chartH);
  const activePoint = selectedIdx !== null ? data[selectedIdx] : null;

  return (
    <View style={styles.barWrap}>
      <View style={styles.barLegendRow}>
        <Text style={styles.barCaption}>
          {activePoint
            ? `${activePoint.fullDateLabel} (${activePoint.dayLabel}): ${formatDurationCompact(activePoint.minutes)} · ${activePoint.sessions} session${activePoint.sessions === 1 ? "" : "s"}`
            : `Goal line: ${dailyGoalHours}h / day · Tap any bar`}
        </Text>
      </View>
      <View style={[styles.barArea, { height }]}>
        {/* Dashed Goal Line */}
        <Svg
          width="100%"
          height={chartH}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Line
            x1="0"
            y1={goalY}
            x2="100%"
            y2={goalY}
            stroke="rgba(34, 211, 238, 0.48)"
            strokeWidth="1.2"
            strokeDasharray="4,4"
          />
        </Svg>

        <View style={styles.barsRow}>
          {data.map((pt, idx) => {
            const isToday = pt.dateKey === todayKey;
            const isSelected = selectedIdx === idx;
            const ratio = pt.hours / maxHours;
            const barH = pt.minutes > 0 ? Math.max(8, Math.round(ratio * chartH)) : 4;
            const hitGoal = pt.hours >= dailyGoalHours;

            return (
              <Pressable
                key={pt.dateKey}
                onPress={() => setSelectedIdx(isSelected ? null : idx)}
                style={styles.barCol}
                accessibilityRole="button"
                accessibilityLabel={`${pt.dayLabel}: ${formatDurationCompact(pt.minutes)}`}
              >
                <View style={[styles.barTrack, { height: chartH }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: barH,
                        backgroundColor:
                          pt.minutes === 0
                            ? "rgba(255,255,255,0.07)"
                            : hitGoal
                              ? colors.cyan
                              : isToday
                                ? colors.violetBright
                                : colors.violet,
                        opacity:
                          selectedIdx === null || isSelected ? 1 : 0.48,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.barLabel,
                    isToday && styles.barLabelToday,
                    isSelected && styles.barLabelSelected,
                  ]}
                >
                  {pt.dayLabel.slice(0, 3)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/* ======================= SUBJECT DONUT CHART ======================= */

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export function SubjectDonutChart({
  slices,
  size = 136,
  strokeWidth = 14,
  centerValue,
  centerLabel,
}: {
  slices: DonutSlice[];
  size?: number;
  strokeWidth?: number;
  centerValue: string;
  centerLabel: string;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const activeSlices = useMemo(
    () => slices.filter((s) => s.value > 0),
    [slices],
  );
  const total = useMemo(
    () => activeSlices.reduce((sum, s) => sum + s.value, 0),
    [activeSlices],
  );

  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const gap = activeSlices.length > 1 ? 3 : 0;

  let cumulative = 0;
  const selectedSlice = activeSlices.find((s) => s.id === selectedId) ?? null;

  return (
    <View style={styles.donutContainer}>
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke="rgba(255,255,255,0.07)"
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {total > 0
              ? activeSlices.map((slice) => {
                  const pct = slice.value / total;
                  const segLen = Math.max(2, pct * circumference - gap);
                  const dashOffset = -cumulative * circumference;
                  cumulative += pct;
                  const isDimmed = selectedId !== null && selectedId !== slice.id;
                  return (
                    <Circle
                      key={slice.id}
                      cx={size / 2}
                      cy={size / 2}
                      r={r}
                      stroke={slice.color}
                      strokeWidth={selectedId === slice.id ? strokeWidth + 3 : strokeWidth}
                      strokeDasharray={`${segLen} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.35 : 1}
                      fill="transparent"
                    />
                  );
                })
              : null}
          </G>
        </Svg>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.ringCenter}>
            <Text style={styles.donutCenterVal} numberOfLines={1}>
              {selectedSlice
                ? `${Math.round((selectedSlice.value / total) * 100)}%`
                : centerValue}
            </Text>
            <Text style={styles.donutCenterLabel} numberOfLines={1}>
              {selectedSlice ? selectedSlice.label : centerLabel}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.donutLegend}>
        {activeSlices.length === 0 ? (
          <Text style={styles.emptyDonutText}>
            Log focus sessions to see your subject split.
          </Text>
        ) : (
          activeSlices.map((slice) => {
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            const selected = selectedId === slice.id;
            return (
              <Pressable
                key={slice.id}
                onPress={() => setSelectedId(selected ? null : slice.id)}
                style={[styles.legendItem, selected && styles.legendItemSelected]}
              >
                <View style={[styles.legendDot, { backgroundColor: slice.color }]} />
                <Text style={styles.legendName} numberOfLines={1}>
                  {slice.label}
                </Text>
                <Text style={styles.legendVal}>{pct}%</Text>
              </Pressable>
            );
          })
        )}
      </View>
    </View>
  );
}

/* ======================= 90-DAY HEATMAP (7 ROWS) ======================= */

function getHeatColor(minutes: number): string {
  if (minutes <= 0) return "rgba(255,255,255,0.06)";
  if (minutes < 45) return "rgba(139, 92, 246, 0.34)";
  if (minutes < 120) return "rgba(139, 92, 246, 0.62)";
  if (minutes < 240) return "rgba(56, 189, 248, 0.72)";
  return "#22D3EE";
}

export function ConsistencyHeatmap90({
  days,
}: {
  days: DailySeriesPoint[];
}) {
  const [selected, setSelected] = useState<DailySeriesPoint | null>(null);

  // Align into proper 7-row weekday columns (Mon=0 ... Sun=6)
  const columns = useMemo(() => {
    if (days.length === 0) return [];
    const firstKey = days[0].dateKey;
    const [y, m, d] = firstKey.split("-").map(Number);
    const firstWeekdayMon = y && m && d ? (new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay() + 6) % 7 : 0;
    const padded: Array<DailySeriesPoint | null> = [
      ...Array.from({ length: firstWeekdayMon }, () => null),
      ...days,
    ];
    const cols: Array<Array<DailySeriesPoint | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }
    return cols;
  }, [days]);

  const cellSize = 14;
  const gap = 4;

  return (
    <View style={styles.heatWrap}>
      <Text style={styles.barCaption}>
        {selected
          ? `${selected.fullDateLabel} (${selected.dayLabel}): ${formatDurationCompact(selected.minutes)}`
          : "Tap any square to inspect daily study time"}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.heatScroll}
      >
        <Svg
          width={columns.length * (cellSize + gap)}
          height={7 * (cellSize + gap)}
        >
          {columns.map((col, colIdx) =>
            col.map((cell, rowIdx) => {
              if (!cell) return null;
              const isSelected = selected?.dateKey === cell.dateKey;
              return (
                <Rect
                  key={cell.dateKey}
                  x={colIdx * (cellSize + gap)}
                  y={rowIdx * (cellSize + gap)}
                  width={cellSize}
                  height={cellSize}
                  rx={3.5}
                  fill={getHeatColor(cell.minutes)}
                  stroke={isSelected ? "#FFFFFF" : "transparent"}
                  strokeWidth={isSelected ? 1.5 : 0}
                  onPress={() => setSelected(isSelected ? null : cell)}
                />
              );
            }),
          )}
        </Svg>
      </ScrollView>
      <View style={styles.heatScaleRow}>
        <Text style={styles.heatScaleLabel}>Less</Text>
        {[0, 30, 90, 180, 260].map((v) => (
          <View
            key={v}
            style={[styles.heatScaleBox, { backgroundColor: getHeatColor(v) }]}
          />
        ))}
        <Text style={styles.heatScaleLabel}>More</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ringCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  ringValue: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  ringSub: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
  },
  barWrap: {
    gap: 8,
  },
  barLegendRow: {
    minHeight: 16,
  },
  barCaption: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    color: colors.textMuted,
  },
  barArea: {
    justifyContent: "flex-end",
    position: "relative",
  },
  barsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    flex: 1,
    gap: 6,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  barTrack: {
    width: "100%",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barFill: {
    width: "68%",
    maxWidth: 28,
    borderRadius: 8,
  },
  barLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    color: colors.textSubtle,
  },
  barLabelToday: {
    fontFamily: FONT_FAMILY.bold,
    color: colors.violetBright,
  },
  barLabelSelected: {
    color: colors.cyan,
  },
  donutContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
  },
  donutCenterVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  donutCenterLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textMuted,
    maxWidth: 82,
    textAlign: "center",
  },
  donutLegend: {
    flex: 1,
    gap: 6,
  },
  emptyDonutText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: radius.sm,
  },
  legendItemSelected: {
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendName: {
    flex: 1,
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 12,
    color: colors.textSecondary,
  },
  legendVal: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    color: colors.textPrimary,
    fontVariant: ["tabular-nums"],
  },
  heatWrap: {
    gap: 8,
  },
  heatScroll: {
    paddingVertical: 2,
  },
  heatScaleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
  },
  heatScaleBox: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
  heatScaleLabel: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 10,
    color: colors.textSubtle,
    marginHorizontal: 2,
  },
});
