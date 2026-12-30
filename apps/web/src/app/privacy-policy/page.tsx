import { InfoPage } from "@/components/InfoPage";

export default function PrivacyPolicyPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Privacy Policy"
      sections={[
        { heading: "Data We Collect", body: "We collect only the information required to process orders, manage customer accounts, and provide order tracking (name, phone, email, and delivery address)." },
        { heading: "Session & Security", body: "Authentication uses HttpOnly cookies with server-managed sessions and CSRF protection. Passwords are stored using bcrypt hashing." },
      ]}
    />
  );
}
