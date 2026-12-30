import { InfoPage } from "@/components/InfoPage";

export default function FaqPage() {
  return (
    <InfoPage
      eyebrow="Help"
      title="Frequently Asked Questions"
      sections={[
        { heading: "How do I place an order?", body: "Select your size and color on any product page, add it to your bag, and proceed to checkout. Both guest and registered customers can place orders." },
        { heading: "What payment methods are supported?", body: "Cash on Delivery is active across Bangladesh. bKash and Nagad manual transaction ID submissions are recorded as awaiting verification until confirmed by an administrator." },
        { heading: "How can I track my order?", body: "Visit the Track Order page and enter your MR420 order number together with the phone number used at checkout." },
      ]}
    />
  );
}
