import { PageShell } from "@/components/ui/page-shell";
import { Surface } from "@/components/ui/surface";

export default function CrmRdvDetailLoading() {
  return (
    <PageShell>
      <div className="space-y-2">
        <div className="h-4 w-32 animate-pulse rounded bg-msk-ink/8" />
        <div className="h-7 w-64 animate-pulse rounded bg-msk-ink/10" />
      </div>
      <Surface className="space-y-4 p-6">
        <div className="h-5 w-40 animate-pulse rounded bg-msk-ink/8" />
        <div className="h-7 w-80 animate-pulse rounded bg-msk-ink/10" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-12 animate-pulse rounded-lg bg-msk-ink/6" />
          <div className="h-12 animate-pulse rounded-lg bg-msk-ink/6" />
          <div className="h-12 animate-pulse rounded-lg bg-msk-ink/6" />
          <div className="h-12 animate-pulse rounded-lg bg-msk-ink/6" />
        </div>
      </Surface>
      <div className="grid gap-5 lg:grid-cols-2">
        <Surface className="h-32 animate-pulse bg-white p-6" />
        <Surface className="h-32 animate-pulse bg-white p-6" />
      </div>
    </PageShell>
  );
}
