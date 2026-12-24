// What the Mangawy crew says in the welcome tours (components/tour).
import type { CrewId } from '@/components/tour/Crew';
import { useI18n } from './I18nProvider';

export type FanStep = 'welcome' | 'watch' | 'discover' | 'manga' | 'community' | 'arena' | 'shops' | 'you' | 'start';
export type ShopStep = 'welcome' | 'open' | 'items' | 'orders' | 'sales' | 'start';

interface Scene {
  title: string;
  /** What the character says; `name` is the visitor's first name. */
  say: (name: string) => string;
  /** Three short points on the card. */
  points?: [string, string, string];
}

interface Text {
  label: string;
  skip: string;
  next: string;
  back: string;
  finish: string;
  goTo: (n: number, of: number) => string;
  inMenu: string;
  where: string;
  crew: Record<CrewId, { name: string; role: string }>;
  fan: Record<FanStep, Scene>;
  shop: Record<ShopStep, Scene>;
  picks: { watch: string; play: string; talk: string; shop: string; browse: string };
  replay: { title: string; copy: string; button: string };
}

const en: Text = {
  label: 'Welcome tour',
  skip: 'Skip',
  next: 'Next',
  back: 'Back',
  finish: 'Start',
  goTo: (n, of) => `Part ${n} of ${of}`,
  inMenu: 'In the menu:',
  where: 'Where do you want to start?',
  crew: {
    mawy: { name: 'Mawy', role: 'Your guide' },
    ren: { name: 'Ren', role: 'Never misses an episode' },
    kai: { name: 'Kai', role: 'Finds any anime' },
    yumi: { name: 'Yumi', role: 'Lives in manga' },
    hana: { name: 'Hana', role: 'Knows everyone' },
    ryu: { name: 'Ryu', role: 'Arena champion' },
    sora: { name: 'Sora', role: 'Shopkeeper' },
    toki: { name: 'Toki', role: 'Keeper of time' },
  },
  fan: {
    welcome: {
      title: 'Welcome to Mangawy',
      say: (n) => `Hi ${n}! I’m Mawy. My friends and I will show you around. It only takes a minute!`,
      points: ['Watch anime and follow manga', 'Talk and compete with other fans', 'Buy from anime shops'],
    },
    watch: {
      title: 'Series and movies',
      say: () => 'I’m Ren! Popcorn ready? Pick a series or a movie and press play. If you stop halfway, I remember the exact minute.',
      points: ['Series and movies each have their own page', '“Watchable now” shows what you can play today', 'Continue watching from the home page'],
    },
    discover: {
      title: 'Discover',
      say: () => 'Kai here! Forgot an anime’s name? Give me any clue: a character, a voice actor, even a picture of a scene. I’ll find it!',
      points: ['Search by character, voice actor, studio or year', 'Upload a picture of a scene', 'Or just describe the story'],
    },
    manga: {
      title: 'Manga',
      say: () => 'Shh… I’m Yumi, and this is my favourite corner. Open a chapter and turn the pages like a real book. I’ll keep your place for you!',
      points: ['Browse by genre or by name', 'Drag a page to turn it, or scroll', 'Carry on from the page you left'],
    },
    community: {
      title: 'Community',
      say: () => 'I’m Hana! Anime is better with friends. Join a group or make your own, then chat, react and send pictures.',
      points: ['Public groups that anyone can join', 'Private groups with an invite link', 'Pictures, replies and reactions, live'],
    },
    arena: {
      title: 'The Arena',
      say: () => 'Ryu’s the name! Think you know anime? Prove it: play trivia, finish quests and beat me to the top!',
      points: ['A new daily challenge, plus survival mode', 'Quests give you XP and badges', 'Duel your friends and climb the ranking'],
    },
    shops: {
      title: 'Shops',
      say: () => 'Welcome, welcome! I’m Sora. Figures, clothes, posters… Order from a shop here and pay in cash when it arrives.',
      points: ['Mangawy checks every shop first', 'Pay the shop in cash on delivery', 'Follow each order in “My orders”'],
    },
    you: {
      title: 'Your history and profile',
      say: () => 'I am Toki. I keep every episode you watch, so you never lose your place. And your profile? Make it yours.',
      points: ['History shows what you watched and when', 'Add your photo, a status and a badge', 'Your level and stats in one place'],
    },
    start: {
      title: 'You’re one of us now!',
      say: (n) => `That’s everyone! Need help, ${n}? Press “Ask Mawy” any time and I’ll find you something to watch.`,
    },
  },
  shop: {
    welcome: {
      title: 'Welcome, shop owner',
      say: (n) => `Hi ${n}! I’m Mawy. Sora will show you how to sell on Mangawy, and it only takes a minute!`,
      points: ['Open your shop', 'Add your products', 'Receive orders'],
    },
    open: {
      title: 'Open your shop',
      say: () => 'I’m Sora! First, tell us about your shop. A Mangawy admin checks it, and you can follow the answer right here.',
      points: ['Fill in your shop’s details and logo', 'An admin checks it', 'Once it is verified, you can add products'],
    },
    items: {
      title: 'Add your products',
      say: () => 'Good photos sell! Add the price and how many you have, then link the product to its anime or manga so fans find it.',
      points: ['Photos, price, stock and category', 'Link it to an anime or manga', 'Hide or show a product any time'],
    },
    orders: {
      title: 'Receive orders',
      say: () => 'Toki here. When an order arrives, we email you too. Confirm it, ship it, then mark it as delivered.',
      points: ['Confirm, ship, deliver: one button each', 'The customer pays you in cash on delivery', 'Customers see each step'],
    },
    sales: {
      title: 'Watch your sales',
      say: () => 'Ryu here! Now for the score: your sales per day, your best sellers, and what is about to run out.',
      points: ['Sales for each day', 'Your best-selling products', 'A warning when stock is low'],
    },
    start: {
      title: 'Your shop is waiting!',
      say: (n) => `You’re ready, ${n}! And you’re a fan too: you can watch, chat and play like everyone else.`,
    },
  },
  picks: { watch: 'Watch anime', play: 'Play in the Arena', talk: 'Meet the fans', shop: 'My shop', browse: 'Look around Mangawy' },
  replay: { title: 'Meet the Mangawy crew', copy: 'Mawy and friends can show you around the website again.', button: 'Play the tour' },
};

