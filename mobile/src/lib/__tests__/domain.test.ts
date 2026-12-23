import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDaysToDateKey,
  formatRepeatDaysLabel,
  formatTime12h,
  getDaysDifferenceFromKeys,
  getMondayIndexFromDateKey,
  isValidDateKey,
} from "../date-utils";
import {
  calculateChecklistReadiness,
  parseBulkChaptersInput,
  parseExamSyllabus,
  serializeExamSyllabus,
} from "../exams-logic";
import { splitSessionAcrossMidnights } from "../sessions-logic";
import {
  isTaskCompletedOnDate,
  isTaskOverdue,
  validateAndBuildTaskPayload,
} from "../tasks-logic";
import { computeWorkspaceAnalytics } from "../analytics-logic";
import { generateSmartPlan } from "../smart-plan-logic";
import { parseBulkVaultInput, parseVaultImportJson } from "../vault-logic";

describe("date-utils", () => {
  it("validates real calendar dates and rejects invalid ones like Feb 31", () => {
    assert.equal(isValidDateKey("2026-12-23"), true);
    assert.equal(isValidDateKey("2024-02-29"), true);
    assert.equal(isValidDateKey("2026-02-29"), false);
    assert.equal(isValidDateKey("2026-02-31"), false);
    assert.equal(isValidDateKey("2026-13-01"), false);
  });

  it("shifts date keys and computes weekday indices accurately", () => {
    assert.equal(addDaysToDateKey("2026-12-31", 1), "2027-01-01");
    assert.equal(getDaysDifferenceFromKeys("2026-12-25", "2026-12-23"), 2);
    // 2026-12-23 is Wednesday (index 2 on Mon=0..Sun=6)
    assert.equal(getMondayIndexFromDateKey("2026-12-23"), 2);
  });

  it("formats 24h times and repeat day labels", () => {
    assert.equal(formatTime12h("00:05"), "12:05 AM");
    assert.equal(formatTime12h("13:30"), "1:30 PM");
    assert.equal(formatRepeatDaysLabel([0, 1, 2, 3, 4, 5]), "Mon–Sat");
    assert.equal(formatRepeatDaysLabel([0, 1, 2, 3, 4, 5, 6]), "Every Day");
  });
});

describe("tasks-logic", () => {
  it("preserves today completion when editing a recurring task (audit bug fix)", () => {
    const res = validateAndBuildTaskPayload({
      title: "Morning Revision",
      priority: "high",
      status: "pending", // DB always stores pending for recurring tasks
      repeatDays: [0, 1, 2, 3, 4], // includes Wed (2)
      preserveLastCompletedDate: "2026-12-23", // Wednesday
      todayKey: "2026-12-23",
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.payload.status, "pending");
      assert.equal(res.payload.due_date, null);
      assert.equal(res.payload.last_completed_date, "2026-12-23");
    }
  });

  it("rejects impossible calendar due dates", () => {
    const res = validateAndBuildTaskPayload({
      title: "Impossible Due Date",
      priority: "medium",
      dueDate: "2026-02-31",
      todayKey: "2026-12-23",
    });
    assert.equal(res.ok, false);
  });

  it("evaluates completion and overdue states accurately", () => {
    const task = {
      id: "t1",
      subjectId: null,
      title: "Homework",
      description: "",
      dueDate: "2026-12-20",
      priority: "high" as const,
      status: "pending" as const,
      repeatDays: null,
      lastCompletedDate: null,
      broadcastId: null,
      instituteName: null,
      createdAt: "2026-12-19T00:00:00Z",
    };
    assert.equal(isTaskOverdue(task, "2026-12-23"), true);
    assert.equal(isTaskCompletedOnDate(task, "2026-12-23"), false);
  });
});

describe("exams-logic", () => {
  it("parses plain text and structured JSON with deterministic fallback IDs", () => {
    const plain = parseExamSyllabus("Focus on chapters 1-3");
    assert.equal(plain.hasStructuredFormat, false);
    assert.equal(plain.notes, "Focus on chapters 1-3");

    const structured = parseExamSyllabus(
      JSON.stringify({ notes: "Revise formulas", chapters: [{ title: "Optics", completed: true }] }),
    );
    assert.equal(structured.hasStructuredFormat, true);
    assert.equal(structured.chapters[0].id, "ch-legacy-0");
    assert.equal(structured.chapters[0].done, true);
    assert.equal(calculateChecklistReadiness(structured.chapters), 100);
  });

  it("preserves commas inside chapter titles on bulk newline import (audit bug fix)", () => {
    const chapters = parseBulkChaptersInput("Work, Energy & Power\n- Laws of Motion, Friction");
    assert.equal(chapters.length, 2);
    assert.equal(chapters[0].title, "Work, Energy & Power");
    assert.equal(chapters[1].title, "Laws of Motion, Friction");
  });

  it("enforces 4000-character syllabus JSON limit", () => {
    const res = serializeExamSyllabus("a".repeat(4001), []);
    assert.equal(res.ok, false);
  });
});

