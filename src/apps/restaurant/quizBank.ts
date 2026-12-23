export type Level = 'easy' | 'medium' | 'hard';
export interface QuizQ { q: string; options: string[]; correct: number; topic: string; image?: string; key?: string }

export const TOPICS: { id: string; label: string; emoji: string }[] = [
  { id: 'general', label: 'General knowledge', emoji: '💡' },
  { id: 'logo', label: 'Guess the logo', emoji: '🏷️' },
  { id: 'sports', label: 'Sports & Cricket', emoji: '🏏' },
  { id: 'geography', label: 'Geography & Travel', emoji: '🌍' },
  { id: 'movies', label: 'Movies & Music', emoji: '🎬' },
  { id: 'food', label: 'Food & Drink', emoji: '🍛' },
];

type B = [string, string, string, string, string, number, Level];
// [question, a, b, c, d, correctIndex, level]
const BANK: Record<string, B[]> = {
  general: [
    ['How many days are there in a week?', '5', '6', '7', '8', 2, 'easy'],
    ['Which planet do we live on?', 'Mars', 'Earth', 'Venus', 'Jupiter', 1, 'easy'],
    ['What colour do you get by mixing blue and yellow?', 'Green', 'Purple', 'Orange', 'Pink', 0, 'easy'],
    ['How many minutes are in one hour?', '30', '45', '60', '100', 2, 'easy'],
    ['Which animal is known as the King of the Jungle?', 'Tiger', 'Lion', 'Elephant', 'Bear', 1, 'easy'],
    ['Which gas do humans breathe in to live?', 'Oxygen', 'Helium', 'Carbon dioxide', 'Neon', 0, 'easy'],
    ['What is the largest ocean on Earth?', 'Atlantic', 'Indian', 'Arctic', 'Pacific', 3, 'medium'],
    ['How many continents are there?', '5', '6', '7', '8', 2, 'medium'],
    ['Which is the hardest natural substance?', 'Gold', 'Iron', 'Diamond', 'Quartz', 2, 'medium'],
    ['Who wrote the national anthem of India?', 'Tagore', 'Gandhi', 'Nehru', 'Bose', 0, 'medium'],
    ['What is the chemical symbol for gold?', 'Go', 'Gd', 'Au', 'Ag', 2, 'hard'],
    ['Which is the smallest prime number?', '0', '1', '2', '3', 2, 'hard'],
    ['In which year did India become independent?', '1945', '1947', '1950', '1952', 1, 'hard'],
  ],
  sports: [
    ['How many players are in a cricket team on the field?', '9', '10', '11', '12', 2, 'easy'],
    ['Which sport is played at Wimbledon?', 'Golf', 'Tennis', 'Cricket', 'Hockey', 1, 'easy'],
    ['How many runs is a six in cricket?', '4', '5', '6', '8', 2, 'easy'],
    ['Which country is famous for the sport of football called soccer?', 'Brazil', 'Nepal', 'Chile', 'Iran', 0, 'easy'],
    ['Who is known as the God of Cricket in India?', 'Dhoni', 'Sachin Tendulkar', 'Kohli', 'Dravid', 1, 'medium'],
    ['How many players are in a football team on the field?', '9', '10', '11', '12', 2, 'medium'],
    ['Which city hosted the 2008 Summer Olympics?', 'Tokyo', 'Beijing', 'London', 'Athens', 1, 'medium'],
    ['Which team won the first IPL in 2008?', 'Mumbai Indians', 'CSK', 'Rajasthan Royals', 'KKR', 2, 'hard'],
    ['How many Grand Slam tournaments are there each year in tennis?', '2', '3', '4', '5', 2, 'hard'],
    ['Who was the first Indian to win an individual Olympic gold medal?', 'Neeraj Chopra', 'Abhinav Bindra', 'PV Sindhu', 'Milkha Singh', 1, 'hard'],
  ],
  geography: [
    ['What is the capital of India?', 'Mumbai', 'New Delhi', 'Pune', 'Kolkata', 1, 'easy'],
    ['Which river is called the Ganga in India?', 'Yamuna', 'Ganga', 'Godavari', 'Krishna', 1, 'easy'],
    ['In which state is Pune?', 'Gujarat', 'Maharashtra', 'Goa', 'Kerala', 1, 'easy'],
    ['Which is the tallest mountain in the world?', 'K2', 'Everest', 'Kanchenjunga', 'Fuji', 1, 'easy'],
    ['Which country has the city of Paris?', 'Italy', 'Spain', 'France', 'Germany', 2, 'medium'],
    ['What is the capital of Japan?', 'Seoul', 'Tokyo', 'Beijing', 'Bangkok', 1, 'medium'],
    ['Which is the largest desert in the world?', 'Thar', 'Gobi', 'Sahara', 'Kalahari', 2, 'medium'],
    ['Which is the longest river in India?', 'Ganga', 'Godavari', 'Narmada', 'Brahmaputra', 0, 'hard'],
    ['Which country has the most people?', 'USA', 'Indonesia', 'India', 'Brazil', 2, 'hard'],
    ['What is the capital of Australia?', 'Sydney', 'Melbourne', 'Canberra', 'Perth', 2, 'hard'],
  ],
  movies: [
    ['Who is called the King of Bollywood?', 'Salman Khan', 'Shah Rukh Khan', 'Aamir Khan', 'Akshay Kumar', 1, 'easy'],
    ['Which movie has the song Chaiyya Chaiyya?', 'Dil Se', 'Lagaan', 'Dilwale', 'Don', 0, 'easy'],
    ['Which animated movie features a lion called Simba?', 'Frozen', 'The Lion King', 'Moana', 'Cars', 1, 'easy'],
    ['Who sang the song Tum Hi Ho?', 'Arijit Singh', 'Sonu Nigam', 'Atif Aslam', 'KK', 0, 'medium'],
    ['Which film won India its first Oscar for Best Original Song?', 'Lagaan', 'RRR', 'Slumdog Millionaire', 'Mother India', 1, 'medium'],
    ['Who directed the film 3 Idiots?', 'Rajkumar Hirani', 'Karan Johar', 'Rohit Shetty', 'Zoya Akhtar', 0, 'medium'],
    ['Which actor played Jack in Titanic?', 'Brad Pitt', 'Tom Cruise', 'Leonardo DiCaprio', 'Matt Damon', 2, 'hard'],
    ['In which year was the first Hindi talkie film Alam Ara released?', '1921', '1931', '1941', '1951', 1, 'hard'],
  ],
  food: [
    ['Which sweet is soaked in sugar syrup and round in shape?', 'Gulab jamun', 'Barfi', 'Peda', 'Ladoo', 0, 'easy'],
    ['Which Italian dish is a flat base with toppings and cheese?', 'Pasta', 'Pizza', 'Risotto', 'Lasagne', 1, 'easy'],
    ['Which fruit is used to make guacamole?', 'Mango', 'Avocado', 'Apple', 'Banana', 1, 'easy'],
    ['Which spice gives biryani its yellow colour?', 'Saffron', 'Cumin', 'Pepper', 'Clove', 0, 'medium'],
    ['Which city is famous for Bakarwadi?', 'Pune', 'Delhi', 'Chennai', 'Kolkata', 0, 'medium'],
    ['Which country did sushi come from?', 'China', 'Japan', 'Korea', 'Thailand', 1, 'medium'],
    ['What is tiramisu mainly flavoured with?', 'Coffee', 'Mint', 'Lemon', 'Ginger', 0, 'hard'],
    ['Which bean is used to make tofu?', 'Chickpea', 'Soybean', 'Kidney bean', 'Black bean', 1, 'hard'],
  ],
};

