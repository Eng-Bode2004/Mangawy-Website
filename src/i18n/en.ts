import type { Genre, AnimeKind, StoryTheme } from '@/data/catalog';
import type { DiscoveryMode, MatchKind } from '@/data/discovery';
import type { ChallengeTrack, ChallengeType, EventTaskType, RankTier, Season } from '@/data/ranking';
import type { ShopCategory } from '@/api/types';

type S = string;
type F1 = (a: string) => string;
type F2 = (a: string, b: string) => string;
type F3 = (a: string, b: string, c: string) => string;

export interface Dict {
  common: { all: S; back: S; next: S; previous: S; cancel: S; save: S; remove: S; close: S; seeAll: S; noResults: S; notFound: S; error: S; egp: S; switchLanguage: S };
  nav: { classes: S; features: S; merchants: S; app: S; login: S; signup: S; continue: S };
  boot: { label: S; tagline: S; steps: S[]; loading: S; start: S; startHint: S; startHintTouch: S };
  film: {
    label: S; badge: S; line1: S; line2: S; copy: S; ctaPrimary: S; ctaSecondary: S; trust: S[]; stage: S; scrollHint: S; outro: S;
    chipLevel: S; chipRank: S; chipQuest: S; chipQuestText: S; chipDrop: S; chipDropText: S;
    chapters: { label: S; title: S; copy: S }[];
  };
  classes: {
    kicker: S; title: S; copy: S;
    otaku: { tag: S; name: S; copy: S; cta: S; stats: [S, number][] };
    merchant: { tag: S; name: S; copy: S; cta: S; stats: [S, number][] };
  };
  quests: { kicker: S; title: S; items: { title: S; copy: S; tag?: S }[] };
  merchantFlow: { kicker: S; title: S; copy: S; cta: S; note: S; steps: { title: S; copy: S }[] };
  appCta: { kicker: S; title: S; copy: S; android: S; ios: S; soon: S };
  footer: { rights: S; sell: S };
  auth: {
    loginKicker: S; loginTitle: S; loginCopy: S; loginButton: S; email: S; password: S; name: S; ownerName: S; passwordHint: S;
    showPassword: S; hidePassword: S; noAccount: S; signupLink: S; haveAccount: S; loginLink: S;
    signupKicker: S; chooseCopy: S; changeClass: S; signupUserTitle: S; signupUserCopy: S; signupMerchantTitle: S; signupMerchantCopy: S;
    signupButton: S; signupMerchantButton: S;
    errName: S; errEmail: S; errPassword: S; errTaken: S; errCredentials: S;
    demoTitle: S; demoNote: S; demo: { reader: S; shop: S; pending: S; admin: S };
    forgot: {
      link: S; kicker: S; title: S; copy: S; send: S; codeTitle: S; codeCopy: (email: string) => S; code: S; verify: S; resend: S;
      newTitle: S; newCopy: S; newPassword: S; confirm: S; save: S; mismatch: S; badCode: S; linkExpired: S; done: S; back: S; changeEmail: S;
    };
    home: S;
    google: { or: S; failed: S };
    setup: {
      kicker: S; step: (n: number, total: number) => S; next: S; back: S; finish: S; saveFailed: S;
      countryTitle: S; countryCopy: S; country: S; searchCountry: S; noResults: S; language: S;
      birthTitle: S; birthCopy: S; day: S; month: S; year: S; age: (n: number) => S; tooYoung: (n: number) => S;
      genderTitle: S; genderCopy: S; male: S; female: S; unspecified: S;
    };
  };
  app: {
    nav: { home: S; manga: S; anime: S; discover: S; community: S; shops: S; history: S; profile: S; myShop: S; admin: S; more: S };
    level: S; signOut: S; new: S; yourRating: S; episodeN: (n: number) => S; minutesLeft: F1;
  };
  ranks: Record<RankTier, S>;
  kinds: Record<AnimeKind, S>;
  genres: Record<Genre, S>;
  themes: Record<StoryTheme, S>;
  categories: Record<ShopCategory, S>;
  home: {
    kicker: S; morning: S; afternoon: S; evening: S; greet: F2; copy: S; watch: S; read: S; challenges: F2;
    resumeKicker: S; resume: S; mangaKicker: S; trendingManga: S; animeKicker: S; popularAnime: S; shopKicker: S; drops: S; allShops: S;
  };
  manga: {
    kicker: S; title: S; search: S; ongoing: S; completed: S; chapters: S; rating: S; yourProgress: S; continueCh: F1; start: S; watchAnime: S;
    chapterN: F1; page: S; nextChapter: S; chapterDone: S; panelText: S;
  };
  anime: {
    kicker: S; title: S; watchMovie: S; continueEp: F1; start: S; watchlist: S; added: S; removed: S; castStudio: S; studio: S; readManga: S;
    episodes: F1; episodeRange: S; similarKicker: S; similar: S; lookAlike: S;
    play: S; pause: S; seek: S; back10: S; fwd10: S; speed: S; nextEp: S; episodeDone: S; demoPlayer: S;
  };
  discover: {
    kicker: S; title: S; copy: S; modes: Record<DiscoveryMode, S>; placeholders: Record<'title' | 'character' | 'voiceActor' | 'studio', S>;
    reasons: Record<MatchKind, S>; genres: S; themes: S; from: S; to: S; storyPlaceholder: S; upload: S; visualHint: S;
    idleTitle: S; idleCopy: S; noneCopy: S;
  };
  history: { kicker: S; title: S; watched: S; read: S; finishedOf: F2; chaptersRead: F2; noneWatched: S; noneRead: S };
  community: { kicker: S; title: S; tabs: { arena: S; chats: S }; members: F1; placeholder: S; send: S; localNote: S };
  arena: {
    toNext: F2; maxLevel: S; xpRules: F3; weekly: S; challenges: Record<ChallengeType, F1>; tracks: Record<ChallengeTrack, S>;
    claimed: F1; done: S; event: S; seasons: Record<Season, S>; eventTasks: Record<EventTaskType, F1>; eventDone: F1; eventReward: F1;
    leaderboard: S; thisWeek: S; allTime: S; you: S;
    trivia: S; triviaCopy: F1; best: F1; play: S; again: S; questionOf: F2; finish: S; result: F3; win: S;
    q: { studio: F1; voiceActor: F2; year: F1; characterShow: F1 };
  };
  shop: {
    kicker: S; title: S; copy: S; search: S; verifiedKicker: S; shops: S; items: S; noShops: S; noItems: S; verified: S; verifiedSince: F1;
    soldOut: S; lowStock: S; inStock: F1; forThis: F1; whatsapp: S; call: S; addWishlist: S; inWishlist: S; saved: S; unsaved: S; orderNote: S;
  };
  profile: {
    changePhoto: S; removePhoto: S; photoSaved: S; photoRemoved: S; photoError: S; noStatus: S; joined: F1;
    stats: { episodes: S; chapters: S; series: S; xp: S }; edit: S; status: S; statusPlaceholder: S; saved: S;
    badge: S; badgeCopy: S; earned: F1; watchlist: S; noWatchlist: S; ratings: S;
  };
  merchant: {
    console: S; dashboard: S; settings: S; browse: S; upload: S;
    steps: S[];
    fields: { name: S; tagline: S; categories: S; logo: S; banner: S; description: S; city: S; address: S; phone: S; instagram: S; registration: S };
    hints: { tagline: S; description: S; registration: S };
    errors: { name: S; categories: S; description: S; city: S; phone: S; registration: S };
    reviewNote: S; reviewOnChange: S; agree: S; submit: S; resubmit: S; submitted: S; storageFull: S;
    openKicker: S; openTitle: F1; openCopy: S;
    pendingKicker: S; pendingTitle: F1; pendingCopy: S;
    timeline: { submitted: S; review: S; verified: S; items: S; inProgress: S };
    rejectedTitle: S; rejectedCopy: S; fix: S;
    verifiedKicker: S; viewShop: S; addItem: S; whereShown: S;
    stats: { live: S; hidden: S; low: S; value: S };
    items: S; noItems: S; noItemsCopy: S; stockN: F1; hiddenTag: S; hide: S; show: S; hidden: S; shown: S; edit: S;
    confirmDelete: F1; deleted: S; notVerified: S;
    newItem: S; editItem: S; itemAdded: S; itemSaved: S; mainPhoto: S; preview: S;
    itemFields: { images: S; name: S; description: S; price: S; stock: S; category: S; anime: S; manga: S; linkHint: S; active: S };
    itemErrors: { name: S; price: S; stock: S; category: S; images: S };
    shopSaved: S; backToReview: S;
  };
  admin: {
    console: S; title: S; copy: S; filters: { pending: S; verified: S; rejected: S; all: S }; allDone: S;
    owner: S; submitted: S; reason: S; approve: S; reject: S; revoke: S; open: S; approved: F1; rejected: S;
    reasonLabel: S; presets: S[]; sendReject: S;
  };
}

