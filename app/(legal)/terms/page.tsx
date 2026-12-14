import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { CREATOR_FEE, FREE_CREATORS, MAX_UNPAID_CREATORS, PRICES } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for using Collabo as a brand, an agency or a creator.",
};

const SECTIONS: LegalSection[] = [
  { id: "service", title: "What Collabo does", body: ["Collabo is a workspace where brands, agencies and creators (KOL/KOC) find each other, agree on work, run campaigns and measure results. Collabo is not a party to the deals members make with each other, and does not employ any creator."] },
  {
    id: "account",
    title: "Your account",
    body: [["You must be at least 18, or have a parent or guardian who agrees to these terms for you.", "Give true information and keep your password to yourself. You are responsible for what happens in your account.", "If you act for a company, you confirm that you are allowed to.", "Tell us right away if you think someone else is using your account."]],
  },
  {
    id: "fees",
    title: "Plans and fees",
    body: [
      "Creating an account, sending invitations and applying to campaigns are free.",
      [
        `The first ${FREE_CREATORS} creators in each campaign are free. After that, the brand pays $${CREATOR_FEE} once for each creator who joins. A creator who leaves and comes back is not charged again.`,
        `When ${MAX_UNPAID_CREATORS} creators are unpaid, the campaign cannot invite or approve anyone until the brand pays.`,
        `Pro costs $${PRICES.company.month} a month for a company and $${PRICES.creator.month} a month for a creator, or less when paid yearly. It is optional.`,
        "Collabo takes no commission from the money a brand pays a creator or an agency.",
      ],
      "Collabo is still in its test phase. Payments on the site are simulated and no real money is taken. We will tell members before real payments start.",
    ],
  },
  {
    id: "campaigns",
    title: "Campaigns, contracts and payments between members",
    body: [["A contract signed in Collabo is between the members who sign it. Read it before you sign.", "Brands must pay what they agreed. Creators must deliver what they agreed, on time.", "Numbers such as views, sales and forecasts come from members and outside services. They can be late or wrong, so check them before you decide on money.", "AI features can make mistakes. Check AI results before you use them."]],
  },
  {
    id: "content",
    title: "Your content",
    body: ["You keep the rights to everything you upload. You let Collabo store and show it only to run the service for you and the people you share it with.", "Upload only what you have the right to use. Who may use the final campaign content, where and for how long, is set in the contract between the brand and the creator."],
  },
  {
    id: "rules",
    title: "What is not allowed",
    body: [["Fake profiles, fake followers, fake orders or fake results.", "Content that is illegal, hateful, sexual about minors, or that breaks someone's rights.", "Advertising that hides that it is paid, or that the law does not allow.", "Spam, scams, or collecting other members' data.", "Breaking into Collabo, getting around its limits, or uploading harmful files."]],
  },
  { id: "ending", title: "Closing an account", body: ["You can stop using Collabo at any time and ask us to close your account. We may limit or close an account that breaks these terms. When we can, we tell you why first. Fees that are already owed stay owed, and signed contracts stay valid between the members."] },
  { id: "liability", title: "Our responsibility", body: ["We work to keep Collabo safe and available, but we cannot promise that it never fails. As far as the law allows, Collabo is not responsible for deals between members, for lost profit, or for outside services such as social networks, shops and banks. Nothing here removes rights that the law gives you."] },
  { id: "changes", title: "Changes and law", body: ["We may update these terms. If a change matters to you, we tell you in the app or by email before it starts.", "These terms follow the law of Vietnam. Please contact us first, so we can try to solve a problem together before it goes to court."] },
  { id: "contact", title: "Contact", body: ["Reply to any email you receive from Collabo."] },
];

export default function TermsPage() {
  return <LegalPage title="Terms of Service" intro="These are the rules for using Collabo. By creating an account you agree to them." sections={SECTIONS} other={{ href: "/privacy", label: "Privacy Policy" }} />;
}
