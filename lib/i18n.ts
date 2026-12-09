export type Locale = "en" | "vi";

export const LOCALES: Locale[] = ["en", "vi"];

export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  vi: "Tiếng Việt",
};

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
    files: "Create file",
    profile: "Profile",
    signOut: "Sign out",
    member: "Member",
    loading: "Loading your workspace…",
  },
};

export type Dictionary = typeof en;

const vi: Dictionary = {
  nav: {
    why: "Vì sao Collabo",
    how: "Cách hoạt động",
    pricing: "Bảng giá",
    faq: "Hỏi đáp",
    signIn: "Đăng nhập",
    openApp: "Mở Collabo",
    settings: "Cài đặt",
    menu: "Menu",
  },
  hero: {
    badge: "Dành cho booking KOL & KOC tại Việt Nam",
    titleA: "Khởi chạy chiến dịch creator trong ",
    titleHi: "vài phút",
    titleB: ".",
    lead: "Collabo giữ brief, đoạn chat, thoả thuận, mẫu gửi, ngân sách và báo cáo doanh thu trong một luồng — thay cho Zalo, Messenger, Drive và file sheet không ai cập nhật.",
    primary: "Mở Collabo",
    secondary: "Xem cách hoạt động",
    note: "Miễn phí bắt đầu · Không cần thẻ · Chạy trên trình duyệt",
    cardLabel: "Chiến dịch đang chạy",
    cardTitle: "Ra mắt serum dưỡng da",
    cardMeta: "24 creator · 2 tuần · TikTok Shop",
    floatOne: "Duyệt bản nháp",
    floatTwo: "Còn 2 ngày tới mốc",
    floatThree: "ROI 3,4×",
  },
  stats: [
    { value: "12.400", label: "lượt hợp tác đã chốt" },
    { value: "4.800", label: "creator trên nền tảng" },
    { value: "320", label: "nhãn hàng và agency" },
    { value: "96%", label: "mốc hoàn thành đúng hạn" },
  ],
  problem: {
    eyebrow: "Vấn đề",
    title: "Ba phía, một quy trình rời rạc.",
    lead: "Một booking vẫn đi qua bảy lần bàn giao, bốn ứng dụng và một file sheet. Ai cũng đánh mất một thứ gì đó.",
    brand: {
      role: "Nhà bán",
      title: "Trả tiền cho video không được đăng.",
      points: [
        "Số follower chỉ là ảnh chụp màn hình.",
        "Không biết ai đã nhận mẫu.",
        "Ngân sách nằm trong một đoạn chat.",
      ],
    },
    agency: {
      role: "Agency",
      title: "Mười khách, một trăm booking.",
      points: [
        "Brief bị lẫn giữa các khách.",
        "Báo cáo tiến độ mất cả buổi chiều.",
        "Nhân viên nghỉ là mất lịch sử.",
      ],
    },
    creator: {
      role: "KOL/KOC",
      title: "Làm tốt, trả chậm, không bằng chứng.",
      points: [
        "Lần nào cũng phải gửi lại bảng giá.",
        "Hoa hồng chỉ là phỏng đoán.",
        "Không có lịch sử để xây uy tín.",
      ],
    },
  },
  solution: {
    eyebrow: "Giải pháp",
    title: "Một luồng, từ brief đến báo cáo cuối.",
    lead: "Mọi thứ một booking cần đều nằm trong chính booking. Không phải dựng lại từ ký ức.",
    boardLabel: "Bảng chiến dịch",
    features: [
      {
        title: "Tìm đúng creator",
        copy: "Lọc theo ngách, nền tảng, lượng follower, tương tác, tăng trưởng, khu vực, giá và điểm đánh giá. Gõ câu tiếng Việt tự nhiên rồi xác nhận bộ lọc.",
      },
      {
        title: "Chốt điều khoản một nơi",
        copy: "Gửi thẻ điều khoản trong chat. Hai bên đồng ý là Collabo sinh thoả thuận có phiên bản, kèm ngân sách và lịch mốc.",
      },
      {
        title: "Biết ai đang ở đâu",
        copy: "Mỗi booking hiện đúng bước của nó: đã gửi mẫu, đã nộp nháp, đã duyệt, đã đăng. Nhắc việc trước mỗi hạn.",
      },
      {
        title: "Duyệt nội dung một lần",
        copy: "Bản nháp nằm trong booking kèm ghi chú và phiên bản. Chỉ bản đã duyệt mới được đăng.",
      },
      {
        title: "Theo dõi dòng tiền",
        copy: "Cọc, các đợt thanh toán, thưởng và hoàn tiền nằm trong một sổ. Nhà bán bấm đã chuyển, creator bấm đã nhận.",
      },
      {
        title: "Chứng minh hiệu quả",
        copy: "Tải CSV từ sàn, ghép đơn theo creator, loại đơn huỷ và ra thu nhập, chi phí mỗi đơn, ROI từng người.",
      },
    ],
  },
  how: {
    eyebrow: "Cách hoạt động",
    title: "Bốn bước để chiến dịch lên sóng.",
    lead: "Đúng bốn bước Collabo chạy cho mọi booking, theo cùng thứ tự.",
    steps: [
      {
        title: "Tạo chiến dịch",
        copy: "Sản phẩm, mục tiêu, tổng ngân sách và thời gian. Một form, hai phút.",
      },
      {
        title: "Mời hoặc đăng tin",
        copy: "Gửi lời mời từ hồ sơ, hoặc mở bài đăng booking để creator ứng tuyển.",
      },
      {
        title: "Ký và sản xuất",
        copy: "Chốt điều khoản, xác nhận cọc, gửi mẫu, duyệt bản nháp.",
      },
      {
        title: "Đối soát và đánh giá",
        copy: "Nhập dữ liệu bán hàng, xác nhận số liệu, thanh toán, rồi đánh giá nhau một lần.",
      },
    ],
  },
  milestones: {
    eyebrow: "Cột mốc",
    title: "Chặng đường đã qua.",
    lead: "Collabo bắt đầu từ một tuần hackathon và vẫn lớn lên cùng người dùng.",
    items: [
      {
        period: "Q1 2026",
        title: "Bản dựng đầu tiên",
        copy: "Hồ sơ, tìm kiếm, chat, thoả thuận và bảng chiến dịch.",
      },
      {
        period: "Q2 2026",
        title: "Mười nhãn hàng thử",
        copy: "Chiến dịch thật với shop nhỏ và micro-KOC ở Hà Nội và TP.HCM.",
      },
      {
        period: "Q3 2026",
        title: "Đối soát",
        copy: "Nhập CSV, ROI từng creator và dashboard cho agency.",
      },
      {
        period: "Q4 2026",
        title: "Escrow và API",
        copy: "Giữ tiền cọc, API sàn thương mại điện tử và hợp đồng điện tử.",
      },
    ],
  },
  achievements: {
    eyebrow: "Thành tích",
    title: "Làm trong một tuần. Thử bằng chiến dịch thật.",
    lead: "Số liệu từ kế hoạch thử nghiệm và tuần hackathon.",
    items: [
      { value: "Top 3", label: "bảng SME3, GDG-HUST Hackathon 2026" },
      { value: "10", label: "chiến dịch thử đã booking qua Collabo" },
      { value: "7 ngày", label: "từ commit đầu tiên tới bản demo chạy được" },
    ],
    awards: [
      {
        title: "GDG-HUST Hackathon 2026",
        copy: "Vào chung kết bảng SME3: hợp tác giữa nhà bán, booking agency và KOL/KOC.",
      },
      {
        title: "Nhóm thử nghiệm",
        copy: "Năm shop nhỏ và năm micro-creator đã chạy thử luồng và bảng đối soát.",
      },
      {
        title: "Một workspace",
        copy: "Chat, thoả thuận, mẫu, ngân sách và báo cáo trong cùng một booking.",
      },
    ],
  },
  pricing: {
    eyebrow: "Bảng giá",
    title: "Bắt đầu miễn phí. Trả khi chiến dịch sinh lời.",
    lead: "Mọi gói đều có hồ sơ, chat, thoả thuận, mốc công việc và đánh giá hai chiều.",
    popular: "Chọn nhiều nhất",
    perMonth: "/tháng",
    note: "Giá bằng VND, chưa gồm thuế. Huỷ bất cứ lúc nào. Collabo không giữ tiền hộ.",
    plans: [
      {
        name: "Starter",
        price: "0đ",
        copy: "Cho shop đang thử booking đầu tiên.",
        features: [
          "3 chiến dịch",
          "10 creator mỗi chiến dịch",
          "Thoả thuận và mốc công việc",
          "Đối soát CSV",
        ],
        cta: "Bắt đầu miễn phí",
      },
      {
        name: "Growth",
        price: "490.000đ",
        copy: "Cho shop booking creator hằng tháng.",
        features: [
          "Không giới hạn chiến dịch",
          "50 creator mỗi chiến dịch",
          "ROI và chi phí mỗi đơn",
          "Email nhắc việc",
          "Hỗ trợ ưu tiên",
        ],
        cta: "Chọn Growth",
      },
      {
        name: "Agency",
        price: "1.490.000đ",
        copy: "Cho agency có nhiều khách.",
        features: [
          "Mọi thứ trong Growth",
          "Workspace riêng cho khách",
          "Phân quyền nhân viên",
          "Xuất báo cáo",
          "Buổi hướng dẫn riêng",
        ],
        cta: "Liên hệ",
      },
    ],
  },
  faq: {
    eyebrow: "Hỏi đáp",
    title: "Những câu hỏi thường gặp.",
    lead: "Câu trả lời ngắn về tiền, dữ liệu và file từ sàn.",
    items: [
      {
        q: "Collabo có giữ tiền hộ không?",
        a: "Không. Collabo ghi nhận và đối chiếu thanh toán giữa hai bên. Nền tảng chưa phải dịch vụ escrow.",
      },
      {
        q: "Số follower được kiểm chứng thế nào?",
        a: "Creator nhập số liệu kèm link và ảnh chụp, nguồn được lưu trên hồ sơ. Huy hiệu xác minh sẽ có khi nối API sàn.",
      },
      {
        q: "Dùng được với sàn nào?",
        a: "Mọi sàn xuất được CSV gồm đơn hàng, hoa hồng và mã creator. File TikTok Shop và Shopee dùng được ngay.",
      },
      {
        q: "AI tìm kiếm có tự tạo creator không?",
        a: "Không. Mô hình chỉ chuyển câu của bạn thành bộ lọc để bạn xác nhận. Danh sách luôn lấy từ cơ sở dữ liệu.",
      },
      {
        q: "Hai bên có đánh giá được nhau không?",
        a: "Có, khi booking đã hoàn tất. Đánh giá được ẩn tới khi cả hai gửi xong, và chỉ đánh giá được booking thật.",
      },
      {
        q: "Cần cài gì không?",
        a: "Không. Collabo chạy trên trình duyệt, cả máy tính và điện thoại.",
      },
    ],
  },
  cta: {
    eyebrow: "Bắt đầu tối nay",
    title: "Chiến dịch tiếp theo có thể bắt đầu tối nay.",
    lead: "Tạo tài khoản, chọn phía bạn làm việc, workspace mở ra theo đó.",
    primary: "Mở Collabo",
    secondary: "Đọc hỏi đáp",
  },
  footer: {
    tagline: "Nơi nhãn hàng, agency và creator cùng làm việc.",
    product: "Sản phẩm",
    workspace: "Workspace",
    rights: "© 2026 Collabo. Xây tại GDG-HUST Hackathon.",
    made: "Made in Việt Nam",
  },
  settings: {
    title: "Cài đặt",
    language: "Ngôn ngữ",
    appearance: "Giao diện",
    light: "Sáng",
    dark: "Tối",
    close: "Đóng cài đặt",
    open: "Mở cài đặt",
  },
  app: {
    home: "Trang chủ",
    search: "Tìm kiếm",
    campaigns: "Chiến dịch",
    favourites: "Yêu thích",
    chats: "Trò chuyện",
    files: "Tạo tệp",
    profile: "Hồ sơ",
    signOut: "Đăng xuất",
    member: "Thành viên",
    loading: "Đang mở workspace…",
  },
};

export const dictionaries: Record<Locale, Dictionary> = { en, vi };
