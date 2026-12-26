import { Checker } from "@/components/Checker";
import { buildHomeJsonLd } from "@/lib/seo";

export default function Home() {
  const jsonLd = buildHomeJsonLd();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Checker />
    </>
  );
}