export const LOGOS: { name: string; file: string }[] = [
  ['Blue Tokai Coffee Roasters', 'blue-tokai-coffee-roasters-koregaon-park'], ['Cafe Paashh', 'cafe-paashh'], ['Chitale Bandhu Mithaiwale', 'chitale-bandhu-mithaiwale'],
  ['Effingut Brewerkz', 'effingut-brewerkz'], ['Le Plaisir', 'le-plaisir'], ['Malaka Spice', 'malaka-spice'], ['Paasha, JW Marriott', 'paasha-jw-marriott'], ['Toit', 'toit-pune'],
].map(([name, file]) => ({ name, file: `logos/${file}.png` }));

const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const key = (q: string) => q.trim().toLowerCase();
/** Shuffle the four options so the right answer is not always in the same place. */
function mix(q: string, opts: string[], correct: number, topic: string, image?: string, k?: string): QuizQ {
  const order = shuffle([0, 1, 2, 3]);
  return { q, options: order.map((i) => opts[i]), correct: order.indexOf(correct), topic, key: k || key(q), ...(image ? { image } : {}) };
}

const ORDER: Level[] = ['easy', 'medium', 'hard'];
/** Built-in questions: never one used recently, spread across the chosen topics, matching the level (fills from nearby levels if short). */
export function bankQuestions(topics: string[], level: Level, count: number, used: Set<string>, skip: Set<string> = new Set()): QuizQ[] {
  const pool: { q: QuizQ; rank: number }[] = [];
  const want = ORDER.indexOf(level);
  topics.forEach((t) => {
    if (t === 'logo') {
      shuffle(LOGOS).forEach((l) => {
        const wrong = shuffle(LOGOS.filter((x) => x.name !== l.name)).slice(0, 3).map((x) => x.name);
        const qq = mix('Which restaurant does this logo belong to?', [l.name, ...wrong], 0, 'logo', l.file, key(`logo:${l.name}`));
        const id = key(`logo:${l.name}`); if (!used.has(id) && !skip.has(id)) pool.push({ q: qq, rank: 1 + Math.random() });
      });
      return;
    }
    (BANK[t] || []).forEach(([q, a, b, c, d, ok, lv]) => {
      if (used.has(key(q)) || skip.has(key(q))) return;
      pool.push({ q: mix(q, [a, b, c, d], ok, t), rank: Math.abs(ORDER.indexOf(lv) - want) * 2 + Math.random() });
    });
  });
  pool.sort((x, y) => x.rank - y.rank);
  // spread: take round-robin by topic
  const byTopic = new Map<string, QuizQ[]>();
  pool.forEach(({ q }) => byTopic.set(q.topic, [...(byTopic.get(q.topic) || []), q]));
  const out: QuizQ[] = [];
  while (out.length < count && [...byTopic.values()].some((l) => l.length)) {
    for (const l of byTopic.values()) { const n = l.shift(); if (n && out.length < count) out.push(n); }
  }
  return shuffle(out);
}
export const usedKey = (q: QuizQ) => q.key || key(q.q);