describe("sessions-logic", () => {
  it("splits an overnight study session cleanly across local midnight in Asia/Kolkata", () => {
    // 2026-12-23 23:30 IST = 2026-12-23T18:00:00Z
    const startMs = Date.parse("2026-12-23T18:00:00.000Z");
    const chunks = splitSessionAcrossMidnights(startMs, 90, "Asia/Kolkata");
    assert.equal(chunks.length, 2);
    assert.equal(chunks[0].duration_minutes, 30);
    assert.equal(chunks[1].duration_minutes, 60);
    assert.equal(chunks[1].started_at, "2026-12-23T18:30:00.000Z");
  });
});

describe("analytics-logic", () => {
  it("preserves 0.5h daily goal, ignores <=0 sessions, and excludes future week leakage", () => {
    const now = new Date("2026-12-23T10:00:00.000Z"); // Wed in IST
    const out = computeWorkspaceAnalytics({
      profile: {
        id: "u1",
        email: "a@b.com",
        emailConfirmedAt: null,
        fullName: "Test",
        className: "12",
        schoolName: "",
        streamOrBoard: "",
        academicYear: "2026–27",
        bio: "",
        avatarColor: "violet",
        dailyGoalHours: 0.5,
        defaultFocusMinutes: 25,
        defaultBreakMinutes: 5,
        strictLockdownDefault: true,
        alarmSoundEnabled: true,
        examAlertDays: 7,
        defaultPeriodMinutes: 60,
        timezone: "Asia/Kolkata",
        role: "student",
        studentSyncKey: null,
        connectedInstitutes: [],
        createdAt: "2026-12-01T00:00:00Z",
      },
      subjects: [
        {
          id: "s1",
          name: "Physics",
          code: "PHY",
          color: "violet",
          teacher: "",
          targetHoursPerWeek: 6,
          completedHoursThisWeek: 0,
          createdAt: "2026-12-01T00:00:00Z",
        },
      ],
      timetable: [],
      tasks: [],
      exams: [],
      sessions: [
        { id: "1", subjectId: "s1", durationMinutes: 60, startedAt: "2026-12-23T06:00:00Z", completedAt: null },
        { id: "2", subjectId: "s1", durationMinutes: 45, startedAt: "2026-12-22T06:00:00Z", completedAt: null },
        { id: "3", subjectId: "s1", durationMinutes: 0, startedAt: "2026-12-23T07:00:00Z", completedAt: null },
        { id: "4", subjectId: "s1", durationMinutes: 120, startedAt: "2027-01-10T06:00:00Z", completedAt: null },
      ],
      timeZone: "Asia/Kolkata",
      now,
    });

    assert.equal(out.dailyGoalHours, 0.5);
    assert.equal(out.focusedTodayMinutes, 60);
    assert.equal(out.focusedWeekMinutes, 105);
    assert.equal(out.totalSessionsCount, 3); // excludes 0-minute session
    assert.equal(out.studyStreakDays, 2);
  });
});

describe("smart-plan & vault-storage", () => {
  it("generates Smart Plan blocks with recovery breaks", () => {
    const blocks = generateSmartPlan({
      availableHours: 2,
      shuffleSeed: 0,
      todayKey: "2026-12-23",
      todayMondayIdx: 2,
      startMinutesFromMidnight: 16 * 60,
      subjects: [],
      tasks: [],
      exams: [
        {
          id: "e1",
          subjectId: null,
          title: "Physics Unit Test",
          examDate: "2026-12-25",
          startTime: "09:00",
          room: "",
          syllabusNotes: "",
          readinessPercent: 30,
          broadcastId: null,
          instituteName: null,
          createdAt: "2026-12-20T00:00:00Z",
        },
      ],
    });
    assert.ok(blocks.length >= 2);
    assert.equal(blocks[0].kind, "exam");
    assert.ok(blocks.some((b) => b.kind === "break"));
  });

  it("reports skipped malformed lines on bulk Vault paste and parses JSON backups", () => {
    const parsed = parseBulkVaultInput({
      rawText: "Gauss Law :: q/eps0\nBad Line Without Separator\nF :: ma",
      subjectId: null,
      subjectName: "Physics",
      category: "formula",
    });
    assert.equal(parsed.items.length, 2);
    assert.equal(parsed.skippedLines, 1);

    const imp = parseVaultImportJson(JSON.stringify({ items: parsed.items }));
    assert.equal(imp.ok, true);
    if (imp.ok) assert.equal(imp.items.length, 2);
  });
});
