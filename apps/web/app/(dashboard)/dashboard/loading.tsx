import { PageSkeleton } from "@/components/loading/skeletons";

export default function OverviewLoading() {
  return <PageSkeleton title="Overview" band={true} rows={6} />;
}
