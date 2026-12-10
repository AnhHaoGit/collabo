/**
 * Demo data for Collabo.
 *
 * Run: node --env-file=.env.local scripts/seed-demo.mjs
 *
 * Every demo account uses the email domain @demo.collabo.vn and the password
 * Collabo123! . Re-running the script replaces the previous demo data.
 * Images and videos are left empty on purpose.
 */

import { MongoClient } from "mongodb";
import { hashSync } from "bcryptjs";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB ?? "collabo";

if (!uri) {
  console.error("MONGODB_URI is missing. Add it to .env.local first.");
  process.exit(1);
}

const DEMO_DOMAIN = "demo.collabo.vn";
const PASSWORD = "Collabo123!";
const passwordHash = hashSync(PASSWORD, 10);
const now = new Date();

const daysAgo = (days) => new Date(now.getTime() - days * 86_400_000);
const iso = (date) => date.toISOString();

function shuffle(list) {
  const copy = [...list];

  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }

  return copy;
}

function platform(platformName, url, followers, likes, views, comments, posts, updatedDays) {
  return {
    platform: platformName,
    url,
    followers,
    avgLikes: likes,
    avgViews: views,
    avgComments: comments,
    postsPerWeek: posts,
    updatedAt: iso(daysAgo(updatedDays)),
  };
}

/* ------------------------------------------------------------------ */
/* Creators                                                            */
/* ------------------------------------------------------------------ */

