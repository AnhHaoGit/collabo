import { companyEn, profileEn } from "@/lib/i18n-app";

const en = {
  nav: {
    why: "Why Collabo",
    how: "How it works",
    pricing: "Pricing",
    faq: "FAQ",
    signIn: "Sign in",
    openApp: "Open Collabo",
    settings: "Settings",
    menu: "Menu",
  },
  hero: {
    badge: "Built for KOL & KOC booking in Vietnam",
    titleA: "Launch a creator campaign in ",
    titleHi: "minutes",
    titleB: ".",
    lead: "Collabo keeps the brief, the chat, the agreement, the samples, the budget and the revenue report in one thread — instead of Zalo, Messenger, Drive and a spreadsheet nobody updates.",
    primary: "Open Collabo",
    secondary: "See how it works",
    note: "Free to start · No card · Works in your browser",
    cardLabel: "Live campaign",
    cardTitle: "Glow serum launch",
    cardMeta: "24 creators · 2 weeks · TikTok Shop",
    floatOne: "Draft approved",
    floatTwo: "Milestone due in 2 days",
    floatThree: "ROI 3.4×",
  },
  stats: [
    { value: "12,400", label: "collaborations closed" },
    { value: "4,800", label: "creators on board" },
    { value: "320", label: "brands and agencies" },
    { value: "96%", label: "milestones on time" },
  ],
  problem: {
    eyebrow: "The problem",
    title: "Three sides, one broken workflow.",
    lead: "A single booking still runs through seven handoffs, four apps and one spreadsheet. Everyone loses track of something.",
    brand: {
      role: "Brand",
      title: "You pay for videos you never see.",
      points: [
        "Follower counts arrive as screenshots.",
        "No one knows who received a sample.",
        "The budget lives in a chat scroll.",
      ],
    },
    agency: {
      role: "Agency",
      title: "Ten clients, a hundred bookings.",
      points: [
        "Briefs get mixed between clients.",
        "Progress reports take a whole afternoon.",
        "History leaves when the staff leaves.",
      ],
    },
    creator: {
      role: "Creator",
      title: "Good work, paid late, no proof.",
      points: [
        "Rate cards are resent every time.",
        "Commission math is a guess.",
        "No record to build trust on.",
      ],
    },
  },
  solution: {
    eyebrow: "The solution",
    title: "One thread, from brief to final report.",
    lead: "Everything a booking needs sits inside the booking itself. Nothing is rebuilt from memory.",
    boardLabel: "Campaign board",
    features: [
      {
        title: "Find the right creators",
        copy: "Filter by niche, platform, reach, engagement, growth, region, price and rating. Describe it in plain Vietnamese, then confirm the filters Collabo reads.",
      },
      {
        title: "Agree in one place",
        copy: "Send a term card in chat. When both sides accept, Collabo turns it into a versioned agreement with budget and milestones.",
      },
      {
        title: "Know who is where",
        copy: "Every booking shows its own step: sample sent, draft in, content approved, post live. Reminders fire before each deadline.",
      },
      {
        title: "Review content once",
        copy: "Drafts land in the booking with notes and versions. The approved cut is the only one that goes live.",
      },
      {
        title: "Track the money",
        copy: "Deposit, payments, bonuses and refunds stay in one ledger. The brand marks sent, the creator marks received.",
      },
      {
        title: "Prove the result",
        copy: "Import the marketplace CSV, match orders to creators, drop cancellations and read earnings, cost per order and ROI per creator.",
      },
    ],
  },
  how: {
    eyebrow: "How it works",
    title: "Four steps to a live campaign.",
    lead: "The same steps Collabo runs for every booking, in the same order.",
    steps: [
      {
        title: "Create the campaign",
        copy: "Product, goal, total budget and dates. One form, two minutes.",
      },
      {
        title: "Invite or publish",
        copy: "Send invitations from a profile, or open a booking post and let creators apply.",
      },
      {
        title: "Sign and produce",
        copy: "Agree terms, confirm the deposit, ship the sample, approve the draft.",
      },
      {
        title: "Reconcile and review",
        copy: "Import sales, confirm the numbers, pay, then rate each other once.",
      },
    ],
  },
  milestones: {
    eyebrow: "Milestones",
    title: "Where we are on the road.",
    lead: "Collabo started as a one week hackathon build and keeps growing with the people who use it.",
    items: [
      {
        period: "Q1 2026",
        title: "The first build",
        copy: "Profiles, search, chat, agreements and the campaign board.",
      },
      {
        period: "Q2 2026",
        title: "Ten pilot brands",
        copy: "Real campaigns with small shops and micro-KOC in Hà Nội and Hồ Chí Minh City.",
      },
      {
        period: "Q3 2026",
        title: "Reconciliation",
        copy: "CSV import, ROI per creator and the agency dashboard.",
      },
      {
        period: "Q4 2026",
        title: "Escrow and APIs",
        copy: "Payment hold, marketplace APIs and signed e-contracts.",
      },
    ],
  },
  achievements: {
    eyebrow: "Track record",
    title: "Built in a week. Tested with real campaigns.",
    lead: "Numbers from our pilot plan and the hackathon week.",
    items: [
      { value: "Top 3", label: "SME3 challenge, GDG-HUST Hackathon 2026" },
      { value: "10", label: "pilot campaigns booked through Collabo" },
      { value: "7 days", label: "from first commit to a working demo" },
    ],
    awards: [
      {
        title: "GDG-HUST Hackathon 2026",
        copy: "Final round, SME3 challenge: collaboration between sellers, booking agencies and KOL/KOC.",
      },
      {
        title: "Pilot group",
        copy: "Five small shops and five micro-creators tested the flow and the reconciliation sheet.",
      },
      {
        title: "One workspace",
        copy: "Chat, agreement, samples, budget and report in a single booking record.",
      },
    ],
  },
  pricing: {
    eyebrow: "Pricing",
    title: "Start free. Pay when campaigns pay off.",
    lead: "Every plan includes profiles, chat, agreements, milestones and two-way reviews.",
    popular: "Most chosen",
    perMonth: "/month",
    note: "Prices in VND, before tax. Cancel anytime. Collabo never holds your money.",
    plans: [
      {
        name: "Starter",
        price: "0đ",
        copy: "For one shop testing its first booking.",
        features: [
          "3 campaigns",
          "10 creators per campaign",
          "Agreements and milestones",
          "CSV reconciliation",
        ],
        cta: "Start free",
      },
      {
        name: "Growth",
        price: "490.000đ",
        copy: "For shops that book creators every month.",
        features: [
          "Unlimited campaigns",
          "50 creators per campaign",
          "ROI and cost per order",
          "Email reminders",
          "Priority support",
        ],
        cta: "Choose Growth",
      },
      {
        name: "Agency",
        price: "1.490.000đ",
        copy: "For agencies with many clients.",
        features: [
          "Everything in Growth",
          "Client workspaces",
          "Team roles and permissions",
          "Report export",
          "Onboarding session",
        ],
        cta: "Talk to us",
      },
    ],
  },
  faq: {
    eyebrow: "FAQ",
    title: "Questions people ask us first.",
    lead: "Short answers about money, data and the marketplace files.",
    items: [
      {
        q: "Does Collabo hold the money?",
        a: "No. Collabo records and reconciles payments between the two sides. It is not an escrow service yet.",
      },
      {
        q: "How do you check follower numbers?",
        a: "Creators enter their numbers with a link and a screenshot, and the source stays on the profile. Verified badges arrive with the marketplace APIs.",
      },
      {
        q: "Which marketplaces work?",
        a: "Any marketplace that exports orders, commission and creator codes as a CSV. TikTok Shop and Shopee files work today.",
      },
      {
        q: "Does the AI search invent creators?",
        a: "No. The model only turns your sentence into filters that you confirm. The list always comes from the database.",
      },
      {
        q: "Can both sides rate each other?",
        a: "Yes, once a booking is complete. Reviews stay hidden until both sides submit, and you can only review a real booking.",
      },
      {
        q: "Do I need to install anything?",
        a: "No. Collabo runs in the browser on desktop and mobile.",
      },
    ],
  },
  cta: {
    eyebrow: "Start tonight",
    title: "Your next campaign can start tonight.",
    lead: "Create an account, pick your side, and the workspace opens around it.",
    primary: "Open Collabo",
    secondary: "Read the FAQ",
  },
  footer: {
    tagline: "Where brands, agencies and creators collaborate.",
    product: "Product",
    workspace: "Workspace",
    rights: "© 2026 Collabo. Built at GDG-HUST Hackathon.",
    made: "Made in Việt Nam",
  },
  settings: {
    title: "Settings",
    language: "Language",
    appearance: "Appearance",
    light: "Light",
    dark: "Dark",
    close: "Close settings",
    open: "Open settings",
  },
  app: {
    home: "Home",
    search: "Search",
    campaigns: "All campaigns",
    favourites: "Favourites",
    chats: "Chats",
    calendar: "Calendar",
    todos: "To-do list",
    notes: "Notes",
    more: "More",
    files: "Create file",
    profile: "Profile",
    signOut: "Sign out",
    member: "Member",
    loading: "Loading your workspace…",
  },
  toast: {
    profileSaved: "Profile saved.",
    companySaved: "Company profile saved.",
    companyCreated: "Company profile created.",
    companyDeleted: "Company profile deleted.",
    favouriteAdded: "Saved to favourites.",
    favouriteRemoved: "Removed from favourites.",
    memberAdded: "Team member added.",
    roleUpdated: "Role updated.",
    memberRemoved: "Team member removed.",
    saved: "Saved.",
    saveFailed: "Could not save. Please try again.",
    loadFailed: "Could not load the data.",
    uploadFailed: "The upload failed.",
    loginSuccess: "Welcome back.",
    loginFailed: "Email or password is incorrect.",
    registerSuccess: "Account created. Now pick your side.",
    registerFailed: "Could not create the account.",
    logoutSuccess: "You are signed out.",
    notConfigured: "Uploads are not set up yet. Ask the owner to add the Cloudinary keys.",
    checkForm: "Check the fields marked in red.",
  },
  profile: profileEn,
  company: companyEn,
};

export type Dictionary = typeof en;

export const dictionary: Dictionary = en;