/** Keeps a Latin name in its place inside an Arabic sentence. */
const iso = (s: string) => `\u2068${s}\u2069`;

const ar: Text = {
  label: 'جولة الترحيب',
  skip: 'تخطّي',
  next: 'اللي بعده',
  back: 'رجوع',
  finish: 'يلا نبدأ',
  goTo: (n, of) => `جزء ${n} من ${of}`,
  inMenu: 'في القايمة:',
  where: 'تحب تبدأ منين؟',
  crew: {
    mawy: { name: 'ماوي', role: 'مرشدك هنا' },
    ren: { name: 'رين', role: 'مبيفوّتش ولا حلقة' },
    kai: { name: 'كاي', role: 'بيلاقي أي أنمي' },
    yumi: { name: 'يومي', role: 'عايشة جوه المانجا' },
    hana: { name: 'هنا', role: 'تعرف الناس كلها' },
    ryu: { name: 'ريو', role: 'بطل الساحة' },
    sora: { name: 'سورا', role: 'صاحبة المحل' },
    toki: { name: 'توكي', role: 'حارسة الوقت' },
  },
  fan: {
    welcome: {
      title: 'أهلًا بيك في مانجاوي',
      say: (n) => `أهلًا يا ${iso(n)}! أنا ماوي. أنا وصحابي هنلففك في المكان، ومش هناخد من وقتك غير دقيقة!`,
      points: ['اتفرج على أنمي وتابع المانجا', 'اتكلم ونافس الفانز', 'اشتري من محلات الأنمي'],
    },
    watch: {
      title: 'المسلسلات والأفلام',
      say: () => 'أنا رين! الفشار جاهز؟ اختار مسلسل أو فيلم وشغّله. ولو وقفت في النص، أنا فاكر الدقيقة بالظبط.',
      points: ['المسلسلات ليها صفحة والأفلام ليها صفحة', '«متاح للمشاهدة» بيوريك اللي يشتغل دلوقتي', 'كمّل اللي بتتفرج عليه من الرئيسية'],
    },
    discover: {
      title: 'اكتشف',
      say: () => 'معاك كاي! ناسي اسم أنمي؟ اديني أي دليل: شخصية، مؤدي صوت، أو حتى صورة من مشهد، وأنا هلاقيه!',
      points: ['دوّر بالشخصية أو مؤدي الصوت أو الاستوديو أو السنة', 'ارفع صورة من مشهد', 'أو احكي القصة بس'],
    },
    manga: {
      title: 'المانجا',
      say: () => 'هششش… أنا يومي، وده أحب ركن ليا. افتح أي فصل واقلب الصفحات زي كتاب حقيقي، وأنا هفتكرلك مكانك!',
      points: ['دوّر بالنوع أو بالاسم', 'اسحب الصفحة عشان تقلبها، أو مرّر لتحت', 'كمّل من الصفحة اللي وقفت عندها'],
    },
    community: {
      title: 'المجتمع',
      say: () => 'أنا هنا! الأنمي أحلى مع الصحاب. ادخل جروب أو اعمل جروبك، واتكلم واتفاعل وابعت صور.',
      points: ['جروبات عامة أي حد يدخلها', 'جروبات خاصة بلينك دعوة', 'صور وردود وتفاعلات في ساعتها'],
    },
    arena: {
      title: 'الساحة',
      say: () => 'اسمي ريو! فاكر نفسك فاهم في الأنمي؟ وريني: العب تريفيا، وخلّص المهام، واسبقني على القمة!',
      points: ['تحدي جديد كل يوم، ووضع البقاء', 'المهام بتديك XP وأوسمة', 'واجه صحابك واطلع في الترتيب'],
    },
    shops: {
      title: 'المحلات',
      say: () => 'أهلًا أهلًا! أنا سورا. فيجرز ولبس وبوسترات… اطلب من أي محل هنا وادفع كاش لما الطلب يوصلك.',
      points: ['مانجاوي بيراجع كل محل الأول', 'ادفع للمحل كاش عند الاستلام', 'تابع كل طلب من «طلباتي»'],
    },
    you: {
      title: 'سجلّك وبروفايلك',
      say: () => 'أنا توكي. بحفظ كل حلقة بتتفرج عليها عشان متتوهش أبدًا. وبروفايلك؟ خليه شبهك.',
      points: ['السجل بيوريك اتفرجت على إيه وإمتى', 'حط صورتك وحالتك ووسامك', 'مستواك وأرقامك في مكان واحد'],
    },
    start: {
      title: 'بقيت واحد مننا!',
      say: (n) => `كده عرفتنا كلنا! محتاج مساعدة يا ${iso(n)}؟ دوس «اسأل ماوي» في أي وقت، وهلاقيلك حاجة تتفرج عليها.`,
    },
  },
  shop: {
    welcome: {
      title: 'أهلًا بصاحب المحل',
      say: (n) => `أهلًا يا ${iso(n)}! أنا ماوي. سورا هتوريك إزاي تبيع على مانجاوي، ومش هناخد غير دقيقة!`,
      points: ['افتح محلك', 'ضيف منتجاتك', 'استقبل الطلبات'],
    },
    open: {
      title: 'افتح محلك',
      say: () => 'أنا سورا! الأول احكيلنا عن محلك. أدمن من مانجاوي هيراجعه، وهتتابع الرد من هنا.',
      points: ['اكتب بيانات المحل وحط اللوجو', 'أدمن بيراجعه', 'أول ما يتوثّق تقدر تضيف منتجات'],
    },
    items: {
      title: 'ضيف منتجاتك',
      say: () => 'الصورة الحلوة بتبيع! اكتب السعر والكمية، واربط المنتج بالأنمي أو المانجا بتاعته عشان الفانز يلاقوه.',
      points: ['صور وسعر وكمية وقسم', 'اربطه بأنمي أو مانجا', 'اخفي المنتج أو اظهره في أي وقت'],
    },
    orders: {
      title: 'استقبل الطلبات',
      say: () => 'معاك توكي. لما ييجي طلب هنبعتلك إيميل كمان. أكّده، واشحنه، وبعدين علّم إنه اتسلّم.',
      points: ['تأكيد وشحن وتسليم: زرار لكل خطوة', 'العميل بيدفعلك كاش عند الاستلام', 'العميل بيشوف كل خطوة'],
    },
    sales: {
      title: 'تابع مبيعاتك',
      say: () => 'معاك ريو! دلوقتي النتيجة: مبيعاتك كل يوم، وأكتر حاجة بتتباع، وإيه اللي قرّب يخلص.',
      points: ['مبيعات كل يوم', 'أكتر منتجات بتتباع', 'تنبيه لما الكمية تقل'],
    },
    start: {
      title: 'محلك مستنيك!',
      say: (n) => `كده إنت جاهز يا ${iso(n)}! وإنت كمان من الفانز: اتفرج واتكلم والعب زي الكل.`,
    },
  },
  picks: { watch: 'اتفرج على أنمي', play: 'العب في الساحة', talk: 'اتعرف على الفانز', shop: 'محلي', browse: 'لف في مانجاوي' },
  replay: { title: 'اتعرف على فريق مانجاوي', copy: 'ماوي وصحابه يقدروا يلففوك في الموقع تاني.', button: 'شغّل الجولة' },
};

/** Both languages (for the tests). */
export const tourTexts = { en, ar };

export function useTourText(): Text {
  return useI18n().lang === 'ar' ? ar : en;
}
