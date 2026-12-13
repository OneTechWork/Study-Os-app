"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Building2,
  Loader2,
  MapPin,
  Palette,
  Tag,
  User,
} from "lucide-react";
import type { SubjectColor } from "@/types";
import { cn } from "@/lib/utils";
import { AVATAR_ACCENT_OPTIONS } from "@/lib/constants/settings";
import type { InstituteSettingsData } from "@/lib/queries/institute-settings";
import { updateInstituteProfileAction } from "@/lib/actions/institute-settings";
import {
  DOT_GLOW_CLASSES,
  FloatingSaveBar,
  MONOGRAM_GLOW_STYLES,
  getInitials,
  type SettingsBanner,
} from "@/components/settings/settings-shared";

const COACHING_TYPES = [
  "Coaching Institute",
  "Individual Tuition",
  "School / College",
  "Test Prep Academy",
];

export interface InstituteProfileTabProps {
  data: InstituteSettingsData;
  onBanner: (banner: SettingsBanner) => void;
}

export function InstituteProfileTab({
  data,
  onBanner,
}: InstituteProfileTabProps) {
  const router = useRouter();

  const initialName = data.institute.name;
  const initialTeacherName = data.teacherName;
  const initialCoachingType =
    data.institute.coachingType?.trim() || "Coaching Institute";
  const initialCity = data.institute.city ?? "";
  const initialSubjects = data.institute.subjects.join(", ");
  const initialBio = data.bio;
  const initialColor = data.avatarColor;

  const coachingTypeOptions = React.useMemo(
    () =>
      COACHING_TYPES.includes(initialCoachingType)
        ? COACHING_TYPES
        : [initialCoachingType, ...COACHING_TYPES],
    [initialCoachingType],
  );

  const [instituteName, setInstituteName] = React.useState(initialName);
  const [teacherName, setTeacherName] = React.useState(initialTeacherName);
  const [coachingType, setCoachingType] = React.useState(initialCoachingType);
  const [city, setCity] = React.useState(initialCity);
  const [subjectsInput, setSubjectsInput] = React.useState(initialSubjects);
  const [bio, setBio] = React.useState(initialBio);
  const [avatarColor, setAvatarColor] =
    React.useState<SubjectColor>(initialColor);
  const [isSaving, setIsSaving] = React.useState(false);

  React.useEffect(() => {
    setInstituteName(data.institute.name);
    setTeacherName(data.teacherName);
    setCoachingType(
      data.institute.coachingType?.trim() || "Coaching Institute",
    );
    setCity(data.institute.city ?? "");
    setSubjectsInput(data.institute.subjects.join(", "));
    setBio(data.bio);
    setAvatarColor(data.avatarColor);
  }, [
    data.institute.name,
    data.teacherName,
    data.institute.coachingType,
    data.institute.city,
    data.institute.subjects,
    data.bio,
    data.avatarColor,
  ]);

  const isDirty =
    instituteName !== initialName ||
    teacherName !== initialTeacherName ||
    coachingType !== initialCoachingType ||
    city !== initialCity ||
    subjectsInput !== initialSubjects ||
    bio !== initialBio ||
    avatarColor !== initialColor;

  const handleDiscard = () => {
    setInstituteName(initialName);
    setTeacherName(initialTeacherName);
    setCoachingType(initialCoachingType);
    setCity(initialCity);
    setSubjectsInput(initialSubjects);
    setBio(initialBio);
    setAvatarColor(initialColor);
    onBanner(null);
  };

  const handleSaveProfile = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isSaving) return;

    onBanner(null);
    setIsSaving(true);
    try {
      const result = await updateInstituteProfileAction({
        name: instituteName,
        teacherName,
        coachingType,
        city,
        subjects: subjectsInput,
        bio,
        avatarColor,
      });

      if (!result.success) {
        onBanner({
          type: "error",
          message: result.error ?? "Unable to save institute profile.",
        });
      } else {
        onBanner({
          type: "success",
          message: result.message ?? "Institute & founder profile saved.",
        });
        setInstituteName(instituteName.trim());
        setTeacherName(teacherName.trim());
        setCity(city.trim());
        setBio(bio.trim());
        router.refresh();
      }
    } catch {
      onBanner({
        type: "error",
        message: "Network error while saving institute profile.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live Monogram & Accent Ring Card */}
      <section className="glass-card relative overflow-hidden rounded-3xl p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/20 blur-2xl"
        />

        <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-3.5 sm:flex-row">
            <div
              className={cn(
                "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border font-mono text-xl font-bold transition-all",
                MONOGRAM_GLOW_STYLES[avatarColor],
              )}
            >
              {getInitials(instituteName || "Institute")}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <h2 className="truncate text-base font-bold text-white">
                  {instituteName || "Coaching Institute"}
                </h2>
                {coachingType.trim() && (
                  <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200">
                    {coachingType.trim()}
                  </span>
                )}
                {city.trim() && (
                  <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                    {city.trim()}
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-xs text-slate-400">
                {data.email}
                {teacherName.trim() ? ` • ${teacherName.trim()}` : ""}
              </p>
            </div>
          </div>

          {/* Accent Color Ring Picker */}
          <div className="shrink-0">
            <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-300 sm:justify-end">
              <Palette className="h-3.5 w-3.5 text-violet-300" />
              <span>Monogram Glow</span>
            </p>
            <div className="flex items-center gap-2">
              {AVATAR_ACCENT_OPTIONS.map((option) => {
                const dotGlow =
                  DOT_GLOW_CLASSES[option.value] ?? DOT_GLOW_CLASSES.violet;
                const selected = avatarColor === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={`Select ${option.label} monogram accent`}
                    onClick={() => setAvatarColor(option.value)}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border transition-transform cursor-pointer",
                      selected
                        ? "scale-110 border-white ring-2 ring-violet-400/60"
                        : "border-white/10 opacity-75 hover:opacity-100",
                    )}
                  >
                    <span className={cn("h-4 w-4 rounded-full", dotGlow)} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Institute & Founder Identity Form */}
      <section className="glass-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-white/[0.08] pb-4">
          <h3 className="text-sm font-bold tracking-tight text-white">
            Institute &amp; Founder Identity
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Shown on your student invite link card, synced timetables &amp;
            coaching alerts
          </p>
        </div>

        <form
          id="institute-profile-form"
          onSubmit={handleSaveProfile}
          className="mt-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inst-name"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-violet-200/90"
              >
                <Building2 className="h-3.5 w-3.5 text-violet-300" />
                <span>
                  Institute / Coaching Name{" "}
                  <span className="text-rose-400">*</span>
                </span>
              </label>
              <input
                id="inst-name"
                type="text"
                required
                minLength={2}
                maxLength={120}
                disabled={isSaving}
                value={instituteName}
                onChange={(e) => setInstituteName(e.target.value)}
                placeholder="e.g. Apex Science Academy"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="inst-teacher"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-violet-200/90"
              >
                <User className="h-3.5 w-3.5 text-violet-300" />
                <span>
                  Teacher / Founder Full Name{" "}
                  <span className="text-rose-400">*</span>
                </span>
              </label>
              <input
                id="inst-teacher"
                type="text"
                required
                minLength={2}
                maxLength={100}
                disabled={isSaving}
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                placeholder="e.g. Prof. R. Verma"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inst-type"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300"
              >
                <Tag className="h-3.5 w-3.5 text-cyan-300" />
                <span>Coaching Type</span>
              </label>
              <select
                id="inst-type"
                disabled={isSaving}
                value={coachingType}
                onChange={(e) => setCoachingType(e.target.value)}
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-[#0e1529] px-3.5 text-sm text-white transition-all focus:border-violet-400/65 focus:outline-none disabled:opacity-60"
              >
                {coachingTypeOptions.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="inst-city"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300"
              >
                <MapPin className="h-3.5 w-3.5 text-cyan-300" />
                <span>City</span>
              </label>
              <input
                id="inst-city"
                type="text"
                maxLength={80}
                disabled={isSaving}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Kota / New Delhi"
                className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="inst-subjects"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300"
            >
              <BookOpen className="h-3.5 w-3.5 text-violet-300" />
              <span>Subjects Taught (Comma-Separated)</span>
            </label>
            <input
              id="inst-subjects"
              type="text"
              disabled={isSaving}
              value={subjectsInput}
              onChange={(e) => setSubjectsInput(e.target.value)}
              placeholder="e.g. Physics, Chemistry, Mathematics"
              className="h-11 w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Displayed on your public invite link card and quick-suggested in
              Homework &amp; Tests.
            </p>
          </div>

          <div>
            <label
              htmlFor="inst-bio"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Coaching Tagline / Focus{" "}
              <span className="text-slate-500">(Optional)</span>
            </label>
            <textarea
              id="inst-bio"
              rows={3}
              maxLength={300}
              disabled={isSaving}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write your institute motto, exam focus (JEE / NEET / Boards), or batch highlights..."
              className="w-full rounded-2xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 backdrop-blur-md transition-all focus:border-violet-400/65 focus:bg-violet-500/[0.07] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex items-center justify-end border-t border-white/[0.08] pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-violet-300/45 bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 px-5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.55),inset_0_1px_1px_rgba(255,255,255,0.3)] transition-all hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Saving Profile...</span>
                </>
              ) : (
                "Save Profile"
              )}
            </button>
          </div>
        </form>
      </section>

      <FloatingSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        saveLabel="Save Profile"
        onDiscard={handleDiscard}
        formId="institute-profile-form"
      />
    </div>
  );
}
