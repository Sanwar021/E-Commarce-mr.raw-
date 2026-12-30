import { InfoPage } from "@/components/InfoPage";

export default function ContactPage() {
  return (
    <InfoPage
      eyebrow="Support"
      title="Contact Us"
      sections={[
        { heading: "Customer Support", body: "Email: support@mrraw420.example (update in Admin → Settings → Brand). Phone: +880 1XXX-XXXXXX (configure in Admin)." },
        { heading: "Showroom & Office", body: "Dhaka, Bangladesh (placeholder address — update via Admin Settings before production launch)." },
        { heading: "Order Assistance", body: "Have your order number (MR420-...) ready when reaching out about sizing, delivery, or payment verification." },
      ]}
    />
  );
}
