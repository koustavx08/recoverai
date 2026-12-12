import { PageSkeleton } from "@/components/loading/skeletons";

export default function AuditlogLoading() {
  return <PageSkeleton title="Audit log" band={true} rows={8} />;
}
