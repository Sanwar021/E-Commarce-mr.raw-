import { InfoPage } from "@/components/InfoPage";
import { founderCampaign } from "@/lib/founderCampaign";

export default function AboutPage() {
  return (
    <InfoPage
      eyebrow="Brand"
      title="About MR RAW420"
      portrait={{ src: founderCampaign.cafe.file, alt: founderCampaign.cafe.alt }}
      sections={[
        { heading: "Our Identity", body: "MR RAW420 is a modern Bangladeshi men's fashion house focused on clean silhouettes, disciplined tailoring, and dependable everyday garments—from heavyweight tees and outerwear to refined Panjabis, Kurtas, and Jubbas." },
        { heading: "Design Philosophy", body: "We prioritize proportion, fabric hand-feel, and understated details over loud graphics. Every piece is crafted to pair effortlessly across work, travel, and festive occasions." },
        { heading: "Notice", body: "Store contact details, policies, and catalogue items shown here are demo configuration values and can be customized from the Admin Dashboard." },
      ]}
    />
  );
}
