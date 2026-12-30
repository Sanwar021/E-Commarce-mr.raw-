import { InfoPage } from "@/components/InfoPage";

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms & Conditions"
      sections={[
        { heading: "Pricing & Availability", body: "All prices are displayed in BDT (৳) and verified server-side during checkout. Inventory is reserved atomically inside database transactions." },
        { heading: "Demo Environment Notice", body: "This repository includes demo product entries and placeholder contact information intended for development and review." },
      ]}
    />
  );
}
