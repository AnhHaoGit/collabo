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
    badge: "For brands, agencies and creators worldwide",
    titleA: "Launch a creator campaign in ",
    titleHi: "minutes",
    titleB: ".",
    lead: "Collabo keeps the brief, the chat, the contract, the content, the budget and the revenue report in one thread, wherever your creators are. No more hunting through WhatsApp, email, Drive and a spreadsheet nobody updates.",
    primary: "Open Collabo",
    secondary: "See how it works",
    note: "Free to start · No card · Works in your browser",
    cardLabel: "Example campaign",
    cardTitle: "Glow serum launch",
    cardMeta: "24 creators · 6 countries · 2 weeks",
    floatOne: "Draft approved",
    floatTwo: "Milestone due in 2 days",
    floatThree: "ROI 3.4×",
  },
  stats: [
    { value: "$0", label: "to start, no card needed" },
    { value: "100%", label: "of the fee goes to the creator" },
    { value: "15%", label: "commission, paid by the brand" },
    { value: "41", label: "currencies for campaigns" },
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
        copy: "Filter by niche, platform, followers, language, location and lead time. Or describe who you need, and AI ranks the matching profiles and says why.",
      },
      {
        title: "Agree in one place",
        copy: "Write the contract together from a template, with the fee, content and payment dates. Both sides sign it online, and any later change needs new signatures.",
      },
      {
        title: "Know who is where",
        copy: "See what is in review, approved or live, and what waits for you. The shared calendar and to-do list send reminders before each deadline.",
      },
      {
        title: "Review content once",
        copy: "Drafts land in the booking with notes and versions. The approved cut is the only one that goes live.",
      },
      {
        title: "Track the money",
        copy: "Pay through Collabo and the money is held until the work is approved. Paid by bank transfer? Upload the proof and the creator confirms it.",
      },
      {
        title: "Prove the result",
        copy: "Import the order file from your shop, match orders to creators, drop cancellations and read earnings, cost per order and ROI per creator.",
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
        copy: "Sign the contract, put the fee on hold, review the draft, approve it.",
      },
      {
        title: "Count the result",
        copy: "Import the orders, see what each creator brought in, then release the payment.",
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
        copy: "Real campaigns with small shops and micro-creators.",
      },
      {
        period: "Q3 2026",
        title: "Reconciliation",
        copy: "CSV import, ROI per creator and the agency dashboard.",
      },
      {
        period: "Q4 2026",
        title: "Shops and payments",
        copy: "Payment hold, marketplace APIs and signed e-contracts.",
      },
    ],
  },
  achievements: {
    eyebrow: "Track record",
    title: "Built in a week. Tested with real campaigns.",
    lead: "Numbers from our pilot plan and the hackathon week.",
    items: [
      { value: "Top 3", label: "at the GDG-HUST Hackathon 2026" },
      { value: "10", label: "pilot campaigns booked through Collabo" },
      { value: "7 days", label: "from first commit to a working demo" },
    ],
    awards: [
      {
        title: "GDG-HUST Hackathon 2026",
        copy: "Final round, with a tool that helps sellers, agencies and creators work together.",
      },
      {
        title: "Pilot group",
        copy: "Five small shops and five micro-creators tested the flow and the reconciliation sheet.",
      },
      {
        title: "One workspace",
        copy: "Chat, contract, content, budget and report in a single campaign.",
      },
    ],
  },
  pricing: {
    eyebrow: "Pricing",
    title: "Start free. Pay when campaigns pay off.",
    lead: "Profiles, chat, contracts, content review and order import are free for everyone.",
    popular: "Everything unlocked",
    perMonth: "/month",
    note: "Prices in US dollars with yearly billing. Cancel any time. On top of what a brand pays creators, Collabo adds a 15% commission. Creators get the full amount.",
    plans: [
      {
        name: "Free",
        price: "$0",
        copy: "Everything you need for the first campaigns.",
        features: [
          "2 running campaigns",
          "5 creators in each campaign",
          "Orders, revenue and costs",
          "TikTok Shop, Shopee and website orders",
          "10 AI searches a month",
        ],
        cta: "Start free",
      },
      {
        name: "Pro",
        price: "$31",
        copy: "One price for the whole brand or agency team, $39 if you pay every month. KOL and KOC pay $7, or $9 every month.",
        features: [
          "No limit on campaigns and creators",
          "Profit, break-even, forecasts and alerts",
          "AI sorts the comments",
          "Awareness tab and PDF report",
          "300 AI searches a month, per person",
          "Spotlight at the top of search and a Pro badge, for KOL and KOC",
        ],
        cta: "Choose Pro",
      },
    ],
  },
  faq: {
    eyebrow: "FAQ",
    title: "Questions people ask us first.",
    lead: "Short answers about money, data and order files.",
    items: [
      {
        q: "Does Collabo hold the money?",
        a: "Yes, when the brand pays with Collabo. The brand pays first, Collabo holds the money, and the creator gets it when the work is approved. Payments run in test mode for now, so no real money moves.",
      },
      {
        q: "How do you check follower numbers?",
        a: "Creators add the links to their accounts, and Collabo reads the numbers those pages show to everyone. When a platform does not show them, the profile keeps the number the creator typed in.",
      },
      {
        q: "Which shops and marketplaces work?",
        a: "Any shop that lets you download orders as Excel or CSV, in any country. Collabo finds the right columns for you. Your own website can also send its orders directly.",
      },
      {
        q: "Does the AI search invent creators?",
        a: "No. The list always comes from real Collabo profiles. AI only puts the matching ones in order and gives the reason for each.",
      },
      {
        q: "Who pays the commission?",
        a: "The brand. Collabo adds 15% on top of what the brand pays, so the creator gets the full fee you agreed on.",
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
    rights: "© 2026 Collabo. All rights reserved.",
    made: "Made for creator teams everywhere",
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
    workspace: "Workspace",
    files: "Files",
    billing: "Billing",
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
