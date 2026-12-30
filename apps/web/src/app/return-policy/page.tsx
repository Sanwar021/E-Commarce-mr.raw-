import { InfoPage } from "@/components/InfoPage";

export default function ReturnPolicyPage() {
  return (
    <InfoPage
      eyebrow="Policy"
      title="Exchange & Return Policy"
      sections={[
        { heading: "Eligibility", body: "Items must be unworn, unwashed, and returned with original tags intact. Exact return windows and exchange conditions should be confirmed by your store administration before launch." },
        { heading: "How to Request an Exchange", body: "Contact customer support with your order number and the desired replacement size or color." },
      ]}
    />
  );
}
