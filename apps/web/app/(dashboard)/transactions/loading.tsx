import { PageSkeleton } from "@/components/loading/skeletons";

export default function PaymentsLoading() {
  return <PageSkeleton title="Payments" band={false} rows={8} />;
}
