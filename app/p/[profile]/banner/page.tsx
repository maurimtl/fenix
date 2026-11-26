import { BannerEditor } from "@/components/banner-editor";
import { pageProfile } from "@/lib/http";
import { readBanner, readLogo } from "@/lib/store/banner";
import { hasOpenAiKey, priceLabel } from "@/lib/banner/openai";
import { promptWho } from "@/lib/start/progress";
import { prompts } from "@/lib/start/prompts";

export const dynamic = "force-dynamic";

export default async function BannerPage({ params }: { params: Promise<{ profile: string }> }) {
  const slug = await pageProfile((await params).profile);
  const [{ data, version }, who, logo] = await Promise.all([readBanner(slug), promptWho(slug), readLogo(slug)]);
  return <BannerEditor initial={data} initialVersion={version} hasKey={hasOpenAiKey()} hasLogo={logo !== null} price={priceLabel()} prompt={prompts.banner(who)} />;
}