export const en: Dict = {
  common: { all: 'All', back: 'Back', next: 'Next', previous: 'Previous', cancel: 'Cancel', save: 'Save', remove: 'Remove', close: 'Close', seeAll: 'See all', noResults: 'Nothing found', notFound: 'Not found', error: 'Something went wrong. Please try again.', egp: 'EGP', switchLanguage: 'Switch language' },
  nav: { classes: 'Play as', features: 'Features', merchants: 'Sell on Mangawy', app: 'App', login: 'Log in', signup: 'Sign up', continue: 'Continue' },
  boot: {
    label: 'Mangawy is loading',
    tagline: 'Read manga. Watch anime. Level up with fans. Shop anime stores.',
    steps: ['Starting core systems', 'Syncing fonts', 'Loading the film', 'Linking your session', 'Indexing the library', 'Connecting anime shops'],
    loading: 'Loading',
    start: 'PRESS START',
    startHint: 'Click or press Enter',
    startHintTouch: 'Tap anywhere to start',
  },
  film: {
    label: 'Mangawy film',
    badge: 'Player 1 has joined',
    line1: 'Enter the',
    line2: 'Mangawy universe',
    copy: 'Read manga, stream anime, battle other fans in trivia and shop verified anime stores — one account, on the web and in the app.',
    ctaPrimary: 'Start your journey',
    ctaSecondary: 'Play the trailer',
    trust: ['Arabic & English', 'Free to join', 'Verified shops'],
    stage: 'Stage',
    scrollHint: 'Scroll to play',
    outro: 'CHOOSE YOUR CLASS',
    chipLevel: 'Level',
    chipRank: 'Challenger',
    chipQuest: 'Quest complete',
    chipQuestText: '+10 XP · Episode finished',
    chipDrop: 'New drop',
    chipDropText: 'Akatsuki cloud set',
    chapters: [
      { label: 'Read', title: 'A library of manga', copy: 'Hundreds of chapters with a clean reader that remembers where you stopped.' },
      { label: 'Watch', title: 'Stream anime', copy: 'Series, movies and OVAs. Continue watching picks up on any device.' },
      { label: 'Discover', title: 'Find it any way', copy: 'Search by character, voice actor, studio, year, story — even a picture’s colours.' },
      { label: 'Compete', title: 'Level up with fans', copy: 'Earn XP for every episode and chapter, finish weekly quests and climb the leaderboard.' },
      { label: 'Shop', title: 'Verified anime stores', copy: 'Figures, cosplay and collectibles from local shops that Mangawy has checked.' },
    ],
  },
  classes: {
    kicker: 'Character select',
    title: 'Choose your class',
    copy: 'Join as a fan to read, watch and compete — or open your own anime shop and sell to every Mangawy player.',
    otaku: { tag: 'Player', name: 'Otaku', copy: 'Read, watch, discover, compete and shop. Everything in the Mangawy app, on the web.', cta: 'Play as Otaku', stats: [['Manga', 95], ['Anime', 95], ['Rankings', 80]] },
    merchant: { tag: 'Shop owner', name: 'Merchant', copy: 'Open a shop, get verified by Mangawy, then list items fans see in the app and on the web.', cta: 'Open a shop', stats: [['Reach', 90], ['Trust', 100], ['Sales tools', 75]] },
  },
  quests: {
    kicker: 'Main quests',
    title: 'Everything in the app, now on the web',
    items: [
      { title: 'Read manga', copy: 'Browse by genre, track every chapter you finish and rate what you read.' },
      { title: 'Watch anime', copy: 'Series, movies and OVAs with continue-watching, history and a watchlist.' },
      { title: 'Advanced discovery', copy: 'Search by character, voice actor, studio, genres & themes, year, story or picture.' },
      { title: 'Rankings & trivia', copy: 'XP and eight levels, weekly challenges, seasonal events and a leaderboard.' },
      { title: 'Community', copy: 'Chat rooms for every fandom, from One Piece to Jujutsu High.' },
      { title: 'Anime shops', copy: 'Verified local stores with figures, cosplay and collectibles.' },
      { title: 'Mawy AI', copy: 'Your anime companion with spoiler shield, quizzes and picks.', tag: 'In the app' },
    ],
  },
  merchantFlow: {
    kicker: 'For shop owners',
    title: 'Sell to anime fans across Egypt',
    copy: 'Every shop is checked by Mangawy before it can sell, so fans know they can trust what they buy.',
    cta: 'Open your shop',
    note: 'Verification usually takes 1–2 business days.',
    steps: [
      { title: 'Create your shop', copy: 'Name, logo, categories, contact details and your commercial registration.' },
      { title: 'Get verified', copy: 'A Mangawy admin checks your details and approves the shop.' },
      { title: 'Upload items', copy: 'Add photos, prices and stock. Link items to the anime they belong to.' },
      { title: 'Fans find you', copy: 'Items show in Shops on the website and in the mobile app, and on each anime’s page.' },
    ],
  },
  appCta: { kicker: 'Mobile app', title: 'Take Mangawy with you', copy: 'Same account, same progress. The app adds Mawy, your AI anime companion.', android: 'Android', ios: 'iPhone', soon: 'Coming to the stores soon' },
  footer: { rights: 'All rights reserved', sell: 'Sell on Mangawy' },
  auth: {
    loginKicker: 'Continue',
    loginTitle: 'Welcome back, player',
    loginCopy: 'Log in to pick up where you left off.',
    loginButton: 'Log in',
    email: 'Email',
    password: 'Password',
    name: 'Your name',
    ownerName: 'Owner’s full name',
    passwordHint: 'At least 8 characters.',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    noAccount: 'New to Mangawy?',
    signupLink: 'Create an account',
    haveAccount: 'Already have an account?',
    loginLink: 'Log in',
    signupKicker: 'New game',
    chooseCopy: 'How do you want to play? You can’t change this later, but merchants can browse everything too.',
    changeClass: 'Choose another class',
    signupUserTitle: 'Create your player',
    signupUserCopy: 'Free forever. Your progress syncs with the app.',
    signupMerchantTitle: 'Create your merchant account',
    signupMerchantCopy: 'Next you’ll add your shop details for verification.',
    signupButton: 'Create account',
    signupMerchantButton: 'Continue to shop details',
    errName: 'Please enter your name (2 letters or more).',
    errEmail: 'That email doesn’t look right.',
    errPassword: 'Use 8 characters or more.',
    errTaken: 'This email already has an account. Log in instead.',
    errCredentials: 'Email or password is wrong.',
    forgot: {
      link: 'Forgot password?',
      kicker: 'Reset password',
      title: 'Forgot your password?',
      copy: 'Enter the email of your Mangawy account. We will send you a code to set a new password.',
      send: 'Send code',
      codeTitle: 'Check your email',
      codeCopy: (email) => `If ${email} has a Mangawy account, we sent it a code. Enter it below.`,
      code: 'Code',
      verify: 'Continue',
      resend: 'Send a new code',
      newTitle: 'Choose a new password',
      newCopy: 'You will be signed out on your other devices.',
      newPassword: 'New password',
      confirm: 'Type it again',
      save: 'Save password',
      mismatch: 'The two passwords are not the same.',
      badCode: 'That code is wrong or has expired.',
      linkExpired: 'This reset link has expired or was already used. Enter your email to get a new code.',
      done: 'Password changed. Log in with your new password.',
      back: 'Back to log in',
      changeEmail: 'Use another email',
    },
    home: 'Home',
    google: { or: 'or', failed: 'Google sign-in didn’t work. Try again, or use your email.' },
    setup: {
      kicker: 'Your profile',
      step: (n, total) => `Step ${n} of ${total}`,
      next: 'Next',
      back: 'Back',
      finish: 'Let’s start',
      saveFailed: 'We couldn’t save your answers. Try again.',
      countryTitle: 'Where are you from?',
      countryCopy: 'Pick your country and the language you love to watch and read in.',
      country: 'Country',
      searchCountry: 'Search countries',
      noResults: 'No results',
      language: 'Favorite language',
      birthTitle: 'When’s your birthday?',
      birthCopy: 'So we can recommend anime and manga that suit your age.',
      day: 'Day',
      month: 'Month',
      year: 'Year',
      age: (n) => `You are ${n}`,
      tooYoung: (n) => `You must be at least ${n} to use Mangawy.`,
      genderTitle: 'Which one are you?',
      genderCopy: 'It helps us personalize your Mangawy experience.',
      male: 'Male',
      female: 'Female',
      unspecified: 'Prefer not to say',
    },
    demoTitle: 'Test accounts',
    demoNote: 'Until the backend is ready, data lives only in this browser.',
    demo: { reader: 'Reader', shop: 'Verified shop', pending: 'Shop in review', admin: 'Admin' },
  },
  app: {
    nav: { home: 'Home', manga: 'Manga', anime: 'Anime', discover: 'Discover', community: 'Arena', shops: 'Shops', history: 'History', profile: 'Profile', myShop: 'My shop', admin: 'Admin', more: 'More' },
    level: 'Level',
    signOut: 'Sign out',
    new: 'NEW',
    yourRating: 'Your rating',
    episodeN: (n) => `Episode ${n}`,
    minutesLeft: (m) => `${m} min left`,
  },
  ranks: { rookie: 'Rookie', apprentice: 'Apprentice', adventurer: 'Adventurer', challenger: 'Challenger', hero: 'Hero', elite: 'Elite', legend: 'Legend', mythic: 'Mythic' },
  kinds: { series: 'Series', movie: 'Movie', ova: 'OVA' },
  genres: { action: 'Action', adventure: 'Adventure', drama: 'Drama', comedy: 'Comedy', fantasy: 'Fantasy', mystery: 'Mystery', romance: 'Romance' },
  themes: { friendship: 'friendship', family: 'family', revenge: 'revenge', school: 'school', survival: 'survival', supernatural: 'supernatural', demons: 'demons', curses: 'curses', pirates: 'pirates', magic: 'magic', ninja: 'ninja', spies: 'spies', journey: 'journey', comingOfAge: 'coming of age', war: 'war' },
  categories: { figures: 'Figures', manga: 'Manga & books', apparel: 'Clothes', posters: 'Posters & art', cosplay: 'Cosplay', accessories: 'Accessories', collectibles: 'Collectibles', games: 'Games' },
  home: {
    kicker: 'Player hub',
    morning: 'Good morning',
    afternoon: 'Hey',
    evening: 'Good evening',
    greet: (hello, name) => `${hello}, ${name}`,
    copy: 'Pick up your story, finish this week’s quests and see what the shops dropped.',
    watch: 'Watch anime',
    read: 'Read manga',
    challenges: (done, total) => `${done}/${total} quests`,
    resumeKicker: 'Continue',
    resume: 'Continue watching',
    mangaKicker: 'Manga',
    trendingManga: 'Trending manga',
    animeKicker: 'Anime',
    popularAnime: 'Most watched',
    shopKicker: 'Shops',
    drops: 'New in the shops',
    allShops: 'All shops',
  },
  manga: {
    kicker: 'Library',
    title: 'Manga',
    search: 'Search titles or authors',
    ongoing: 'Ongoing',
    completed: 'Completed',
    chapters: 'Chapters',
    rating: 'Rating',
    yourProgress: 'You read',
    continueCh: (n) => `Continue ch. ${n}`,
    start: 'Start reading',
    watchAnime: 'Watch the anime',
    chapterN: (n) => `Chapter ${n}`,
    page: 'Page',
    nextChapter: 'Next chapter',
    chapterDone: 'Chapter finished · +5 XP',
    panelText: 'Preview pages',
  },
  anime: {
    kicker: 'Streaming',
    title: 'Anime',
    watchMovie: 'Watch the movie',
    continueEp: (n) => `Continue ep. ${n}`,
    start: 'Start watching',
    watchlist: 'Watchlist',
    added: 'Added to your watchlist',
    removed: 'Removed from your watchlist',
    castStudio: 'Cast & studio',
    studio: 'Studio',
    readManga: 'Read the manga',
    episodes: (n) => `${n} episodes`,
    episodeRange: 'Episode range',
    similarKicker: 'More like this',
    similar: 'You might also like',
    lookAlike: 'Looks alike',
    play: 'Play',
    pause: 'Pause',
    seek: 'Position',
    back10: 'Back 10 seconds',
    fwd10: 'Forward 10 seconds',
    speed: 'Speed',
    nextEp: 'Next episode',
    episodeDone: 'Episode finished · +10 XP',
    demoPlayer: 'Preview player',
  },
  discover: {
    kicker: 'Advanced discovery',
    title: 'Find your next anime',
    copy: 'Remember a character, a voice, a studio or just the story? Search by it.',
    modes: { title: 'Title', character: 'Character', voiceActor: 'Voice actor', studio: 'Studio', genreTheme: 'Genres & themes', year: 'Year', visual: 'Picture', story: 'Story' },
    placeholders: { title: 'e.g. Frieren', character: 'e.g. Levi, Gojo, Anya', voiceActor: 'e.g. Hiroshi Kamiya', studio: 'e.g. MAPPA, ufotable' },
    reasons: { title: 'Title', character: 'Character', voiceActor: 'Voice', studio: 'Studio', genre: 'Genre', theme: 'Theme', year: 'Year', colors: 'Similar colours', story: 'Story' },
    genres: 'Genres',
    themes: 'Themes',
    from: 'From',
    to: 'To',
    storyPlaceholder: 'Describe the story… e.g. pirates looking for treasure at sea',
    upload: 'Upload a picture',
    visualHint: 'We match the picture’s colours with each anime’s key art.',
    idleTitle: 'Start searching',
    idleCopy: 'Pick a way to search above.',
    noneCopy: 'Try another spelling or another way to search.',
  },
  history: {
    kicker: 'Saved game',
    title: 'Your history',
    watched: 'Watched',
    read: 'Read',
    finishedOf: (a, b) => `${a} of ${b} finished`,
    chaptersRead: (n, last) => `${n} chapters · last ch. ${last}`,
    noneWatched: 'You haven’t watched anything yet.',
    noneRead: 'You haven’t read anything yet.',
  },
  community: {
    kicker: 'Community',
    title: 'Arena & chats',
    tabs: { arena: 'Arena', chats: 'Chats' },
    members: (n) => `${n} members`,
    placeholder: 'Write a message…',
    send: 'Send',
    localNote: 'Chats are a preview: messages stay on this page until the chat service is live.',
  },
  arena: {
    toNext: (xp, rank) => `${xp} XP to ${rank}`,
    maxLevel: 'Max level reached. Legendary!',
    xpRules: (ep, ch, q) => `Episode +${ep} XP · Chapter +${ch} XP · Correct trivia answer +${q} XP`,
    weekly: 'Weekly quests',
    challenges: {
      watchEpisodes: (n) => `Watch ${n} episodes`,
      startNewSeries: () => 'Start a new series',
      finishMovie: () => 'Finish a movie',
      readChapters: (n) => `Read ${n} chapters`,
      readDifferentManga: (n) => `Read ${n} different manga`,
      triviaWin: () => 'Win a trivia round',
    },
    tracks: { anime: 'Anime', manga: 'Manga', trivia: 'Trivia' },
    claimed: (xp) => `Quest complete · +${xp} XP`,
    done: 'Done',
    event: 'Seasonal event',
    seasons: { winter: 'Winter Festival', spring: 'Spring Bloom', summer: 'Summer Splash', autumn: 'Autumn Leaves' },
    eventTasks: {
      episodes: (n) => `Watch ${n} episodes`,
      chapters: (n) => `Read ${n} chapters`,
      challenges: (n) => `Finish ${n} weekly quests`,
      triviaWins: (n) => `Win ${n} trivia rounds`,
    },
    eventDone: (b) => `Event complete! Badge ${b} unlocked for your profile.`,
    eventReward: (b) => `Finish every task to unlock the ${b} badge.`,
    leaderboard: 'Leaderboard',
    thisWeek: 'This week',
    allTime: 'All time',
    you: 'you',
    trivia: 'Trivia',
    triviaCopy: (n) => `5 questions · ${n} right to win`,
    best: (n) => `Best: ${n}/5`,
    play: 'Play',
    again: 'Play again',
    questionOf: (a, b) => `Question ${a} of ${b}`,
    finish: 'Finish',
    result: (c, total, xp) => `You got ${c}/${total} right · +${xp} XP.`,
    win: 'You win!',
    q: {
      studio: (title) => `Which studio made ${title}?`,
      voiceActor: (character, show) => `Who voices ${character} in ${show}?`,
      year: (title) => `When did ${title} first come out?`,
      characterShow: (character) => `Which anime is ${character} from?`,
    },
  },
  shop: {
    kicker: 'Anime shops',
    title: 'Shop verified anime stores',
    copy: 'Every store here was checked by Mangawy. Order straight from the shop.',
    search: 'Search items or shops',
    verifiedKicker: 'Verified by Mangawy',
    shops: 'Shops',
    items: 'Items',
    noShops: 'No shops yet.',
    noItems: 'No items yet.',
    verified: 'Verified shop',
    verifiedSince: (d) => `Verified since ${d}`,
    soldOut: 'Sold out',
    lowStock: 'Few left',
    inStock: (n) => `${n} in stock`,
    forThis: (title) => `Shop ${title}`,
    whatsapp: 'WhatsApp',
    call: 'Call',
    addWishlist: 'Save for later',
    inWishlist: 'Saved',
    saved: 'Saved to your wishlist',
    unsaved: 'Removed from your wishlist',
    orderNote: 'To order, contact the shop directly:',
  },
  profile: {
    changePhoto: 'Change photo',
    removePhoto: 'Remove photo',
    photoSaved: 'Photo updated',
    photoRemoved: 'Photo removed',
    photoError: 'That picture couldn’t be used. Try a JPG or PNG.',
    noStatus: 'No status yet',
    joined: (d) => `Joined ${d}`,
    stats: { episodes: 'Episodes', chapters: 'Chapters', series: 'Series', xp: 'Total XP' },
    edit: 'Edit profile',
    status: 'Status',
    statusPlaceholder: 'e.g. Rewatching Frieren',
    saved: 'Profile saved',
    badge: 'Badge',
    badgeCopy: 'Shown next to your name. Seasonal events unlock more.',
    earned: (b) => `Event badges earned: ${b}`,
    watchlist: 'Watchlist',
    noWatchlist: 'Nothing saved yet.',
    ratings: 'Your ratings',
  },
  merchant: {
    console: 'Merchant console',
    dashboard: 'Dashboard',
    settings: 'Shop settings',
    browse: 'Browse Mangawy',
    upload: 'Upload',
    steps: ['Your shop', 'Contact', 'Verification'],
    fields: { name: 'Shop name', tagline: 'Short tagline', categories: 'What do you sell?', logo: 'Logo', banner: 'Cover picture', description: 'About the shop', city: 'City', address: 'Address', phone: 'Phone / WhatsApp', instagram: 'Instagram', registration: 'Commercial registration number' },
    hints: { tagline: 'Shown under your shop name.', description: 'At least 20 characters. What makes your shop special?', registration: 'Used only by Mangawy to verify the shop. Not shown to fans.' },
    errors: { name: 'Enter the shop name.', categories: 'Pick at least one category.', description: 'Describe the shop in at least 20 characters.', city: 'Enter the city.', phone: 'Enter a valid phone number.', registration: 'Enter the commercial registration number.' },
    reviewNote: 'Your shop will be reviewed by a Mangawy admin before it appears to fans. You can add items once it’s verified.',
    reviewOnChange: 'Changing the shop name or registration number sends the shop back for review, and hides it until it’s approved again.',
    agree: 'I confirm these details are correct and I agree to sell only original or clearly labelled items.',
    submit: 'Submit for verification',
    resubmit: 'Send for review again',
    submitted: 'Sent for verification',
    storageFull: 'This browser’s storage is full. Use smaller pictures.',
    openKicker: 'New shop',
    openTitle: (name) => `Let’s open your shop, ${name}`,
    openCopy: 'Fill in your shop details. A Mangawy admin will check them, then you can start uploading items.',
    pendingKicker: 'Verification',
    pendingTitle: (shop) => `${shop} is being reviewed`,
    pendingCopy: 'A Mangawy admin is checking your details. This page updates by itself when they’re done.',
    timeline: { submitted: 'Submitted', review: 'Admin review', verified: 'Verified', items: 'Upload items', inProgress: 'In progress' },
    rejectedTitle: 'Your shop needs changes',
    rejectedCopy: 'A Mangawy admin couldn’t approve the shop yet. Their note:',
    fix: 'Fix the details',
    verifiedKicker: 'Verified shop',
    viewShop: 'View shop',
    addItem: 'Add item',
    whereShown: 'Your active items appear in Shops on the website and in the Mangawy app, and on the page of the anime or manga you link.',
    stats: { live: 'Live items', hidden: 'Hidden', low: 'Low stock', value: 'Stock value' },
    items: 'Items',
    noItems: 'No items yet',
    noItemsCopy: 'Add your first item: photos, price and stock.',
    stockN: (n) => `${n} in stock`,
    hiddenTag: 'Hidden from fans',
    hide: 'Hide from fans',
    show: 'Show to fans',
    hidden: 'Item hidden',
    shown: 'Item visible again',
    edit: 'Edit',
    confirmDelete: (name) => `Delete “${name}”? This can’t be undone.`,
    deleted: 'Item deleted',
    notVerified: 'Your shop isn’t verified yet.',
    newItem: 'New item',
    editItem: 'Edit item',
    itemAdded: 'Item added to your shop',
    itemSaved: 'Item saved',
    mainPhoto: 'Main',
    preview: 'Preview',
    itemFields: { images: 'Photos (up to 4)', name: 'Item name', description: 'Description', price: 'Price (EGP)', stock: 'Stock', category: 'Category', anime: 'Anime', manga: 'Manga', linkHint: 'Shows the item on that title’s page.', active: 'Visible to fans' },
    itemErrors: { name: 'Enter the item name.', price: 'Price must be more than 0.', stock: 'Stock can’t be negative.', category: 'Pick a category.', images: 'Add at least one photo.' },
    shopSaved: 'Shop details saved',
    backToReview: 'Saved. Your shop went back for review.',
  },
  admin: {
    console: 'Admin',
    title: 'Shop verification',
    copy: 'Check each shop’s details and registration before it can sell to fans.',
    filters: { pending: 'Waiting', verified: 'Verified', rejected: 'Rejected', all: 'All' },
    allDone: 'No shops waiting. All caught up!',
    owner: 'Owner',
    submitted: 'Submitted',
    reason: 'Reason',
    approve: 'Approve',
    reject: 'Reject',
    revoke: 'Revoke',
    open: 'Open shop',
    approved: (name) => `${name} is verified`,
    rejected: 'Owner told what to fix',
    reasonLabel: 'What should the owner fix?',
    presets: ['Registration number could not be confirmed', 'Shop description is too short or unclear', 'Phone number does not work', 'Please add a clear logo'],
    sendReject: 'Send to owner',
  },
};
