// Anime and manga catalogue, converted from the mobile app
// (Mobile app/lib/features/home/data/catalog.dart). Keep the two in step
// until both read the catalogue from the backend.

export type Genre = 'action' | 'adventure' | 'drama' | 'comedy' | 'fantasy' | 'mystery' | 'romance';
export const GENRES: Genre[] = ['action', 'adventure', 'drama', 'comedy', 'fantasy', 'mystery', 'romance'];

export type AnimeKind = 'series' | 'movie' | 'ova';

export type StoryTheme =
  | 'friendship' | 'family' | 'revenge' | 'school' | 'survival' | 'supernatural' | 'demons' | 'curses'
  | 'pirates' | 'magic' | 'ninja' | 'spies' | 'journey' | 'comingOfAge' | 'war';
export const THEMES: StoryTheme[] = [
  'friendship', 'family', 'revenge', 'school', 'survival', 'supernatural', 'demons', 'curses',
  'pirates', 'magic', 'ninja', 'spies', 'journey', 'comingOfAge', 'war',
];

/** Text per language; falls back to English. */
export type LocalizedText = Record<string, string>;
export const textOf = (text: LocalizedText, lang: string) => text[lang] ?? text.en ?? '';

export interface CastMember {
  character: string;
  voiceActor: string;
}

export interface MangaTitle {
  id: string;
  title: string;
  author: string;
  genres: Genre[];
  chapters: number;
  rating: number;
  year: number;
  accent: string;
  synopsis: LocalizedText;
  ongoing?: boolean;
  isNew?: boolean;
  trending?: boolean;
  cover?: string;
  coverAlignment?: number;
  figure?: string;
}

export interface AnimeTitle {
  id: string;
  title: string;
  kind: AnimeKind;
  genres: Genre[];
  episodes: number;
  /** Length of one episode (or of the movie). */
  minutes: number;
  rating: number;
  year: number;
  views: number;
  accent: string;
  synopsis: LocalizedText;
  studio: string;
  cast: CastMember[];
  themes: StoryTheme[];
  /** Dominant colours of the key art. */
  palette: string[];
  art?: string;
  artAlignment?: number;
  figure?: string;
}

export const ART = {
  logo: '/art/logo-256.png',
  sky: '/art/home_sky.jpg',
  profileBanner: '/art/profile_banner.jpg',
  chatMap: '/art/chat_map.jpg',
  book: '/art/item_book.png',
  compass: '/art/item_compass.png',
  chest: '/art/item_chest.png',
  eren: '/art/item_eren.png',
  akatsuki: '/art/item_akatsuki.png',
  mangaOpen: '/art/item_manga_open.png',
  coverOnePunch: '/art/cover_one_punch.jpg',
  coverBleach: '/art/cover_bleach.png',
  avatarItachi: '/art/avatar_itachi.jpg',
  avatarEren: '/art/avatar_eren.jpg',
  avatarIchigo: '/art/avatar_ichigo.jpg',
  avatarSaitama: '/art/avatar_saitama.jpg',
} as const;

const t = (en: string, ar: string): LocalizedText => ({ en, ar });

