import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { CalendarClock, MapPin } from "lucide-react-native";
import type { StudySubject, TimetablePeriod } from "@/types";
import { GlassSurface, SectionHeader, SyncBadge } from "@/components/ui";
import { formatTime12h, getZonedDateParts, timeToMinutes } from "@/lib/date-utils";
import { colors, radius, spacing, SUBJECT_PALETTES } from "@/theme/tokens";
import { FONT_FAMILY } from "@/theme/typography";

interface TodayScheduleStripProps {
  classes: TimetablePeriod[];
  subjectById: Map<string, StudySubject>;
  timeZone: string;
}

export function TodayScheduleStrip({
  classes,
  subjectById,
  timeZone,
}: TodayScheduleStripProps) {
  const nowParts = getZonedDateParts(new Date(), timeZone);
  const nowMins = nowParts.hour * 60 + nowParts.minute;

  return (
    <View style={styles.section}>
      <SectionHeader
        overline="TIMELINE"
        title="Today's Schedule"
        actionLabel={classes.length > 0 ? "Timetable" : "Add Class"}
        onAction={() => router.push("/(tabs)/timetable")}
      />

      {classes.length === 0 ? (
        <View style={styles.emptyRow}>
          <CalendarClock size={16} color={colors.textSubtle} />
          <Text style={styles.emptyText}>
            Open self-study day — no scheduled classes.
          </Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.strip}
        >
          {classes.map((slot) => {
            const sub = subjectById.get(slot.subjectId);
            const pal = SUBJECT_PALETTES[sub?.color ?? "violet"];
            const startMins = slot.startTime ? timeToMinutes(slot.startTime) : -1;
            const endMins = slot.endTime ? timeToMinutes(slot.endTime) : -1;
            const isLive = startMins >= 0 && nowMins >= startMins && nowMins < endMins;
            const isPast = endMins >= 0 && nowMins >= endMins;

            return (
              <GlassSurface
                key={slot.id}
                material={isLive ? "crystal" : "obsidian"}
                borderRadius={radius.lg}
                blurIntensity={0}
                contentStyle={[styles.tile, isPast && styles.tilePast]}
              >
                <View style={styles.tileTop}>
                  <View style={[styles.dot, { backgroundColor: isLive ? colors.cyan : pal.hex }]} />
                  <Text style={[styles.time, isLive && styles.timeLive]}>
                    {isLive ? "NOW" : formatTime12h(slot.startTime)}
                  </Text>
                  {slot.instituteBatchId ? <SyncBadge compact label="Synced" /> : null}
                </View>

                <Text numberOfLines={1} style={styles.subjectName}>
                  {sub?.name ?? "Class"}
                </Text>

                <Text numberOfLines={1} style={styles.range}>
                  {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                </Text>

                {slot.room ? (
                  <View style={styles.roomRow}>
                    <MapPin size={11} color={colors.textSubtle} />
                    <Text numberOfLines={1} style={styles.room}>
                      {slot.room}
                    </Text>
                  </View>
                ) : null}
              </GlassSurface>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: 10,
  },
  emptyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.divider,
  },
  emptyText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    color: colors.textMuted,
  },
  strip: {
    gap: 10,
    paddingRight: spacing.lg,
  },
  tile: {
    width: 176,
    padding: 14,
    gap: 5,
  },
  tilePast: {
    opacity: 0.56,
  },
  tileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  time: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 11,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
    flex: 1,
  },
  timeLive: {
    color: colors.cyan,
    letterSpacing: 0.8,
  },
  subjectName: {
    fontFamily: FONT_FAMILY.semiBold,
    fontSize: 14.5,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  range: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    color: colors.textMuted,
    fontVariant: ["tabular-nums"],
  },
  roomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  room: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    color: colors.textSubtle,
  },
});