const KOLS = [
  {
    username: "linh.beauty",
    headline: "Beauty creator · skincare reviews in Vietnamese",
    bio: "I test skincare for two weeks before I post. My audience is mostly women 18-34 in Ha Noi who buy on TikTok Shop.",
    location: "Hà Nội",
    phone: "+84912345001",
    website: "https://linhbeauty.vn",
    linkedinUrl: "https://www.linkedin.com/in/linhbeauty",
    gender: "female",
    languages: ["Vietnamese", "English"],
    niches: ["Beauty", "Skincare", "Lifestyle"],
    contentFormats: ["Short video", "Photo post", "Livestream"],
    audienceAges: ["18-24", "25-34"],
    paymentType: "hybrid",
    availability: "open",
    leadTimeDays: 5,
    rejectedIndustries: ["Gaming"],
    platforms: [
      platform("TikTok", "https://www.tiktok.com/@linh.beauty", 320000, 18400, 210000, 640, 5, 2),
      platform("Instagram", "https://www.instagram.com/linh.beauty", 96000, 4200, 21000, 180, 3, 2),
    ],
    cvLinks: ["https://drive.google.com/file/d/linh-beauty-media-kit"],
    press: [
      {
        title: "5 beauty creators to watch in 2026",
        source: "Dep Magazine",
        url: "https://dep.com.vn/beauty-creators-2026",
      },
    ],
  },
  {
    username: "minh.food",
    headline: "Street food hunter · 3 videos a week",
    bio: "I eat my way through Ho Chi Minh City and show the price, the queue and the taste. Good for food brands that want honest reviews.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912345002",
    website: "https://minhfood.vn",
    linkedinUrl: "",
    gender: "male",
    languages: ["Vietnamese", "English", "Japanese"],
    niches: ["Food & Drink", "Travel", "Entertainment"],
    contentFormats: ["Short video", "Long video", "Livestream"],
    audienceAges: ["18-24", "25-34", "35-44"],
    paymentType: "fixed",
    availability: "limited",
    leadTimeDays: 7,
    rejectedIndustries: ["Finance"],
    platforms: [
      platform("TikTok", "https://www.tiktok.com/@minh.food", 540000, 31000, 420000, 1200, 6, 1),
      platform("YouTube", "https://www.youtube.com/@minhfood", 128000, 5600, 48000, 310, 2, 1),
    ],
    cvLinks: ["https://drive.google.com/file/d/minh-food-media-kit"],
    press: [
      {
        title: "The new wave of food reviewers",
        source: "Vietcetera",
        url: "https://vietcetera.com/food-reviewers",
      },
    ],
  },
  {
    username: "thao.travel",
    headline: "Travel storyteller · Central Vietnam",
    bio: "Slow travel, small hotels and local food. I work with tourism brands and hospitality groups across Da Nang and Hoi An.",
    location: "Đà Nẵng",
    phone: "+84912345003",
    website: "https://thaotravel.com",
    linkedinUrl: "https://www.linkedin.com/in/thaotravel",
    gender: "female",
    languages: ["Vietnamese", "English", "French"],
    niches: ["Travel", "Photography", "Lifestyle"],
    contentFormats: ["Photo post", "Long video", "Story"],
    audienceAges: ["25-34", "35-44"],
    paymentType: "commission",
    availability: "open",
    leadTimeDays: 10,
    rejectedIndustries: ["Gaming", "Automotive"],
    platforms: [
      platform("Instagram", "https://www.instagram.com/thao.travel", 210000, 9800, 52000, 420, 4, 3),
      platform("YouTube", "https://www.youtube.com/@thaotravel", 74000, 3100, 26000, 190, 1, 3),
    ],
    cvLinks: ["https://thaotravel.com/media-kit"],
    press: [
      {
        title: "Hoi An through a local lens",
        source: "Tuoi Tre",
        url: "https://tuoitre.vn/hoi-an-local-lens",
      },
    ],
  },
  {
    username: "huy.tech",
    headline: "Tech reviewer · phones, laptops, smart home",
    bio: "Ten years of hardware reviews. I keep the tests repeatable and I show the numbers on screen.",
    location: "Hà Nội",
    phone: "+84912345004",
    website: "https://huytech.vn",
    linkedinUrl: "https://www.linkedin.com/in/huytech",
    gender: "male",
    languages: ["Vietnamese", "English"],
    niches: ["Technology", "Gaming", "Business"],
    contentFormats: ["Long video", "Short video", "Blog article"],
    audienceAges: ["18-24", "25-34", "35-44"],
    paymentType: "fixed",
    availability: "limited",
    leadTimeDays: 14,
    rejectedIndustries: ["Beauty"],
    platforms: [
      platform("YouTube", "https://www.youtube.com/@huytech", 410000, 12000, 96000, 890, 2, 4),
      platform("Facebook", "https://www.facebook.com/huytech", 88000, 2100, 14000, 160, 3, 4),
    ],
    cvLinks: ["https://huytech.vn/about"],
    press: [
      {
        title: "Vietnam's most trusted phone reviewers",
        source: "VnExpress So Hoa",
        url: "https://sohoa.vnexpress.net/phone-reviewers",
      },
    ],
  },
  {
    username: "ngoc.fitness",
    headline: "Fitness coach · home workouts and sports gear",
    bio: "Certified trainer. I post three workouts a week and test activewear for real training sessions.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912345005",
    website: "https://ngocfit.vn",
    linkedinUrl: "",
    gender: "female",
    languages: ["Vietnamese", "English"],
    niches: ["Fitness & Sport", "Health", "Fashion"],
    contentFormats: ["Short video", "Story", "Livestream"],
    audienceAges: ["18-24", "25-34"],
    paymentType: "hybrid",
    availability: "open",
    leadTimeDays: 4,
    rejectedIndustries: ["Food & Drink"],
    platforms: [
      platform("Instagram", "https://www.instagram.com/ngoc.fitness", 145000, 7300, 38000, 290, 5, 1),
      platform("TikTok", "https://www.tiktok.com/@ngoc.fitness", 268000, 15200, 190000, 540, 6, 1),
    ],
    cvLinks: ["https://ngocfit.vn/media-kit"],
    press: [],
  },
  {
    username: "an.gaming",
    headline: "Gaming streamer · mobile and PC",
    bio: "Live five nights a week. My chat is 70% male, 18-24, and they buy gear on the spot.",
    location: "Hải Phòng",
    phone: "+84912345006",
    website: "https://angaming.tv",
    linkedinUrl: "",
    gender: "male",
    languages: ["Vietnamese"],
    niches: ["Gaming", "Entertainment", "Technology"],
    contentFormats: ["Livestream", "Short video", "Long video"],
    audienceAges: ["13-17", "18-24"],
    paymentType: "commission",
    availability: "closed",
    leadTimeDays: 21,
    rejectedIndustries: ["Beauty", "Parenting"],
    platforms: [
      platform("YouTube", "https://www.youtube.com/@angaming", 190000, 6400, 41000, 720, 4, 6),
      platform("TikTok", "https://www.tiktok.com/@an.gaming", 86000, 3900, 62000, 210, 7, 6),
    ],
    cvLinks: [],
    press: [],
  },
  {
    username: "mai.parenting",
    headline: "Mother of two · honest parenting products",
    bio: "I review what I actually use at home. My audience trusts me because I say when a product is not worth it.",
    location: "Hà Nội",
    phone: "+84912345007",
    website: "https://maiparenting.vn",
    linkedinUrl: "https://www.linkedin.com/in/maiparenting",
    gender: "female",
    languages: ["Vietnamese", "English"],
    niches: ["Parenting", "Home & Living", "Health"],
    contentFormats: ["Photo post", "Short video", "Blog article"],
    audienceAges: ["25-34", "35-44"],
    paymentType: "fixed",
    availability: "limited",
    leadTimeDays: 9,
    rejectedIndustries: ["Gaming", "Automotive"],
    platforms: [
      platform("Facebook", "https://www.facebook.com/maiparenting", 132000, 4100, 19000, 380, 4, 5),
      platform("TikTok", "https://www.tiktok.com/@mai.parenting", 97000, 5200, 74000, 260, 3, 5),
    ],
    cvLinks: ["https://maiparenting.vn/work-with-me"],
    press: [
      {
        title: "The parents who review everything",
        source: "Afamily",
        url: "https://afamily.vn/parent-reviewers",
      },
    ],
  },
  {
    username: "duc.automotive",
    headline: "Car and motorbike reviews · long form",
    bio: "Twelve years writing about cars. I film test drives and explain the cost of ownership in plain words.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912345008",
    website: "https://ducauto.vn",
    linkedinUrl: "https://www.linkedin.com/in/ducauto",
    gender: "male",
    languages: ["Vietnamese", "English"],
    niches: ["Automotive", "Technology", "Travel"],
    contentFormats: ["Long video", "Blog article", "Photo post"],
    audienceAges: ["25-34", "35-44", "45-54"],
    paymentType: "negotiable",
    availability: "open",
    leadTimeDays: 12,
    rejectedIndustries: ["Beauty", "Pets"],
    platforms: [
      platform("YouTube", "https://www.youtube.com/@ducauto", 305000, 8700, 72000, 610, 1, 7),
    ],
    cvLinks: ["https://ducauto.vn/media-kit"],
    press: [
      {
        title: "Car reviews that talk about money",
        source: "Otofun",
        url: "https://otofun.net/ducauto",
      },
    ],
  },
  {
    username: "linh.diy",
    headline: "DIY and crafts · small home projects",
    bio: "I turn cheap materials into things people want to keep. Most of my viewers are women 18-34 in the Mekong Delta.",
    location: "Cần Thơ",
    phone: "+84912345009",
    website: "",
    linkedinUrl: "",
    gender: "female",
    languages: ["Vietnamese"],
    niches: ["DIY & Crafts", "Home & Living", "Sustainability"],
    contentFormats: ["Short video", "Photo post"],
    audienceAges: ["18-24", "25-34"],
    paymentType: "commission",
    availability: "open",
    leadTimeDays: 3,
    rejectedIndustries: ["Finance", "Automotive"],
    platforms: [
      platform("TikTok", "https://www.tiktok.com/@linh.diy", 178000, 12400, 165000, 430, 5, 2),
      platform("Instagram", "https://www.instagram.com/linh.diy", 42000, 2300, 9800, 95, 2, 2),
    ],
    cvLinks: [],
    press: [],
  },
  {
    username: "son.finance",
    headline: "Personal finance, explained simply",
    bio: "I explain saving, cards and investing without hype. My audience is young professionals who want clear numbers.",
    location: "Hà Nội",
    phone: "+84912345010",
    website: "https://sonfinance.vn",
    linkedinUrl: "https://www.linkedin.com/in/sonfinance",
    gender: "male",
    languages: ["Vietnamese", "English"],
    niches: ["Finance", "Business", "Education"],
    contentFormats: ["Long video", "Blog article", "Podcast"],
    audienceAges: ["25-34", "35-44"],
    paymentType: "fixed",
    availability: "limited",
    leadTimeDays: 15,
    rejectedIndustries: ["Gaming", "Food & Drink"],
    platforms: [
      platform("YouTube", "https://www.youtube.com/@sonfinance", 156000, 5200, 34000, 410, 1, 8),
      platform("Facebook", "https://www.facebook.com/sonfinance", 61000, 1400, 8600, 120, 2, 8),
    ],
    cvLinks: ["https://sonfinance.vn/media-kit"],
    press: [
      {
        title: "Finance creators young people trust",
        source: "VnExpress Kinh Doanh",
        url: "https://vnexpress.net/finance-creators",
      },
    ],
  },
  {
    username: "vy.music",
    headline: "Singer and music creator · covers and originals",
    bio: "I post covers and studio clips. My audience comes for the voice and stays for the story behind each song.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912345011",
    website: "https://vymusic.vn",
    linkedinUrl: "",
    gender: "female",
    languages: ["Vietnamese", "English", "Korean"],
    niches: ["Music", "Entertainment", "Lifestyle"],
    contentFormats: ["Short video", "Long video", "Livestream"],
    audienceAges: ["13-17", "18-24"],
    paymentType: "hybrid",
    availability: "open",
    leadTimeDays: 6,
    rejectedIndustries: ["Finance"],
    platforms: [
      platform("TikTok", "https://www.tiktok.com/@vy.music", 620000, 42000, 510000, 1800, 4, 1),
      platform("YouTube", "https://www.youtube.com/@vymusic", 240000, 11000, 88000, 760, 2, 1),
    ],
    cvLinks: ["https://vymusic.vn/epk"],
    press: [
      {
        title: "From bedroom covers to brand campaigns",
        source: "Hoa Hoc Tro",
        url: "https://hoahoctro.vn/vy-music",
      },
    ],
  },
  {
    username: "khoa.comedy",
    headline: "Comedy skits about office life",
    bio: "Short skits, one idea each. Brands use my characters for product placement that does not feel like an ad.",
    location: "Hà Nội",
    phone: "+84912345012",
    website: "",
    linkedinUrl: "",
    gender: "male",
    languages: ["Vietnamese"],
    niches: ["Comedy", "Entertainment", "Business"],
    contentFormats: ["Short video", "Story"],
    audienceAges: ["18-24", "25-34"],
    paymentType: "fixed",
    availability: "open",
    leadTimeDays: 4,
    rejectedIndustries: ["Finance", "Health"],
    platforms: [
      platform("TikTok", "https://www.tiktok.com/@khoa.comedy", 890000, 68000, 920000, 2400, 7, 1),
      platform("Facebook", "https://www.facebook.com/khoa.comedy", 210000, 9400, 61000, 520, 5, 1),
    ],
    cvLinks: [],
    press: [],
  },
  {
    username: "hanh.green",
    headline: "Low waste living · real numbers",
    bio: "I test low waste products for a month and show what actually saves money. I say no to greenwashing.",
    location: "Hội An",
    phone: "+84912345013",
    website: "https://hanhgreen.vn",
    linkedinUrl: "https://www.linkedin.com/in/hanhgreen",
    gender: "female",
    languages: ["Vietnamese", "English"],
    niches: ["Sustainability", "Home & Living", "Health"],
    contentFormats: ["Photo post", "Blog article", "Short video"],
    audienceAges: ["25-34", "35-44"],
    paymentType: "negotiable",
    availability: "limited",
    leadTimeDays: 11,
    rejectedIndustries: ["Automotive", "Gaming"],
    platforms: [
      platform("Instagram", "https://www.instagram.com/hanh.green", 58000, 2600, 12000, 140, 3, 9),
      platform("Threads", "https://www.threads.net/@hanh.green", 21000, 900, 4200, 60, 6, 9),
    ],
    cvLinks: ["https://hanhgreen.vn/media-kit"],
    press: [
      {
        title: "Low waste, no drama",
        source: "Eco Vietnam",
        url: "https://ecovietnam.vn/hanh-green",
      },
    ],
  },
  {
    username: "tuan.pets",
    headline: "Two dogs, one camera · pet care tips",
    bio: "I show pet care that normal people can afford. My audience asks me for product links every day.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912345014",
    website: "",
    linkedinUrl: "",
    gender: "male",
    languages: ["Vietnamese", "English"],
    niches: ["Pets", "Lifestyle", "Home & Living"],
    contentFormats: ["Short video", "Photo post", "Livestream"],
    audienceAges: ["18-24", "25-34", "35-44"],
    paymentType: "commission",
    availability: "open",
    leadTimeDays: 5,
    rejectedIndustries: ["Finance"],
    platforms: [
      platform("TikTok", "https://www.tiktok.com/@tuan.pets", 410000, 26000, 380000, 980, 6, 2),
      platform("Instagram", "https://www.instagram.com/tuan.pets", 73000, 3400, 16000, 210, 3, 2),
    ],
    cvLinks: [],
    press: [],
  },
  {
    username: "quynh.education",
    headline: "Study skills and English for teenagers",
    bio: "Teacher and creator. I make short lessons that parents share with their children.",
    location: "Hà Nội",
    phone: "+84912345015",
    website: "https://quynhlearn.vn",
    linkedinUrl: "https://www.linkedin.com/in/quynhlearn",
    gender: "female",
    languages: ["Vietnamese", "English", "Chinese (Mandarin)"],
    niches: ["Education", "Parenting", "Lifestyle"],
    contentFormats: ["Long video", "Short video", "Blog article"],
    audienceAges: ["13-17", "35-44", "45-54"],
    paymentType: "fixed",
    availability: "limited",
    leadTimeDays: 8,
    rejectedIndustries: ["Gaming", "Automotive"],
    platforms: [
      platform("YouTube", "https://www.youtube.com/@quynhlearn", 118000, 3900, 27000, 240, 2, 10),
      platform("Facebook", "https://www.facebook.com/quynhlearn", 54000, 1600, 9200, 130, 4, 10),
    ],
    cvLinks: ["https://quynhlearn.vn/media-kit"],
    press: [
      {
        title: "Teachers who build audiences",
        source: "Giao Duc Thoi Dai",
        url: "https://giaoducthoidai.vn/teacher-creators",
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Staff                                                               */
/* ------------------------------------------------------------------ */

const BRAND_STAFF = [
  {
    username: "trang.marketing",
    headline: "Marketing manager · skincare and beauty",
    bio: "I plan creator campaigns for a skincare brand and I care about clean briefs and on-time delivery.",
    location: "Hà Nội",
    phone: "+84912346001",
    jobs: ["Marketing manager"],
    past: [
      { company: "Shopee Vietnam", role: "Campaign executive", startYear: "2019", endYear: "2022", isCurrent: false },
      { company: "Beauty Box", role: "Brand executive", startYear: "2022", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "quang.brand",
    headline: "Brand manager · food and beverage",
    bio: "I look after two product lines and I book creators for launches and seasonal campaigns.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912346002",
    jobs: ["Brand manager"],
    past: [
      { company: "Masan Consumer", role: "Assistant brand manager", startYear: "2018", endYear: "2023", isCurrent: false },
    ],
  },
  {
    username: "huong.campaign",
    headline: "Campaign manager · retail",
    bio: "I run campaigns from brief to report. I like numbers and short meetings.",
    location: "Đà Nẵng",
    phone: "+84912346003",
    jobs: ["Campaign manager"],
    past: [
      { company: "Central Retail", role: "Marketing executive", startYear: "2020", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "nam.social",
    headline: "Social media manager · electronics",
    bio: "I write the posts and answer the comments. I test every product before we send it to a creator.",
    location: "Hà Nội",
    phone: "+84912346004",
    jobs: ["Social media manager"],
    past: [
      { company: "FPT Shop", role: "Content executive", startYear: "2021", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "lan.content",
    headline: "Content producer · home and living",
    bio: "I make the briefs, the shot lists and the first cut. I work closely with creators on set.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912346005",
    jobs: ["Content producer"],
    past: [
      { company: "Decathlon Vietnam", role: "Content producer", startYear: "2019", endYear: "2023", isCurrent: false },
    ],
  },
  {
    username: "duy.data",
    headline: "Data analyst · campaign reporting",
    bio: "I build the reports that show which creators pay back and which do not.",
    location: "Hà Nội",
    phone: "+84912346006",
    jobs: ["Data analyst"],
    past: [
      { company: "Nielsen Vietnam", role: "Research analyst", startYear: "2020", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "thu.sales",
    headline: "Sales lead · modern trade",
    bio: "I talk to shops and marketplaces every day. I know what sells in each region.",
    location: "Cần Thơ",
    phone: "+84912346007",
    jobs: ["Sales"],
    past: [
      { company: "Vinamilk", role: "Sales supervisor", startYear: "2017", endYear: "2023", isCurrent: false },
    ],
  },
  {
    username: "bao.founder",
    headline: "Founder · activewear",
    bio: "I started the brand in 2021. I still read every creator brief before it goes out.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912346008",
    jobs: ["Founder / CEO"],
    past: [
      { company: "Nike Vietnam", role: "Retail manager", startYear: "2014", endYear: "2021", isCurrent: false },
    ],
  },
  {
    username: "yen.account",
    headline: "Account manager · creator partnerships",
    bio: "I keep the calendar, the samples and the payments in order so campaigns do not slip.",
    location: "Hà Nội",
    phone: "+84912346009",
    jobs: ["Account manager"],
    past: [
      { company: "Lazada Vietnam", role: "Seller support", startYear: "2020", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "phuc.kol",
    headline: "KOL manager · long term partnerships",
    bio: "I build long relationships with creators instead of one-off posts.",
    location: "Đà Nẵng",
    phone: "+84912346010",
    jobs: ["KOL manager"],
    past: [
      { company: "Dentsu Vietnam", role: "Influencer executive", startYear: "2019", endYear: "2024", isCurrent: false },
    ],
  },
];

const AGENCY_STAFF = [
  {
    username: "nga.agency",
    headline: "Agency founder · creator booking",
    bio: "I started the agency after eight years in media. We book creators for beauty and lifestyle brands.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912347001",
    jobs: ["Founder / CEO"],
    past: [
      { company: "GroupM Vietnam", role: "Media manager", startYear: "2013", endYear: "2021", isCurrent: false },
    ],
  },
  {
    username: "trieu.account",
    headline: "Account director · FMCG clients",
    bio: "I look after three FMCG clients and the creators who work with them.",
    location: "Hà Nội",
    phone: "+84912347002",
    jobs: ["Account manager"],
    past: [
      { company: "Publicis Vietnam", role: "Account executive", startYear: "2017", endYear: "2023", isCurrent: false },
    ],
  },
  {
    username: "my.campaign",
    headline: "Campaign manager · livestream",
    bio: "I run livestream campaigns with 10 to 30 creators per night.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912347003",
    jobs: ["Campaign manager"],
    past: [
      { company: "TikTok Shop Vietnam", role: "Livestream operations", startYear: "2021", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "khanh.kol",
    headline: "KOL manager · micro creators",
    bio: "I manage a pool of 200 micro creators and match them to small budgets.",
    location: "Đà Nẵng",
    phone: "+84912347004",
    jobs: ["KOL manager"],
    past: [
      { company: "AnyMind Group", role: "Creator manager", startYear: "2020", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "linh.producer",
    headline: "Content producer · studio and on location",
    bio: "I produce the shoots and keep the schedule realistic.",
    location: "Hà Nội",
    phone: "+84912347005",
    jobs: ["Content producer"],
    past: [
      { company: "Freelance", role: "Producer", startYear: "2018", endYear: "2023", isCurrent: false },
    ],
  },
  {
    username: "son.analyst",
    headline: "Data analyst · creator ROI",
    bio: "I match marketplace orders to creators and report the real return.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912347006",
    jobs: ["Data analyst"],
    past: [
      { company: "Kantar Vietnam", role: "Data analyst", startYear: "2020", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "ha.strategy",
    headline: "Creative strategist · campaign ideas",
    bio: "I write the ideas and the hooks. I test three angles before we pick one.",
    location: "Hà Nội",
    phone: "+84912347007",
    jobs: ["Marketing manager"],
    past: [
      { company: "Ogilvy Vietnam", role: "Copywriter", startYear: "2016", endYear: "2022", isCurrent: false },
    ],
  },
  {
    username: "viet.booking",
    headline: "Booking executive · beauty and fashion",
    bio: "I send the briefs and follow every booking until the post is live.",
    location: "TP. Hồ Chí Minh",
    phone: "+84912347008",
    jobs: ["Account manager"],
    past: [
      { company: "Be Group", role: "Operations", startYear: "2021", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "trang.events",
    headline: "Event activation lead",
    bio: "I run offline activations with creators and shops in five cities.",
    location: "Đà Nẵng",
    phone: "+84912347009",
    jobs: ["Other"],
    past: [
      { company: "Vietnam Event Group", role: "Project executive", startYear: "2019", endYear: "2024", isCurrent: false },
    ],
  },
  {
    username: "minh.media",
    headline: "Media buyer · paid and creator",
    bio: "I split budgets between paid ads and creator content and measure both.",
    location: "Hà Nội",
    phone: "+84912347010",
    jobs: ["Marketing manager"],
    past: [
      { company: "Zenith Vietnam", role: "Media planner", startYear: "2018", endYear: "2024", isCurrent: false },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Companies                                                           */
/* ------------------------------------------------------------------ */

const BRANDS = [
  {
    name: "Glow Lab Vietnam",
    tagline: "Clean skincare made for humid weather",
    description:
      "Glow Lab makes simple skincare for Vietnamese skin and weather. We sell on TikTok Shop, Shopee and our own site. We work with creators who test products for at least two weeks.",
    website: "https://glowlab.vn",
    email: "hello@glowlab.vn",
    phone: "+842873001001",
    address: "12 Nguyen Hue, District 1, Ho Chi Minh City",
    socials: [
      { platform: "Instagram", url: "https://www.instagram.com/glowlab.vn" },
      { platform: "TikTok", url: "https://www.tiktok.com/@glowlab.vn" },
      { platform: "Facebook", url: "https://www.facebook.com/glowlabvn" },
    ],
    foundedYear: 2019,
    teamSize: 34,
    industries: ["Beauty & Skincare", "Health & Wellness", "E-commerce"],
    storeLinks: [
      { platform: "TikTok Shop", url: "https://shop.tiktok.com/glowlab" },
      { platform: "Shopee", url: "https://shopee.vn/glowlab" },
      { platform: "Website store", url: "https://glowlab.vn/shop" },
    ],
    targetAudience:
      "Women 22-34 in Ha Noi and Ho Chi Minh City. They shop skincare on TikTok Shop, read reviews before they buy and care about ingredients.",
  },
  {
    name: "An Nhien Foods",
    tagline: "Everyday food from Vietnamese farms",
    description:
      "An Nhien Foods makes rice, coffee and dried fruit for families. We buy from small farms in the Central Highlands and we print the farm name on every pack.",
    website: "https://annhienfoods.vn",
    email: "contact@annhienfoods.vn",
    phone: "+842873001002",
    address: "45 Le Loi, Hai Chau, Da Nang",
    socials: [
      { platform: "Facebook", url: "https://www.facebook.com/annhienfoods" },
      { platform: "YouTube", url: "https://www.youtube.com/@annhienfoods" },
    ],
    foundedYear: 2016,
    teamSize: 120,
    industries: ["Food & Beverage", "Retail", "Sustainability"],
    storeLinks: [
      { platform: "Shopee", url: "https://shopee.vn/annhienfoods" },
      { platform: "Lazada", url: "https://www.lazada.vn/shop/annhienfoods" },
      { platform: "Tiki", url: "https://tiki.vn/annhienfoods" },
    ],
    targetAudience:
      "Families 28-45 in cities and provinces. They cook at home, buy in bulk and trust a brand that shows where the food comes from.",
  },
  {
    name: "NovaTech Vietnam",
    tagline: "Smart home devices for small apartments",
    description:
      "NovaTech sells lights, plugs and cameras that work with one app. We test every device in real apartments in Ha Noi before we sell it.",
    website: "https://novatech.vn",
    email: "sales@novatech.vn",
    phone: "+842873001003",
    address: "88 Cau Giay, Cau Giay, Ha Noi",
    socials: [
      { platform: "YouTube", url: "https://www.youtube.com/@novatechvn" },
      { platform: "Facebook", url: "https://www.facebook.com/novatechvn" },
      { platform: "Website", url: "https://novatech.vn" },
    ],
    foundedYear: 2021,
    teamSize: 48,
    industries: ["Consumer Electronics", "Home & Living", "E-commerce"],
    storeLinks: [
      { platform: "Shopee", url: "https://shopee.vn/novatechvn" },
      { platform: "Lazada", url: "https://www.lazada.vn/shop/novatechvn" },
      { platform: "Amazon", url: "https://www.amazon.com/stores/novatech" },
    ],
    targetAudience:
      "Men 25-40 in Ha Noi and Ho Chi Minh City who rent or own a small apartment and like gadgets that save time.",
  },
  {
    name: "Moc Home",
    tagline: "Furniture and decor for small homes",
    description:
      "Moc Home designs wooden furniture for apartments under 60 square metres. We show the size, the weight and the assembly time for every item.",
    website: "https://mochome.vn",
    email: "hello@mochome.vn",
    phone: "+842873001004",
    address: "27 Tran Phu, Ninh Kieu, Can Tho",
    socials: [
      { platform: "Instagram", url: "https://www.instagram.com/mochome.vn" },
      { platform: "Threads", url: "https://www.threads.net/@mochome.vn" },
      { platform: "TikTok", url: "https://www.tiktok.com/@mochome.vn" },
    ],
    foundedYear: 2018,
    teamSize: 26,
    industries: ["Home & Living", "Retail", "Sustainability"],
    storeLinks: [
      { platform: "Shopee", url: "https://shopee.vn/mochome" },
      { platform: "Website store", url: "https://mochome.vn/shop" },
    ],
    targetAudience:
      "Women 24-38 in big cities who rent a small flat and want furniture that fits, looks warm and does not cost too much.",
  },
  {
    name: "VietFit Activewear",
    tagline: "Training clothes made in Vietnam",
    description:
      "VietFit makes activewear for running, gym and yoga. We test every fabric with real athletes before a product goes on sale.",
    website: "https://vietfit.vn",
    email: "team@vietfit.vn",
    phone: "+842873001005",
    address: "9 Phan Dinh Phung, Ba Dinh, Ha Noi",
    socials: [
      { platform: "Instagram", url: "https://www.instagram.com/vietfit.vn" },
      { platform: "TikTok", url: "https://www.tiktok.com/@vietfit.vn" },
      { platform: "LinkedIn", url: "https://www.linkedin.com/company/vietfit" },
    ],
    foundedYear: 2021,
    teamSize: 19,
    industries: ["Fashion & Apparel", "Health & Wellness", "E-commerce"],
    storeLinks: [
      { platform: "TikTok Shop", url: "https://shop.tiktok.com/vietfit" },
      { platform: "Shopee", url: "https://shopee.vn/vietfit" },
      { platform: "Website store", url: "https://vietfit.vn/shop" },
    ],
    targetAudience:
      "Women and men 20-35 who train at least twice a week and buy sportswear online. They care about fit and fabric, not logos.",
  },
];

const AGENCIES = [
  {
    name: "Lumen Creator Agency",
    tagline: "Beauty and lifestyle creators, booked with care",
    description:
      "Lumen represents 120 beauty and lifestyle creators in Ha Noi and Ho Chi Minh City. We handle the brief, the contract, the sample and the report so the brand only reads one update.",
    website: "https://lumenagency.vn",
    email: "hello@lumenagency.vn",
    phone: "+842873002001",
    address: "31 Ly Tu Trong, District 1, Ho Chi Minh City",
    socials: [
      { platform: "Instagram", url: "https://www.instagram.com/lumenagency.vn" },
      { platform: "LinkedIn", url: "https://www.linkedin.com/company/lumenagency" },
      { platform: "Website", url: "https://lumenagency.vn" },
    ],
    foundedYear: 2019,
    teamSize: 22,
    services: ["KOL sourcing", "Campaign management", "Content production", "Reporting & analytics"],
    pricingModels: ["% of campaign budget", "Monthly retainer"],
  },
  {
    name: "Sai Gon Influence",
    tagline: "Micro creators, real reach",
    description:
      "We work with 400 micro creators across food, travel and family. Small budgets are welcome. We report cost per order, not just views.",
    website: "https://saigoninfluence.vn",
    email: "team@saigoninfluence.vn",
    phone: "+842873002002",
    address: "78 Nguyen Thi Minh Khai, District 3, Ho Chi Minh City",
    socials: [
      { platform: "TikTok", url: "https://www.tiktok.com/@saigoninfluence" },
      { platform: "Facebook", url: "https://www.facebook.com/saigoninfluence" },
    ],
    foundedYear: 2020,
    teamSize: 15,
    services: ["KOL sourcing", "Livestream", "Reporting & analytics", "Media buying"],
    pricingModels: ["Per booking", "Performance bonus"],
  },
  {
    name: "North Star KOL Hub",
    tagline: "Tech and gaming creators in the north",
    description:
      "North Star connects hardware and gaming brands with creators who know the products. We run long term partnerships, not one-off posts.",
    website: "https://northstarkol.vn",
    email: "contact@northstarkol.vn",
    phone: "+842873002003",
    address: "15 Thai Ha, Dong Da, Ha Noi",
    socials: [
      { platform: "YouTube", url: "https://www.youtube.com/@northstarkol" },
      { platform: "LinkedIn", url: "https://www.linkedin.com/company/northstarkol" },
      { platform: "X", url: "https://x.com/northstarkol" },
    ],
    foundedYear: 2018,
    teamSize: 18,
    services: ["KOL sourcing", "Creative strategy", "Content production", "Event activation"],
    pricingModels: ["Fixed fee", "Monthly retainer"],
  },
  {
    name: "Bloom Booking Studio",
    tagline: "Booking studio for home and family brands",
    description:
      "Bloom books creators for home, parenting and health brands. We keep the calendar, the samples and the payments in one place.",
    website: "https://bloombooking.vn",
    email: "hi@bloombooking.vn",
    phone: "+842873002004",
    address: "62 Bach Dang, Hai Chau, Da Nang",
    socials: [
      { platform: "Instagram", url: "https://www.instagram.com/bloombooking.vn" },
      { platform: "Zalo", url: "https://zalo.me/bloombooking" },
      { platform: "Facebook", url: "https://www.facebook.com/bloombooking" },
    ],
    foundedYear: 2022,
    teamSize: 11,
    services: ["KOL sourcing", "Campaign management", "Livestream", "Event activation"],
    pricingModels: ["% of campaign budget", "Per booking"],
  },
  {
    name: "Mekong Creator Network",
    tagline: "Creators from the Mekong Delta",
    description:
      "We build creators in Can Tho, An Giang and Dong Thap. Brands reach buyers outside the two big cities with people who speak the same language.",
    website: "https://mekongcreators.vn",
    email: "hello@mekongcreators.vn",
    phone: "+842873002005",
    address: "5 Hoa Binh, Ninh Kieu, Can Tho",
    socials: [
      { platform: "TikTok", url: "https://www.tiktok.com/@mekongcreators" },
      { platform: "Facebook", url: "https://www.facebook.com/mekongcreators" },
      { platform: "Website", url: "https://mekongcreators.vn" },
    ],
    foundedYear: 2023,
    teamSize: 9,
    services: ["KOL sourcing", "Content production", "Livestream", "Reporting & analytics"],
    pricingModels: ["Per booking", "Fixed fee", "Performance bonus"],
  },
];

/* ------------------------------------------------------------------ */
/* Build documents                                                     */
/* ------------------------------------------------------------------ */

function buildUser(base, role, index) {
  const email = `${base.username}@${DEMO_DOMAIN}`;
  const createdAt = daysAgo(120 + index * 9);
  const updatedAt = daysAgo(index % 12);
  const lastLoginAt = daysAgo(index % 20);

  const document = {
    username: base.username,
    usernameLower: base.username.toLowerCase(),
    email,
    role,
    avatarUrl: "",
    provider: "credentials",
    passwordHash,
    bio: base.bio,
    headline: base.headline,
    location: base.location,
    phone: base.phone,
    phoneCountry: "VN",
    contactEmail: email,
    website: base.website ?? "",
    linkedinUrl: base.linkedinUrl ?? "",
    status: index % 8 === 5 ? "inactive" : "active",
    timezone: "Asia/Ho_Chi_Minh",
    lastLoginAt,
    createdAt,
    updatedAt,
  };

  if (role === "kol") {
    document.kol = {
      coverUrl: "",
      gender: base.gender,
      languages: base.languages,
      niches: base.niches,
      contentFormats: base.contentFormats,
      audienceAges: base.audienceAges,
      paymentType: base.paymentType,
      agencyId: "",
      availability: base.availability,
      leadTimeDays: base.leadTimeDays,
      rejectedIndustries: base.rejectedIndustries,
      platforms: base.platforms,
      cvLinks: base.cvLinks,
      press: base.press,
      featured: [],
    };
  } else {
    document.staff = {
      jobs: base.jobs,
      workHistory: base.past,
      companyIds: [],
    };
  }

  return document;
}

function buildCompany(base, kind, index) {
  return {
    name: base.name,
    kind,
    tagline: base.tagline,
    description: base.description,
    logoUrl: "",
    coverUrl: "",
    website: base.website,
    email: base.email,
    phone: base.phone,
    phoneCountry: "VN",
    address: base.address,
    socials: base.socials,
    foundedYear: base.foundedYear,
    teamSize: base.teamSize,
    industries: kind === "brand" ? base.industries : [],
    storeLinks: kind === "brand" ? base.storeLinks : [],
    targetAudience: kind === "brand" ? base.targetAudience : "",
    productMedia: [],
    services: kind === "agency" ? base.services : [],
    pricingModels: kind === "agency" ? base.pricingModels : [],
    members: [],
    createdBy: "",
    createdAt: daysAgo(300 + index * 20),
    updatedAt: daysAgo(index * 3),
  };
}

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */

const client = new MongoClient(uri, { maxPoolSize: 5 });

try {
  await client.connect();
  const db = client.db(dbName);
  const users = db.collection("users");
  const brands = db.collection("brands");
  const agencies = db.collection("agencies");

  /* Remove the previous demo run. */
  const oldUsers = await users
    .find({ email: { $regex: `@${DEMO_DOMAIN}$` } })
    .project({ _id: 1 })
    .toArray();
  const oldIds = oldUsers.map((user) => user._id.toString());

  if (oldIds.length) {
    await brands.deleteMany({ createdBy: { $in: oldIds } });
    await agencies.deleteMany({ createdBy: { $in: oldIds } });
    await users.deleteMany({ _id: { $in: oldUsers.map((user) => user._id) } });
    console.log(`Removed ${oldIds.length} demo users and their companies.`);
  }

  /* Users. */
  const kolDocs = KOLS.map((base, index) => buildUser(base, "kol", index));
  const brandStaffDocs = BRAND_STAFF.map((base, index) =>
    buildUser(base, "brand", index + 20),
  );
  const agencyStaffDocs = AGENCY_STAFF.map((base, index) =>
    buildUser(base, "agency", index + 40),
  );

  const allUserDocs = [...kolDocs, ...brandStaffDocs, ...agencyStaffDocs];
  const inserted = await users.insertMany(allUserDocs);

  const idByUsername = new Map();
  for (const [username, id] of Object.entries(inserted.insertedIds)) {
    idByUsername.set(allUserDocs[Number(username)].username, id.toString());
  }

  const idOf = (username) => {
    const id = idByUsername.get(username);

    if (!id) {
      throw new Error(`Missing user ${username}`);
    }

    return id;
  };

  /* Companies with one admin and the rest as members. */
  async function seedCompanies(collection, bases, kind, staff) {
    const queue = shuffle(staff);
    const perCompany = Math.floor(queue.length / bases.length);
    const docs = [];
    const assignments = [];

    bases.forEach((base, index) => {
      const group = queue.slice(index * perCompany, (index + 1) * perCompany);
      const document = buildCompany(base, kind, index);

      document.members = group.map((person, position) => ({
        userId: idOf(person.username),
        role: position === 0 ? "admin" : "member",
        joinedAt: daysAgo(60 + index * 5 + position * 3),
      }));
      document.createdBy = document.members[0].userId;

      docs.push(document);
      assignments.push({ base, group });
    });

    const result = await collection.insertMany(docs);

    return assignments.map((item, index) => ({
      ...item,
      id: result.insertedIds[index].toString(),
    }));
  }

  const brandAssignments = await seedCompanies(
    brands,
    BRANDS,
    "brand",
    brandStaffDocs,
  );
  const agencyAssignments = await seedCompanies(
    agencies,
    AGENCIES,
    "agency",
    agencyStaffDocs,
  );

  /* Staff work history gets their current company. */
  for (const { base, group, id } of [
    ...brandAssignments,
    ...agencyAssignments,
  ]) {
    for (const person of group) {
      const current = {
        company: base.name,
        role: person.staff.jobs[0] ?? "",
        startYear: "2024",
        endYear: "",
        isCurrent: true,
      };

      /* The system stores the company id and the current job on the profile. */
      await users.updateOne(
        { usernameLower: person.username.toLowerCase() },
        {
          $set: {
            "staff.workHistory": [...person.staff.workHistory, current],
            "staff.companyIds": [id],
          },
        },
      );
    }
  }

  /* Some creators are managed by an agency. The system sets this field. */
  const agencyIds = await agencies
    .find({}, { projection: { _id: 1 } })
    .toArray()
    .then((rows) => rows.map((row) => row._id.toString()));

  const managed = shuffle(kolDocs).slice(0, 6);

  for (const [index, person] of managed.entries()) {
    await users.updateOne(
      { usernameLower: person.username.toLowerCase() },
      { $set: { "kol.agencyId": agencyIds[index % agencyIds.length] } },
    );
  }

  const counts = {
    users: await users.countDocuments({ email: { $regex: `@${DEMO_DOMAIN}$` } }),
    kol: await users.countDocuments({ role: "kol", email: { $regex: `@${DEMO_DOMAIN}$` } }),
    brandStaff: await users.countDocuments({ role: "brand", email: { $regex: `@${DEMO_DOMAIN}$` } }),
    agencyStaff: await users.countDocuments({ role: "agency", email: { $regex: `@${DEMO_DOMAIN}$` } }),
    brands: await brands.countDocuments({}),
    agencies: await agencies.countDocuments({}),
  };

  console.log("Demo data ready:", counts);
  console.log(`Sign in with any demo email and the password ${PASSWORD}.`);
} finally {
  await client.close();
}