export const MANGA: MangaTitle[] = [
    {
      id: 'jjk',
      title: 'Jujutsu Kaisen',
      author: 'Gege Akutami',
      genres: ['action', 'fantasy'],
      chapters: 271,
      rating: 4.8,
      year: 2018,
      accent: '#7A2CF5',
      trending: true,
      synopsis: t(
        'A high-schooler swallows a cursed finger to save his friends and joins a secret school of sorcerers.',
        'طالب ثانوي بيبلع صباع ملعون عشان ينقذ صحابه، ويدخل مدرسة سرية للسحرة.',
      ),
    },
    {
      id: 'aot',
      title: 'Attack on Titan',
      author: 'Hajime Isayama',
      genres: ['action', 'drama', 'mystery'],
      chapters: 139,
      rating: 4.9,
      year: 2009,
      accent: '#B5523B',
      trending: true,
      figure: ART.eren,
      synopsis: t(
        'Humanity hides behind giant walls from man-eating Titans, until the day the walls fall.',
        'البشر مستخبيين ورا أسوار عملاقة من العمالقة اللي بتاكل الناس، لحد اليوم اللي الأسوار وقعت فيه.',
      ),
    },
    {
      id: 'opm',
      title: 'One-Punch Man',
      author: 'ONE · Yusuke Murata',
      genres: ['action', 'comedy'],
      chapters: 200,
      rating: 4.7,
      year: 2012,
      accent: '#E9C46A',
      isNew: true,
      ongoing: true,
      cover: ART.coverOnePunch,
      synopsis: t(
        'A hero who beats every enemy with one punch searches for a fight that can still excite him.',
        'بطل بيهزم أي عدو بضربة واحدة، وبيدوّر على خناقة لسه تقدر تحمّسه.',
      ),
    },
    {
      id: 'ds',
      title: 'Demon Slayer',
      author: 'Koyoharu Gotouge',
      genres: ['action', 'adventure', 'drama'],
      chapters: 205,
      rating: 4.8,
      year: 2016,
      accent: '#1F8A5B',
      trending: true,
      synopsis: t(
        'After demons attack his family, a kind boy trains as a slayer to turn his sister human again.',
        'بعد ما الشياطين هجمت على عيلته، ولد طيب بيتدرب يبقى صياد شياطين عشان يرجّع أخته إنسانة.',
      ),
    },
    {
      id: 'mob',
      title: 'Mob Psycho 100',
      author: 'ONE',
      genres: ['action', 'comedy'],
      chapters: 101,
      rating: 4.7,
      year: 2012,
      accent: '#2EC4B6',
      synopsis: t(
        'A shy boy with huge psychic power just wants a normal life and maybe a few friends.',
        'ولد خجول عنده قوة نفسية رهيبة، وكل اللي عايزه حياة عادية وشوية صحاب.',
      ),
    },
    {
      id: 'op',
      title: 'One Piece',
      author: 'Eiichiro Oda',
      genres: ['adventure', 'comedy', 'fantasy'],
      chapters: 1130,
      rating: 4.9,
      year: 1997,
      accent: '#E63946',
      ongoing: true,
      trending: true,
      synopsis: t(
        'A rubber-bodied pirate sets sail with a ragtag crew to find the legendary One Piece treasure.',
        'قرصان جسمه من المطاط بيبحر مع طاقم غريب عشان يلاقي كنز الون بيس الأسطوري.',
      ),
    },
    {
      id: 'bleach',
      title: 'Bleach',
      author: 'Tite Kubo',
      genres: ['action', 'fantasy'],
      chapters: 686,
      rating: 4.6,
      year: 2001,
      accent: '#F77F00',
      cover: ART.coverBleach,
      synopsis: t(
        'A teenager who can see ghosts gains the powers of a Soul Reaper and guards the living world.',
        'مراهق بيشوف الأرواح بياخد قوة حاصد الأرواح وبيحمي عالم الأحياء.',
      ),
    },
    {
      id: 'naruto',
      title: 'Naruto',
      author: 'Masashi Kishimoto',
      genres: ['action', 'adventure'],
      chapters: 700,
      rating: 4.7,
      year: 1999,
      accent: '#FF8C42',
      cover: ART.profileBanner,
      coverAlignment: 0.42,
      synopsis: t(
        'An outcast ninja with a fox spirit sealed inside him dreams of becoming his village’s leader.',
        'نينجا منبوذ جواه روح ثعلب مختومة، وحلمه يبقى زعيم قريته.',
      ),
    },
    {
      id: 'frieren',
      title: 'Frieren',
      author: 'Kanehito Yamada',
      genres: ['fantasy', 'adventure', 'drama'],
      chapters: 140,
      rating: 4.9,
      year: 2020,
      accent: '#4CC9F0',
      isNew: true,
      ongoing: true,
      trending: true,
      synopsis: t(
        'An elf mage who outlives her heroic party sets out to understand the people she lost.',
        'ساحرة من الإلف بتعيش أكتر من فريقها البطل، فبتسافر عشان تفهم الناس اللي خسرتهم.',
      ),
    },
    {
      id: 'csm',
      title: 'Chainsaw Man',
      author: 'Tatsuki Fujimoto',
      genres: ['action', 'mystery'],
      chapters: 190,
      rating: 4.6,
      year: 2018,
      accent: '#FF6B35',
      isNew: true,
      ongoing: true,
      synopsis: t(
        'A broke devil hunter merges with his chainsaw dog and gets pulled into a deadly agency.',
        'صياد شياطين مفلس بيندمج مع كلبه المنشار ويتسحب لوكالة خطيرة.',
      ),
    },
    {
      id: 'spy',
      title: 'Spy x Family',
      author: 'Tatsuya Endo',
      genres: ['comedy', 'action'],
      chapters: 110,
      rating: 4.7,
      year: 2019,
      accent: '#E5989B',
      isNew: true,
      ongoing: true,
      synopsis: t(
        'A spy, an assassin and a mind-reading girl fake a family, each hiding a secret from the others.',
        'جاسوس وقاتلة وبنت بتقرا الأفكار بيمثلوا إنهم عيلة، وكل واحد مخبي سر عن التانيين.',
      ),
    },
    {
      id: 'horimiya',
      title: 'Horimiya',
      author: 'HERO · Daisuke Hagiwara',
      genres: ['romance', 'comedy'],
      chapters: 125,
      rating: 4.5,
      year: 2011,
      accent: '#FF8FAB',
      synopsis: t(
        'Two classmates discover each other’s hidden sides outside school and slowly fall in love.',
        'زميلين في الفصل بيكتشفوا وشوش مخفية لبعض برا المدرسة، وبيحبوا بعض واحدة واحدة.',
      ),
    },
];

