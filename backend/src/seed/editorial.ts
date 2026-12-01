/*
 * FAQ hub + cornerstone journal drafts (Phase 7, SEO_GEO_AEO §4–5).
 * Rules: destination facts are general, widely documented knowledge, worded with "about/usually" where times vary;
 * anything about the hotel itself that the owner hasn't confirmed is [[TODO]] — never invented. Posts are seeded as
 * DRAFTS (publishedAt null): the owner reviews and publishes them in /admin.
 */

const T = (what: string) => `[[TODO: ${what}]]`;
/** Localised text as stored in Json columns (a type alias, so it stays assignable to Prisma Json). */
type L = Record<"en", string> & Partial<Record<"ne", string>>;
const L = (en: string, ne?: string): L => (ne ? { en, ne } : { en });

export interface SeedFaq {
  q: L;
  a: L;
  category: "stay" | "rooms" | "dining" | "tea" | "getting-here" | "weather" | "experiences" | "policies";
}

export const FAQS: SeedFaq[] = [
  // Stay
  {
    category: "stay",
    q: L("What makes Yolmo Hotel unique?", "योल्मो होटललाई के कुराले विशेष बनाउँछ?"),
    a: L(T("owner's answer: setting, view, what guests remember")),
  },
  {
    category: "stay",
    q: L("What are the best experiences at Yolmo Hotel?", "योल्मो होटलमा सबैभन्दा राम्रा अनुभवहरू के हुन्?"),
    a: L(
      "Tea tasting with first- and second-flush Ilam teas, local cheese tasting, walks through the tea gardens at sunrise, and a tea factory visit in season. You can book them online or at reception.",
      "इलामका पहिलो र दोस्रो फ्लस चियाको स्वाद, स्थानीय चिज स्वाद, बिहान चिया बगानमा पैदल यात्रा, र सिजनमा चिया कारखाना भ्रमण। अनलाइन वा रिसेप्सनमा बुक गर्न सकिन्छ।",
    ),
  },
  {
    category: "stay",
    q: L("What time are check-in and check-out?", "चेक-इन र चेक-आउट कति बजे हो?"),
    a: L(T("confirm check-in and check-out times")),
  },
  { category: "stay", q: L("Is there Wi-Fi?", "वाइफाइ छ?"), a: L(T("Wi-Fi availability and speed")) },
  {
    category: "stay",
    q: L("Is there parking at the hotel?", "होटलमा पार्किङ छ?"),
    a: L(T("parking: cars, bikes, cost")),
  },
  { category: "stay", q: L("Can I bring my dog?", "कुकुर ल्याउन मिल्छ?"), a: L(T("pet policy")) },
  // Rooms
  {
    category: "rooms",
    q: L("Is breakfast included?", "बिहानको खाना समावेश छ?"),
    a: L(
      "It depends on the rate you choose. Rates marked “Breakfast included” include breakfast for everyone in the room; the booking page shows it before you pay.",
      "तपाईंले छान्नुभएको दरमा भर पर्छ। “बिहानको खाना सहित” लेखिएका दरमा कोठाका सबैका लागि बिहानको खाना समावेश हुन्छ; भुक्तानी अघि बुकिङ पेजमा देखिन्छ।",
    ),
  },
  {
    category: "rooms",
    q: L("Do rooms have a view of the tea gardens?", "कोठाबाट चिया बगान देखिन्छ?"),
    a: L(T("which rooms face the tea gardens / mountains")),
  },
  {
    category: "rooms",
    q: L("Can children stay, and is there an extra bed?", "बच्चाहरू बस्न मिल्छ? थप बेड पाइन्छ?"),
    a: L(T("child policy, ages, extra bed / cot and cost")),
  },
  {
    category: "rooms",
    q: L("Are the rooms heated in winter?", "जाडोमा कोठा न्यानो हुन्छ?"),
    a: L(T("heating, hot water, extra blankets")),
  },
  // Dining
  {
    category: "dining",
    q: L("Do you serve vegetarian food?", "शाकाहारी खाना पाइन्छ?"),
    a: L(T("vegetarian / vegan / allergy options")),
  },
  {
    category: "dining",
    q: L("Can non-guests eat at the restaurant?", "होटलमा नबस्ने पाहुनाले रेस्टुरेन्टमा खान मिल्छ?"),
    a: L(T("restaurant open to outside guests? booking needed?")),
  },
  {
    category: "dining",
    q: L("What is the open BBQ night?", "ओपन बीबीक्यू साँझ के हो?"),
    a: L(T("BBQ nights: days, what's served, price")),
  },
  {
    category: "dining",
    q: L("Can I book a table online?", "अनलाइन टेबल बुक गर्न मिल्छ?"),
    a: L(
      "Yes. Send a table request on the Dining page with the date, time and number of guests; the team confirms by phone or email.",
      "हुन्छ। डाइनिङ पेजमा मिति, समय र पाहुनाको सङ्ख्यासहित टेबल अनुरोध पठाउनुहोस्; टोलीले फोन वा इमेलबाट पुष्टि गर्छ।",
    ),
  },
  // Tea
  {
    category: "tea",
    q: L("When is the best time for tea in Ilam?", "इलाममा चियाका लागि सबैभन्दा राम्रो समय कहिले हो?"),
    a: L(
      "Spring. The first flush is usually picked from about March to April and is the lightest and most fragrant tea of the year. The second flush follows in May and June, the monsoon flush in July to September, and the autumn flush in October and November. The bushes rest in winter.",
      "वसन्त। पहिलो फ्लस प्रायः चैत–वैशाखतिर टिपिन्छ र वर्षकै सबैभन्दा हलुका र सुगन्धित चिया हो। त्यसपछि जेठ–असारमा दोस्रो फ्लस, साउन–असोजमा वर्षे फ्लस, र कात्तिक–मंसिरमा शरद फ्लस। जाडोमा बोटहरू आराम गर्छन्।",
    ),
  },
  {
    category: "tea",
    q: L("What is the difference between first and second flush?", "पहिलो र दोस्रो फ्लसमा के फरक छ?"),
    a: L(
      "First flush is the first spring picking: light, floral and pale in the cup. Second flush comes a few weeks later, with fuller body, deeper colour and a muscatel, fruity note. Both come from the same bushes; the season changes the taste.",
      "पहिलो फ्लस वसन्तको पहिलो टिपाइ हो: हलुका, फूलको जस्तो सुगन्ध र फिक्का रङ। दोस्रो फ्लस केही हप्तापछि आउँछ, भरिलो स्वाद, गाढा रङ र फलफूलको जस्तो स्वादसहित। दुवै उही बोटबाट; मौसमले स्वाद बदल्छ।",
    ),
  },
  {
    category: "tea",
    q: L("How old is tea growing in Ilam?", "इलाममा चिया खेती कति पुरानो हो?"),
    a: L(
      "Tea has been grown in Ilam since the 1860s; the Ilam tea estate is usually dated to 1863, making it one of the oldest tea-growing areas in Nepal.",
      "इलाममा १८६० को दशकदेखि चिया खेती हुँदै आएको छ; इलाम चिया बगान प्रायः सन् १८६३ मा स्थापना भएको मानिन्छ, जसले यसलाई नेपालकै पुराना चिया क्षेत्रमध्ये एक बनाउँछ।",
    ),
  },
  {
    category: "tea",
    q: L("Can I visit a tea factory?", "चिया कारखाना हेर्न सकिन्छ?"),
    a: L(
      "Yes, in the picking season, when factories are processing. Visits depend on the factory's schedule, so book the tea factory visit with us and we arrange it.",
      "हुन्छ, टिपाइको सिजनमा जब कारखानाहरू चल्छन्। भ्रमण कारखानाको तालिकामा भर पर्छ, त्यसैले हामीसँग बुक गर्नुहोस्, हामी मिलाउँछौं।",
    ),
  },
  {
    category: "tea",
    q: L("Can I buy tea to take home?", "घर लैजान चिया किन्न सकिन्छ?"),
    a: L(T("tea for sale at the hotel? which teas, prices")),
  },
  // Getting here
  {
    category: "getting-here",
    q: L("How do I get to Ilam from Kathmandu?", "काठमाडौंबाट इलाम कसरी पुग्ने?"),
    a: L(
      "The quickest way is a flight from Kathmandu to Bhadrapur (about 45–55 minutes) and then a drive of about 3–4 hours up to Ilam. By road it is a long day or an overnight bus, usually 12–15 hours.",
      "छिटो उपाय काठमाडौंबाट भद्रपुर उडान (करिब ४५–५५ मिनेट) र त्यहाँबाट इलामसम्म करिब ३–४ घण्टाको सवारी हो। सडकबाट लामो दिन वा रातको बस, प्रायः १२–१५ घण्टा लाग्छ।",
    ),
  },
  {
    category: "getting-here",
    q: L("Can you arrange an airport pickup from Bhadrapur?", "भद्रपुर विमानस्थलबाट लिन आउन मिल्छ?"),
    a: L(T("airport transfers: available? price? how to book")),
  },
  {
    category: "getting-here",
    q: L("How do I get to Ilam from Darjeeling or Siliguri?", "दार्जिलिङ वा सिलिगुडीबाट इलाम कसरी आउने?"),
    a: L(
      "Ilam is close to the Indian border. From Siliguri, cross at Kakarbhitta (Mechi bridge) and drive up to Ilam. Indian and Nepali citizens can also use the Pashupatinagar crossing near Mirik. Travellers of other nationalities should use an official international checkpoint such as Kakarbhitta for their Nepal visa — check the current rules before you travel.",
      "इलाम भारतीय सीमाको नजिक छ। सिलिगुडीबाट काँकडभिट्टा (मेची पुल) हुँदै इलाम आउन सकिन्छ। भारतीय र नेपाली नागरिकले मिरिक नजिकको पशुपतिनगर नाका पनि प्रयोग गर्न सक्छन्। अन्य देशका यात्रुले भिसाका लागि काँकडभिट्टाजस्तो आधिकारिक अन्तर्राष्ट्रिय नाका प्रयोग गर्नुपर्छ — यात्रा अघि नियम जाँच्नुहोस्।",
    ),
  },
  {
    category: "getting-here",
    q: L("How far is the hotel from Ilam bazaar?", "होटल इलाम बजारबाट कति टाढा छ?"),
    a: L(T("distance and drive/walk time from Ilam bazaar")),
  },
  {
    category: "getting-here",
    q: L("Are there ATMs in Ilam?", "इलाममा एटीएम छ?"),
    a: L(
      "Yes, there are bank ATMs in Ilam bazaar. Carry some cash in Nepali rupees for small shops and tea stalls; many places also take Khalti or eSewa.",
      "छ, इलाम बजारमा बैंकका एटीएम छन्। सानो पसल र चिया पसलका लागि केही नगद राख्नुहोस्; धेरै ठाउँमा खल्ती वा इसेवा पनि चल्छ।",
    ),
  },
  // Weather
  {
    category: "weather",
    q: L("What is the best time to visit Ilam?", "इलाम घुम्न सबैभन्दा राम्रो समय कहिले हो?"),
    a: L(
      "October and November bring the clearest skies and the best chance of seeing Kanchenjunga. March to May is spring: first-flush tea and flowering rhododendrons. June to September is the monsoon — green and misty, with rain most days.",
      "कात्तिक–मंसिरमा आकाश सबैभन्दा सफा हुन्छ र कञ्चनजङ्घा देख्ने राम्रो सम्भावना हुन्छ। फागुन–जेठ वसन्त हो: पहिलो फ्लस चिया र फुलेका लालीगुराँस। असार–असोज वर्षा हो — हरियो र हुस्सुले ढाकिएको, प्रायः हरेक दिन पानी।",
    ),
  },
  {
    category: "weather",
    q: L("How cold does it get in winter?", "जाडोमा कति चिसो हुन्छ?"),
    a: L(
      "December to February days are mild and often clear, but mornings and nights are cold, especially higher up. Bring warm layers, a jacket and a hat.",
      "पुस–फागुनमा दिउँसो हल्का घाम र प्रायः सफा आकाश हुन्छ, तर बिहान र राति चिसो हुन्छ, विशेष गरी माथिल्लो भागमा। न्याना लुगा, ज्याकेट र टोपी ल्याउनुहोस्।",
    ),
  },
  {
    category: "weather",
    q: L("Can I see Kanchenjunga from Ilam?", "इलामबाट कञ्चनजङ्घा देखिन्छ?"),
    a: L(
      "On clear mornings, yes — especially from viewpoints such as Antu Danda at sunrise. Clear skies are most likely from October to December.",
      "सफा बिहान, देखिन्छ — विशेष गरी अन्तुडाँडाजस्ता ठाउँबाट सूर्योदयमा। कात्तिकदेखि पुससम्म आकाश सफा हुने सम्भावना धेरै हुन्छ।",
    ),
  },
  {
    category: "weather",
    q: L("Is the monsoon a bad time to visit?", "वर्षायाममा घुम्न आउनु नराम्रो हो?"),
    a: L(
      "Not bad, just different: the tea gardens are at their greenest and quietest, but expect rain, mist and slower roads. Leave extra travel time and pack rain gear.",
      "नराम्रो होइन, फरक मात्र: चिया बगान सबैभन्दा हरियो र शान्त हुन्छन्, तर पानी, हुस्सु र ढिलो सडकको अपेक्षा गर्नुहोस्। यात्रामा थप समय राख्नुहोस् र बर्सादी ल्याउनुहोस्।",
    ),
  },
  // Experiences
  {
    category: "experiences",
    q: L("What is Ilam cheese?", "इलामको चिज के हो?"),
    a: L(
      "Ilam is known for its dairy: soft and semi-hard cow's-milk cheese and churpi, the hard cheese of the eastern hills. Our cheese tasting puts several side by side with tea.",
      "इलाम दुग्ध पदार्थका लागि चिनिन्छ: गाईको दूधको नरम र अर्ध-कडा चिज, र पूर्वी पहाडको कडा चिज छुर्पी। हाम्रो चिज स्वादमा यिनलाई चियासँगै चाखिन्छ।",
    ),
  },
  {
    category: "experiences",
    q: L("What else is there to do around Ilam?", "इलाम वरिपरि अरू के गर्न सकिन्छ?"),
    a: L(
      "Walk the tea gardens at Kanyam and around Ilam, watch sunrise over Kanchenjunga from Antu Danda, visit Mai Pokhari lake (a protected wetland) and the waterfalls and forests along the hill roads.",
      "कन्याम र इलाम वरिपरिका चिया बगानमा घुम्नुहोस्, अन्तुडाँडाबाट कञ्चनजङ्घामाथि सूर्योदय हेर्नुहोस्, माइपोखरी (संरक्षित सिमसार) र पहाडी सडकका झरना र वन घुम्नुहोस्।",
    ),
  },
  {
    category: "experiences",
    q: L("Do I need to book experiences in advance?", "अनुभवहरू पहिले नै बुक गर्नुपर्छ?"),
    a: L(
      "It's best to: places in each session are limited. You can add experiences when you book your room, book them on their own online, or ask at reception.",
      "राम्रो हुन्छ: हरेक सत्रमा ठाउँ सीमित छ। कोठा बुक गर्दा अनुभव थप्न, अनलाइन छुट्टै बुक गर्न, वा रिसेप्सनमा सोध्न सकिन्छ।",
    ),
  },
  // Policies
  {
    category: "policies",
    q: L("What is the cancellation policy?", "रद्द गर्ने नीति के हो?"),
    a: L(
      "It depends on the rate. Flexible rates can be cancelled free of charge until the date shown when you book; non-refundable rates are cheaper but can't be refunded. You can cancel online from the link in your confirmation email.",
      "दरमा भर पर्छ। लचिलो दर बुक गर्दा देखाइएको मितिसम्म निःशुल्क रद्द गर्न सकिन्छ; फिर्ता नहुने दर सस्तो हुन्छ तर रकम फिर्ता हुँदैन। पुष्टि इमेलको लिंकबाट अनलाइन रद्द गर्न सकिन्छ।",
    ),
  },
  {
    category: "policies",
    q: L("How can I pay?", "कसरी भुक्तानी गर्न सकिन्छ?"),
    a: L(
      `Online with Khalti or eSewa when you book; you pay the full amount to confirm. ${T("international cards: once the gateway is chosen")}`,
    ),
  },
  {
    category: "policies",
    q: L("Are taxes included in the price?", "मूल्यमा कर समावेश छ?"),
    a: L(
      "The total you pay online includes service charge and 13% VAT. Room prices on the room pages are shown before taxes, and the booking page lists every charge before you pay.",
      "अनलाइन तिर्ने जम्मा रकममा सेवा शुल्क र १३% भ्याट समावेश छ। कोठा पेजमा कोठाको मूल्य कर अघिको देखिन्छ, र बुकिङ पेजमा भुक्तानी अघि हरेक शुल्क देखाइन्छ।",
    ),
  },
];

