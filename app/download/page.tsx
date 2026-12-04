import { DownloadView } from "@/components/marketing/download-view";
import { getCachedTotalVerifiedQuestionCount } from "@/lib/server/public-data";

export const revalidate = 3600;

export default async function DownloadPage() {
  const verifiedCount = await getCachedTotalVerifiedQuestionCount();
  return <DownloadView verifiedCount={verifiedCount} />;
}