export const ANIME: AnimeTitle[] = [
    {
      id: 'aot-tv',
      title: 'Attack on Titan',
      kind: 'series',
      genres: ['action', 'drama', 'mystery'],
      episodes: 94,
      minutes: 24,
      rating: 4.9,
      year: 2013,
      views: 12400000,
      accent: '#2F6B4F',
      figure: ART.eren,
      studio: 'Wit Studio · MAPPA',
      cast: [
        { character: 'Eren Yeager', voiceActor: 'Yuki Kaji' },
        { character: 'Mikasa Ackerman', voiceActor: 'Yui Ishikawa' },
        { character: 'Armin Arlert', voiceActor: 'Marina Inoue' },
        { character: 'Levi', voiceActor: 'Hiroshi Kamiya' },
      ],
      themes: ['war', 'survival', 'revenge', 'friendship'],
      palette: ['#2F6B4F', '#8B5A2B', '#D9C9A3'],
      synopsis: t(
        'Eren joins the Survey Corps to fight the Titans and uncover what lies beyond the walls.',
        'إرين بينضم لفيلق الاستطلاع عشان يحارب العمالقة ويكشف اللي ورا الأسوار.',
      ),
    },
    {
      id: 'ds-tv',
      title: 'Demon Slayer',
      kind: 'series',
      genres: ['action', 'drama'],
      episodes: 63,
      minutes: 24,
      rating: 4.8,
      year: 2019,
      views: 9800000,
      accent: '#1F8A5B',
      studio: 'ufotable',
      cast: [
        { character: 'Tanjiro Kamado', voiceActor: 'Natsuki Hanae' },
        { character: 'Nezuko Kamado', voiceActor: 'Akari Kitō' },
        { character: 'Zenitsu Agatsuma', voiceActor: 'Hiro Shimono' },
        { character: 'Inosuke Hashibira', voiceActor: 'Yoshitsugu Matsuoka' },
      ],
      themes: ['demons', 'family', 'revenge', 'journey'],
      palette: ['#1F8A5B', '#1A1A1A', '#7A2E2E'],
      synopsis: t(
        'An action-drama about Tanjiro’s journey to cure his sister and avenge his family.',
        'أنمي من نمط الأكشن والدراما عن رحلة تانجيرو لعلاج أخته والانتقام لعيلته.',
      ),
    },
    {
      id: 'naruto-tv',
      title: 'Naruto Shippuden',
      kind: 'series',
      genres: ['action', 'adventure'],
      episodes: 500,
      minutes: 23,
      rating: 4.7,
      year: 2007,
      views: 8700000,
      accent: '#3A5A8C',
      art: ART.profileBanner,
      artAlignment: 0.42,
      studio: 'Pierrot',
      cast: [
        { character: 'Naruto Uzumaki', voiceActor: 'Junko Takeuchi' },
        { character: 'Sasuke Uchiha', voiceActor: 'Noriaki Sugiyama' },
        { character: 'Sakura Haruno', voiceActor: 'Chie Nakamura' },
        { character: 'Itachi Uchiha', voiceActor: 'Hideo Ishikawa' },
        { character: 'Kakashi Hatake', voiceActor: 'Kazuhiko Inoue' },
      ],
      themes: ['ninja', 'friendship', 'comingOfAge', 'war'],
      palette: ['#3A5A8C', '#1C2A44', '#8E1E2E'],
      synopsis: t(
        'Naruto returns after years of training as the Akatsuki hunt the tailed beasts.',
        'ناروتو بيرجع بعد سنين تدريب، والأكاتسكي بيطاردوا الوحوش ذات الذيول.',
      ),
    },
    {
      id: 'jjk-tv',
      title: 'Jujutsu Kaisen',
      kind: 'series',
      genres: ['action', 'fantasy'],
      episodes: 47,
      minutes: 24,
      rating: 4.8,
      year: 2020,
      views: 9100000,
      accent: '#7A2CF5',
      studio: 'MAPPA',
      cast: [
        { character: 'Yuji Itadori', voiceActor: 'Junya Enoki' },
        { character: 'Megumi Fushiguro', voiceActor: 'Yuma Uchida' },
        { character: 'Nobara Kugisaki', voiceActor: 'Asami Seto' },
        { character: 'Satoru Gojo', voiceActor: 'Yuichi Nakamura' },
        { character: 'Ryomen Sukuna', voiceActor: 'Junichi Suwabe' },
      ],
      themes: ['curses', 'school', 'supernatural', 'friendship'],
      palette: ['#7A2CF5', '#1B1F3B', '#E07A8F'],
      synopsis: t(
        'Yuji Itadori fights curses alongside Megumi and Nobara under the strongest sorcerer.',
        'يوجي إيتادوري بيحارب اللعنات مع ميغومي ونوبارا تحت إيد أقوى ساحر.',
      ),
    },
    {
      id: 'op-tv',
      title: 'One Piece',
      kind: 'series',
      genres: ['adventure', 'comedy', 'fantasy'],
      episodes: 1120,
      minutes: 24,
      rating: 4.8,
      year: 1999,
      views: 11200000,
      accent: '#E63946',
      studio: 'Toei Animation',
      cast: [
        { character: 'Monkey D. Luffy', voiceActor: 'Mayumi Tanaka' },
        { character: 'Roronoa Zoro', voiceActor: 'Kazuya Nakai' },
        { character: 'Nami', voiceActor: 'Akemi Okamura' },
        { character: 'Sanji', voiceActor: 'Hiroaki Hirata' },
      ],
      themes: ['pirates', 'journey', 'friendship'],
      palette: ['#E63946', '#F4D35E', '#1D70B8'],
      synopsis: t(
        'Luffy and the Straw Hat crew sail the Grand Line in search of the ultimate treasure.',
        'لوفي وطاقم قبعة القش بيبحروا في الجراند لاين بحثاً عن الكنز الأعظم.',
      ),
    },
    {
      id: 'frieren-tv',
      title: 'Frieren',
      kind: 'series',
      genres: ['fantasy', 'adventure', 'drama'],
      episodes: 28,
      minutes: 24,
      rating: 4.9,
      year: 2023,
      views: 6400000,
      accent: '#4CC9F0',
      studio: 'Madhouse',
      cast: [
        { character: 'Frieren', voiceActor: 'Atsumi Tanezaki' },
        { character: 'Fern', voiceActor: 'Kana Ichinose' },
        { character: 'Stark', voiceActor: 'Chiaki Kobayashi' },
        { character: 'Himmel', voiceActor: 'Nobuhiko Okamoto' },
      ],
      themes: ['magic', 'journey', 'friendship'],
      palette: ['#4CC9F0', '#F1F5F9', '#6A994E'],
      synopsis: t(
        'A quiet, beautiful journey about time, memory and what it means to know someone.',
        'رحلة هادية وجميلة عن الوقت والذكريات ويعني إيه تعرف حد بجد.',
      ),
    },
    {
      id: 'spy-tv',
      title: 'Spy x Family',
      kind: 'series',
      genres: ['comedy', 'action'],
      episodes: 37,
      minutes: 24,
      rating: 4.7,
      year: 2022,
      views: 7000000,
      accent: '#E5989B',
      studio: 'Wit Studio · CloverWorks',
      cast: [
        { character: 'Loid Forger', voiceActor: 'Takuya Eguchi' },
        { character: 'Anya Forger', voiceActor: 'Atsumi Tanezaki' },
        { character: 'Yor Forger', voiceActor: 'Saori Hayami' },
      ],
      themes: ['spies', 'family', 'school'],
      palette: ['#E5989B', '#222222', '#2D6A4F'],
      synopsis: t(
        'Twilight’s fake family keeps getting real, one chaotic mission at a time.',
        'عيلة تويلايت المزيفة بتبقى حقيقية أكتر، مع كل مهمة مجنونة.',
      ),
    },
    {
      id: 'jjk0',
      title: 'Jujutsu Kaisen 0',
      kind: 'movie',
      genres: ['action', 'fantasy'],
      episodes: 1,
      minutes: 105,
      rating: 4.7,
      year: 2021,
      views: 5200000,
      accent: '#5A189A',
      studio: 'MAPPA',
      cast: [
        { character: 'Yuta Okkotsu', voiceActor: 'Megumi Ogata' },
        { character: 'Rika Orimoto', voiceActor: 'Kana Hanazawa' },
        { character: 'Satoru Gojo', voiceActor: 'Yuichi Nakamura' },
      ],
      themes: ['curses', 'school', 'supernatural'],
      palette: ['#5A189A', '#EDEDED', '#111111'],
      synopsis: t(
        'Yuta Okkotsu is haunted by the curse of his childhood friend, and must learn to control her.',
        'يوتا أوكوتسو مطارد بلعنة صاحبة طفولته، ولازم يتعلم يسيطر عليها.',
      ),
    },
    {
      id: 'mugen',
      title: 'Demon Slayer: Mugen Train',
      kind: 'movie',
      genres: ['action', 'drama'],
      episodes: 1,
      minutes: 117,
      rating: 4.8,
      year: 2020,
      views: 6100000,
      accent: '#D62828',
      studio: 'ufotable',
      cast: [
        { character: 'Tanjiro Kamado', voiceActor: 'Natsuki Hanae' },
        { character: 'Kyojuro Rengoku', voiceActor: 'Satoshi Hino' },
        { character: 'Enmu', voiceActor: 'Daisuke Hirakawa' },
      ],
      themes: ['demons', 'supernatural', 'family'],
      palette: ['#D62828', '#F77F00', '#14213D'],
      synopsis: t(
        'Tanjiro and the Flame Hashira board a train where passengers keep vanishing.',
        'تانجيرو وهاشيرا اللهب بيركبوا قطر الركاب فيه بيختفوا واحد ورا التاني.',
      ),
    },
    {
      id: 'your-name',
      title: 'Your Name',
      kind: 'movie',
      genres: ['romance', 'drama', 'fantasy'],
      episodes: 1,
      minutes: 106,
      rating: 4.9,
      year: 2016,
      views: 7800000,
      accent: '#F4A261',
      studio: 'CoMix Wave Films',
      cast: [
        { character: 'Taki Tachibana', voiceActor: 'Ryunosuke Kamiki' },
        { character: 'Mitsuha Miyamizu', voiceActor: 'Mone Kamishiraishi' },
      ],
      themes: ['supernatural', 'comingOfAge', 'school'],
      palette: ['#F4A261', '#6D597A', '#457B9D'],
      synopsis: t(
        'A city boy and a country girl start waking up in each other’s bodies.',
        'ولد من المدينة وبنت من الريف بيبدأوا يصحوا في جسم بعض.',
      ),
    },
    {
      id: 'suzume',
      title: 'Suzume',
      kind: 'movie',
      genres: ['adventure', 'fantasy'],
      episodes: 1,
      minutes: 122,
      rating: 4.6,
      year: 2022,
      views: 4300000,
      accent: '#48CAE4',
      studio: 'CoMix Wave Films',
      cast: [
        { character: 'Suzume Iwato', voiceActor: 'Nanoka Hara' },
        { character: 'Souta Munakata', voiceActor: 'Hokuto Matsumura' },
      ],
      themes: ['journey', 'supernatural', 'comingOfAge'],
      palette: ['#48CAE4', '#0077B6', '#FFD166'],
      synopsis: t(
        'A girl travels across Japan closing mysterious doors before disaster slips through.',
        'بنت بتلف اليابان تقفل أبواب غامضة قبل ما الكوارث تعدي منها.',
      ),
    },
    {
      id: 'hellsing',
      title: 'Hellsing Ultimate',
      kind: 'ova',
      genres: ['action', 'mystery'],
      episodes: 10,
      minutes: 50,
      rating: 4.6,
      year: 2006,
      views: 2100000,
      accent: '#9D0208',
      studio: 'Satelight · Madhouse · Graphinica',
      cast: [
        { character: 'Alucard', voiceActor: 'Jouji Nakata' },
        { character: 'Integra Hellsing', voiceActor: 'Yoshiko Sakakibara' },
        { character: 'Seras Victoria', voiceActor: 'Fumiko Orikasa' },
      ],
      themes: ['supernatural', 'war', 'demons'],
      palette: ['#9D0208', '#0B0B0B', '#6C757D'],
      synopsis: t(
        'A secret order and its vampire servant battle monsters threatening London.',
        'منظمة سرية وخادمها مصاص الدماء بيحاربوا وحوش بتهدد لندن.',
      ),
    },
    {
      id: 'mob-ova',
      title: 'Mob Psycho 100: Reigen',
      kind: 'ova',
      genres: ['comedy', 'action'],
      episodes: 1,
      minutes: 60,
      rating: 4.5,
      year: 2018,
      views: 1500000,
      accent: '#2EC4B6',
      studio: 'Bones',
      cast: [
        { character: 'Arataka Reigen', voiceActor: 'Takahiro Sakurai' },
        { character: 'Shigeo Kageyama', voiceActor: 'Setsuo Itō' },
      ],
      themes: ['supernatural', 'comingOfAge'],
      palette: ['#2EC4B6', '#FF70A6', '#F8F9FA'],
      synopsis: t(
        'Reigen’s fake-psychic business goes viral, and everything goes wrong.',
        'شغل ريجن كوسيط روحاني مزيف بيضرب تريند، وكل حاجة بتبوظ.',
      ),
    },
  ];

export const animeById = (id: string) => ANIME.find((a) => a.id === id);
export const mangaById = (id: string) => MANGA.find((m) => m.id === id);
