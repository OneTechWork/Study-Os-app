import * as React from "react";
import { connection } from "next/server";
import { getUserSubjects } from "@/lib/queries/subjects";
import { SubjectsManager } from "@/components/subjects/subjects-manager";
import { WorkspacePageSkeleton } from "@/components/layout/workspace-skeleton";

async function SubjectsContent() {
  await connection();

  const subjects = await getUserSubjects();

  return <SubjectsManager subjects={subjects} />;
}

export default function SubjectsPage() {
  return (
    <React.Suspense
      fallback={
        <WorkspacePageSkeleton kpiCount={3} bodyVariant="grid3" cardCount={3} />
      }
    >
      <SubjectsContent />
    </React.Suspense>
  );
}
