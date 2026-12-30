import { InfoPage } from "@/components/InfoPage";

export default function ShippingPolicyPage() {
  return (
    <InfoPage
      eyebrow="Policy"
      title="Shipping & Delivery Policy"
      sections={[
        { heading: "Delivery Zones & Charges", body: "Delivery charges inside and outside Dhaka are dynamically loaded from Admin Settings and calculated authoritatively on the server during checkout." },
        { heading: "Estimated Delivery Time", body: "Actual courier timelines depend on district and order volume. Configure your store's official ETA commitments in Admin → Settings before going live." },
      ]}
    />
  );
}