/* ── Journal drafts ── */

/** JSON-safe Tiptap node (Prisma Json columns need a JSON value, not unknown). */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type Node = Record<string, Json>;
const text = (t: string): Node => ({ type: "text", text: t });
const p = (t: string): Node => ({ type: "paragraph", content: [text(t)] });
const h2 = (t: string): Node => ({ type: "heading", attrs: { level: 2 }, content: [text(t)] });
const ul = (...items: string[]): Node => ({
  type: "bulletList",
  content: items.map((i) => ({ type: "listItem", content: [p(i)] })),
});
const doc = (...content: Node[]) => ({ type: "doc", content });

export interface SeedPost {
  slug: string;
  title: L;
  excerpt: L;
  body: { en: Node };
}

export const POSTS: SeedPost[] = [
  {
    slug: "two-days-in-ilam",
    title: L("Two days in Ilam: an easy itinerary", "इलाममा दुई दिन: सजिलो यात्रा योजना"),
    excerpt: L(
      "Tea gardens, a Kanchenjunga sunrise, a lake in the forest and plenty of tea — how to spend two unhurried days in Ilam.",
      "चिया बगान, कञ्चनजङ्घाको सूर्योदय, वनभित्रको ताल र प्रशस्त चिया — इलाममा दुई दिन फुर्सदमा कसरी बिताउने।",
    ),
    body: {
      en: doc(
        p(
          "Two days is enough to feel Ilam's pace: mornings in the tea rows, afternoons with a cup in hand, and one early start for the mountains. This plan keeps drives short and leaves room for the weather.",
        ),
        h2("Day 1: tea gardens and tasting"),
        ul(
          "Morning: walk the tea gardens while the pickers are out (in season, roughly March to November). The light is best before 10 am.",
          "Late morning: a tea factory visit in the picking season, to see withering, rolling and drying.",
          "Afternoon: a guided tasting of first- and second-flush Ilam teas, then local cheese.",
          "Evening: dinner and an early night — tomorrow starts before sunrise.",
        ),
        h2("Day 2: sunrise and the hills"),
        ul(
          "Before dawn: drive to Antu Danda for sunrise over Kanchenjunga. Clear skies are most likely from October to December; bring a warm jacket.",
          "Late morning: Mai Pokhari, a forest lake and protected wetland, quiet and good for a short walk.",
          "Afternoon: Ilam bazaar for tea, churpi and a look around, or a slow return to the hotel's terrace.",
        ),
        h2("Good to know"),
        ul(
          "Drive times in the hills are slower than the map suggests; we can arrange a car and driver.",
          T("hotel-specific timings, distances and what the hotel can arrange for each stop"),
        ),
      ),
    },
  },
  {
    slug: "ilam-tea-seasons",
    title: L("Ilam tea seasons: when to come for which flush", "इलामका चिया सिजन: कुन फ्लसका लागि कहिले आउने"),
    excerpt: L(
      "First flush in spring, second flush in early summer, monsoon and autumn flushes after — what each tastes like and the best time to visit for each.",
      "वसन्तमा पहिलो फ्लस, गर्मीको सुरुमा दोस्रो, त्यसपछि वर्षे र शरद फ्लस — हरेकको स्वाद र आउने राम्रो समय।",
    ),
    body: {
      en: doc(
        p(
          "Ilam's tea changes with the seasons. The same bushes give a pale, floral tea in spring and a darker, fuller one a few weeks later. Here is roughly when each flush is picked and what to expect in the cup. Exact dates move with the weather each year.",
        ),
        h2("First flush (about March–April)"),
        p(
          "The first picking after the winter rest. Light, bright and floral, with a pale golden liquor. The most sought-after Ilam teas, and the best time to see the gardens waking up.",
        ),
        h2("Second flush (about May–June)"),
        p("Fuller body, deeper amber colour and a fruity, sometimes muscatel character. Good with or without milk."),
        h2("Monsoon flush (about July–September)"),
        p(
          "Picked in the rains: stronger and more robust, often used for everyday and breakfast blends. The gardens are at their greenest.",
        ),
        h2("Autumn flush (about October–November)"),
        p(
          "Rounder and smoother, with a gentle sweetness — and autumn brings the clearest skies of the year for mountain views.",
        ),
        h2("When should you come?"),
        ul(
          "For first-flush tea and spring flowers: March to April.",
          "For tea and mountain views together: October to November.",
          "For green, quiet gardens and fewer visitors: the monsoon, if you don't mind rain.",
        ),
      ),
    },
  },
  {
    slug: "kathmandu-to-ilam",
    title: L("Kathmandu to Ilam: flights via Bhadrapur, and the road", "काठमाडौंदेखि इलाम: भद्रपुर हुँदै उडान र सडक"),
    excerpt: L(
      "The fastest way is a short flight to Bhadrapur and a drive up into the hills; the road takes a full day. Here is how each works.",
      "छिटो उपाय भद्रपुरसम्मको छोटो उडान र पहाडतिरको सवारी हो; सडकबाट पूरा दिन लाग्छ। हरेक कसरी हुन्छ यहाँ छ।",
    ),
    body: {
      en: doc(
        p(
          "Ilam sits in Nepal's far east, close to the Indian border. Most guests fly from Kathmandu to Bhadrapur and drive up; others come by road or from Darjeeling and Siliguri.",
        ),
        h2("By air: Kathmandu → Bhadrapur, then by road"),
        ul(
          "Flights from Kathmandu to Bhadrapur take about 45–55 minutes, with several airlines flying daily.",
          "From Bhadrapur the drive up to Ilam takes about 3–4 hours, climbing from the plains into the tea hills.",
          T("hotel airport transfer: price, booking, meeting point"),
        ),
        h2("By road from Kathmandu"),
        p(
          "Long-distance buses and private cars take a full day or a night, usually 12–15 hours depending on the road. Break the journey if you can.",
        ),
        h2("From Darjeeling or Siliguri"),
        p(
          "From Siliguri, cross at Kakarbhitta and drive up to Ilam. Indian and Nepali citizens can also cross at Pashupatinagar near Mirik. Other nationalities should use an official international checkpoint such as Kakarbhitta for their Nepal visa; rules change, so check before you travel.",
        ),
        h2("Tips"),
        ul(
          "Morning flights are more reliable in the monsoon and winter fog.",
          "Hill roads are slower than distances suggest; avoid driving after dark.",
          "Carry some cash in Nepali rupees for the road.",
        ),
      ),
    },
  },
  {
    slug: "ilam-vs-darjeeling",
    title: L("Ilam or Darjeeling? A tea lover's comparison", "इलाम कि दार्जिलिङ? चिया प्रेमीका लागि तुलना"),
    excerpt: L(
      "Same hills, same seasons, different pace: how Ilam compares with Darjeeling for tea, views, crowds and getting there.",
      "उही पहाड, उही सिजन, फरक गति: चिया, दृश्य, भीड र पुग्ने बाटोमा इलाम र दार्जिलिङको तुलना।",
    ),
    body: {
      en: doc(
        p(
          "Ilam and Darjeeling share the same ridges of the eastern Himalaya, only a short distance apart across the border. The teas are close cousins; the experience of visiting is not.",
        ),
        h2("The tea"),
        p(
          "Both grow orthodox tea on steep slopes with the same flush seasons. Darjeeling is the famous name with long-established estates; Ilam's gardens are smaller and less known abroad, and its teas are often excellent value. Taste them side by side — the differences are subtle and fun to find.",
        ),
        h2("Pace and crowds"),
        p(
          "Darjeeling is a busy hill town with a long tourist history. Ilam is quieter: fewer visitors, smaller roads, and tea gardens you can walk through without a crowd.",
        ),
        h2("Views"),
        p("Both look toward Kanchenjunga on clear days. In Ilam, sunrise from Antu Danda is the classic view."),
        h2("Getting there"),
        p(
          "Darjeeling is reached through Bagdogra or New Jalpaiguri in India; Ilam through Bhadrapur in Nepal or overland from Siliguri. They are close enough to combine in one trip, subject to border rules for your nationality.",
        ),
        h2("Which should you choose?"),
        ul(
          "Choose Darjeeling for history, heritage estates and a lively town.",
          "Choose Ilam for quiet tea gardens, local cheese and a slower stay.",
          "Or do both, and taste the difference in the cup.",
        ),
      ),
    },
  },
];
