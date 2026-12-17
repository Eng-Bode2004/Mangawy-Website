// Community chat rooms: sample conversations until the chat service exists
// (same rooms as the mobile app's Community tab).

import { ART } from './catalog';

export interface ChatMember {
  name: string;
  color: string;
  avatar?: string;
}

export interface ChatMessage {
  author: ChatMember;
  text: string;
  /** Minutes ago, for the sample data; real messages carry a timestamp. */
  at: number;
  mine?: boolean;
}

export interface ChatRoom {
  id: string;
  name: string;
  emoji: string;
  accent: string;
  members: ChatMember[];
  memberCount: number;
  messages: ChatMessage[];
}

const dante: ChatMember = { name: 'DANTE', color: '#6C757D', avatar: ART.avatarSaitama };
const sanee: ChatMember = { name: 'SANEE', color: '#495057', avatar: ART.avatarItachi };
const bddro: ChatMember = { name: 'BDDRO', color: '#D62828' };
const sam: ChatMember = { name: 'SAM', color: '#1F8A5B', avatar: ART.avatarIchigo };
const jaly: ChatMember = { name: 'JALY', color: '#7A2CF5', avatar: ART.avatarEren };
const mira: ChatMember = { name: 'MIRA', color: '#FF8FAB' };

export function sampleRooms(now = Date.now()): ChatRoom[] {
  const ago = (min: number) => now - min * 60_000;
  return [
    {
      id: 'op-fans', name: 'ONE PIECE FANS', emoji: '🏴‍☠️', accent: '#E63946', members: [dante, sanee, bddro, mira], memberCount: 1284,
      messages: [
        { author: bddro, text: 'Who else thinks Gear 5 was peak? 🥁', at: ago(42) },
        { author: dante, text: 'YO ARE YOU SERIOUS! 🔥', at: ago(9) },
        { author: sanee, text: 'YES DUDE 🔥', at: ago(8) },
        { author: bddro, text: 'What do you mean?', at: ago(6) },
      ],
    },
    {
      id: 'ds', name: 'DEMON SLAYER', emoji: '🔥', accent: '#1F8A5B', members: [sam, jaly, mira, sanee], memberCount: 932,
      messages: [
        { author: jaly, text: 'Infinity Castle arc when?? 😭', at: ago(80) },
        { author: sam, text: 'بطلوا هزار بقا', at: ago(14) },
      ],
    },
    {
      id: 'anime-talk', name: 'كلام أنمي وكدا', emoji: '⚡', accent: '#FFB703', members: [jaly, bddro, dante, sam], memberCount: 2210,
      messages: [
        { author: dante, text: 'رشحولي أنمي جديد', at: ago(55) },
        { author: jaly, text: 'يعم دا أنمي عظمة، شوف Frieren', at: ago(21) },
      ],
    },
    {
      id: 'jjk', name: 'JUJUTSU HIGH', emoji: '🟣', accent: '#7A2CF5', members: [sanee, mira, jaly, bddro], memberCount: 764,
      messages: [
        { author: mira, text: 'Domain Expansion: Infinite Void ♾️', at: ago(190) },
        { author: sanee, text: 'Gojo carried the whole arc', at: ago(150) },
      ],
    },
    {
      id: 'readers', name: 'MANGA READERS', emoji: '📚', accent: '#2F8BD6', members: [mira, sam, dante, sanee], memberCount: 1540,
      messages: [
        { author: sam, text: 'New One-Punch Man chapter is out!', at: ago(320) },
        { author: mira, text: 'Reading it right now 👀', at: ago(300) },
      ],
    },
  ];
}
