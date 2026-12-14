import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What personal data Collabo keeps, why, who sees it, and what you can ask for.",
};

const SECTIONS: LegalSection[] = [
  {
    id: "data",
    title: "What we keep",
    body: [
      [
        "Account: username, email, role and, if you use one, a password. The password is stored as a bcrypt hash, so nobody can read it. With Google sign-in we receive your name, email and picture.",
        "Profile: what you choose to add, such as bio, photos, phone number, city, prices and social links.",
        "Work: campaigns, messages, files, contracts, signatures, calendar, orders, costs and bills.",
        "Public numbers from the social accounts and posts you link, such as followers and views.",
        "Safety records: sign-ins, failed sign-ins and blocked tries. Emails and network addresses in them are scrambled.",
      ],
      "We do not store card numbers.",
    ],
  },
  { id: "why", title: "Why we use it", body: [["To run your account and the features you use.", "To let brands, agencies and creators find each other.", "To send the reminders you set and messages about your account.", "To stop misuse and fix problems."], "We do not sell personal data, and we show no outside advertising."] },
  {
    id: "who",
    title: "Who can see it",
    body: [
      ["Other signed-in members can see your public profile.", "People in the same campaign, company, chat or file see what is shared there. Costs and fees are shown only to those with access."],
      "These companies process data for us, and some keep it outside Vietnam:",
      ["MongoDB Atlas: the database.", "Cloudinary: images, videos and files.", "Google: sign-in, and Gemini for AI features.", "Our email provider: sign-up codes and reminder emails.", "Stripe: card payments, once they are switched on."],
    ],
  },
  { id: "ai", title: "AI features", body: ["When you use AI search, your question and up to 30 matching public profiles go to Google Gemini. When AI reads comments or a cost file, that text goes there too. When AI reads an order file, customer names, phone numbers and addresses are hidden in your browser first.", "AI gives suggestions. It does not make decisions about you without a person."] },
  { id: "cookies", title: "Cookies and link visits", body: ["We use only the cookies needed to keep you signed in. Your theme choice stays in your browser. We use no advertising or tracking cookies.", "When someone opens a campaign's tracking link, we count the visit. To count one person once a day, we keep a scrambled mark for two days. It cannot be turned back into an address."] },
  { id: "time", title: "How long we keep it", body: [["Account and work data: until you ask us to delete it.", "Safety records: 90 days.", "Bills and signed contracts: as long as the law asks, also after an account is closed."]] },
  { id: "rights", title: "Your rights", body: ["Vietnam's Personal Data Protection Law (91/2025/QH15) and similar laws give you rights over your data. You can ask us to:", ["show you the data we have about you or give you a copy,", "correct it,", "delete it, limit how we use it, or stop using it,", "take back your consent at any time."], "You can change most of your data on your profile page. For the rest, contact us. If you are not happy with our answer, you can complain to the authorities."] },
  { id: "safety", title: "How we protect it", body: ["Connections are encrypted, passwords are hashed, keys of connected shops are encrypted, and the server checks who you are on every request for private data. We limit repeated sign-in tries and keep a security log. No system is perfectly safe. If a leak puts you at risk, we will tell you and the authorities as the law asks."] },
  { id: "children", title: "Children", body: ["Collabo is for people aged 18 and over, or younger creators whose parent or guardian agrees. If a child gave us data without that, contact us and we will delete it."] },
  { id: "contact", title: "Changes and contact", body: ["If we change this policy in a way that matters to you, we tell you in the app or by email first. To contact us, reply to any email you receive from Collabo."] },
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" intro="This page says what personal data Collabo keeps, why we need it, who can see it and what you can ask us to do." sections={SECTIONS} other={{ href: "/terms", label: "Terms of Service" }} />;
}
