import type { ParsedExamSyllabus, SyllabusChapter } from "@/types";
import { generateUuidV4 } from "./date-utils";

export const MAX_SYLLABUS_NOTES_LEN = 4000;

/**
 * Parses StudyOS `exams.syllabus_notes` which stores either legacy plain text
 * OR JSON `{ notes: string, chapters: [{ id, title, done }] }`.
 * Uses deterministic fallback IDs instead of Date.now() to avoid render churn.
 */
export function parseExamSyllabus(raw: string | null | undefined): ParsedExamSyllabus {
  if (!raw || !raw.trim()) {
    return { notes: "", chapters: [], hasStructuredFormat: false };
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith("{")) {
    return { notes: raw, chapters: [], hasStructuredFormat: false };
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      notes?: unknown;
      chapters?: unknown;
    };

    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.chapters)) {
      return { notes: raw, chapters: [], hasStructuredFormat: false };
    }

    const chapters: SyllabusChapter[] = [];
    for (let idx = 0; idx < parsed.chapters.length; idx += 1) {
      const ch = parsed.chapters[idx] as Record<string, unknown> | null;
      if (!ch || typeof ch !== "object") continue;
      const title = typeof ch.title === "string" ? ch.title.trim() : "";
      if (!title) continue;
      const id =
        typeof ch.id === "string" && ch.id.trim()
          ? ch.id.trim()
          : `ch-legacy-${idx}`;
      const done =
        typeof ch.done === "boolean"
          ? ch.done
          : typeof ch.completed === "boolean"
            ? ch.completed
            : false;
      chapters.push({ id, title: title.slice(0, 120), done });
    }

    const notes = typeof parsed.notes === "string" ? parsed.notes : "";
    return {
      notes,
      chapters,
      hasStructuredFormat: true,
    };
  } catch {
    return { notes: raw, chapters: [], hasStructuredFormat: false };
  }
}

export function calculateChecklistReadiness(
  chapters: SyllabusChapter[],
  fallbackReadiness = 0,
): number {
  if (chapters.length === 0) {
    return Math.max(0, Math.min(100, Math.round(fallbackReadiness)));
  }
  const doneCount = chapters.filter((c) => c.done).length;
  return Math.round((doneCount / chapters.length) * 100);
}

export function serializeExamSyllabus(
  notes: string,
  chapters: SyllabusChapter[],
): { ok: true; serialized: string | null; readiness: number | null } | { ok: false; error: string } {
  const cleanNotes = notes.trim();
  const cleanChapters = chapters
    .map((c) => ({
      id: (c.id || generateUuidV4()).trim(),
      title: c.title.trim().slice(0, 120),
      done: Boolean(c.done),
    }))
    .filter((c) => c.title.length > 0);

  if (cleanChapters.length === 0) {
    if (cleanNotes.length > MAX_SYLLABUS_NOTES_LEN) {
      return {
        ok: false,
        error: `Syllabus notes cannot exceed ${MAX_SYLLABUS_NOTES_LEN} characters.`,
      };
    }
    return {
      ok: true,
      serialized: cleanNotes || null,
      readiness: null,
    };
  }

  const serialized = JSON.stringify({
    notes: cleanNotes,
    chapters: cleanChapters,
  });

  if (serialized.length > MAX_SYLLABUS_NOTES_LEN) {
    return {
      ok: false,
      error: "Combined syllabus notes and chapters exceed the 4,000-character limit.",
    };
  }

  return {
    ok: true,
    serialized,
    readiness: calculateChecklistReadiness(cleanChapters),
  };
}

/**
 * Splits bulk chapter text by newlines ONLY (preserving commas inside chapter names —
 * fixes web audit bug!).
 */
export function parseBulkChaptersInput(raw: string): SyllabusChapter[] {
  return raw
    .split(/\r?\n+/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((line) => line.length > 0)
    .map((title) => ({
      id: generateUuidV4(),
      title: title.slice(0, 120),
      done: false,
    }));
}
