import React from 'react';
import { RESTAURANT_STORIES } from '../../data/restaurantStories';

/** Two-to-three lines about the restaurant, at the top of the menu, with a link that jumps to the full story at the bottom. */
export const AboutBlurb: React.FC<{ slug: string }> = ({ slug }) => {
  const s = RESTAURANT_STORIES[slug];
  if (!s) return null;
  return (
    <section className="mt-4 mb-1" aria-label="About the restaurant">
      <p className="text-[16px] leading-relaxed text-[#2A2A2A]">{s.about}</p>
      <button
        type="button"
        onClick={() => document.getElementById('story-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        className="mt-1.5 py-1.5 text-[15px] font-semibold cursor-pointer"
        style={{ color: '#F4511E' }}
      >
        Read more
      </button>
    </section>
  );
};

const SKIN = ['#E8B796', '#D49A74', '#B97A55', '#8E5A3C'];
const HAIR = ['#1F1A17', '#3A2A20', '#5A3B28', '#7A7A7A'];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** An illustrated stand-in portrait (not a real person) until the restaurant adds its own photo. */
const Portrait: React.FC<{ seed: string; chef?: boolean }> = ({ seed, chef }) => {
  const h = hash(seed);
  const skin = SKIN[h % SKIN.length]; const hair = HAIR[(h >> 3) % HAIR.length];
  const coat = chef ? '#FFFFFF' : '#2D4A3E';
  return (
    <svg viewBox="0 0 120 150" className="w-full h-full" role="img" aria-label={chef ? 'Illustrated head chef' : 'Illustrated owner'}>
      <rect width="120" height="150" fill={chef ? '#F5E3D6' : '#E3EBE6'} />
      <path d="M10 150c0-34 22-52 50-52s50 18 50 52z" fill={coat} />
      {chef ? <path d="M46 100l14 16 14-16" fill="none" stroke="#D9D3C6" strokeWidth="3" strokeLinejoin="round" /> : <path d="M48 100l12 22 12-22" fill="#F5F1E8" />}
      <rect x="52" y="82" width="16" height="22" rx="7" fill={skin} />
      <ellipse cx="60" cy="64" rx="24" ry="28" fill={skin} />
      {chef ? (
        <>
          <path d="M36 52c-8-4-8-22 6-22 2-10 14-14 22-8 8-6 20 0 22 8 14 0 14 18 6 22z" fill="#fff" stroke="#E4DED2" strokeWidth="1.5" />
          <rect x="37" y="48" width="46" height="10" rx="3" fill="#fff" stroke="#E4DED2" strokeWidth="1.5" />
        </>
      ) : (
        <path d="M36 62c-2-22 12-34 26-34 16 0 26 12 22 34-4-10-10-16-24-16s-20 6-24 16z" fill={hair} />
      )}
      <circle cx="51" cy="66" r="2.3" fill="#2A1F1A" /><circle cx="69" cy="66" r="2.3" fill="#2A1F1A" />
      <path d="M52 77c5 5 11 5 16 0" fill="none" stroke="#7A3F2A" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
};

const isChef = (r: string) => /chef|culinary|baker|brewer/i.test(r);
const isOwner = (r: string) => /owner|founder|family/i.test(r);

/** The full story after the menu: the people, the history and facts. */
export const StorySection: React.FC<{ slug: string; name: string; photos?: string[] }> = ({ slug, name }) => {
  const s = RESTAURANT_STORIES[slug];
  if (!s) return null;
  const tiles: Array<{ role: string; name?: string; note?: string; photo?: string; chef: boolean }> = s.people.map((p) => ({ role: p.role, name: p.name, note: p.note, photo: p.photo, chef: isChef(p.role) && !isOwner(p.role) }));
  if (!s.people.some((p) => isOwner(p.role))) tiles.unshift({ role: 'Owner', chef: false });
  if (!s.people.some((p) => isChef(p.role))) tiles.push({ role: 'Head chef', chef: true });
  return (
    <section id="story-section" className="mt-10 pt-8 border-t" style={{ borderColor: 'rgba(20,20,20,0.1)', scrollMarginTop: 'calc(var(--mz-top) + 150px)' }} aria-label={`Our story: ${name}`}>
      <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 34, lineHeight: 1.05, letterSpacing: 0.4 }}>THE STORY OF {name.toUpperCase()}</h2>

      <div className="mt-5 grid grid-cols-2 gap-3" role="list" aria-label="The people">
        {tiles.slice(0, 4).map((t) => (
          <figure key={t.role + (t.name || '')} role="listitem" className={`rounded-[24px] overflow-hidden glass-strong ${tiles.length === 1 ? 'col-span-2 max-w-[260px] mx-auto w-full' : ''}`}>
            <div className="aspect-[4/5] bg-[#E8DCC8]">
              {t.photo ? <img src={t.photo} alt={t.name || t.role} className="w-full h-full object-cover" loading="lazy" /> : <Portrait seed={slug + t.role} chef={t.chef} />}
            </div>
            <figcaption className="p-3.5">
              <span className="block text-[11px] font-semibold tracking-[0.14em]" style={{ color: '#F4511E' }}>{t.role.toUpperCase()}</span>
              <span className="block text-[16px] font-semibold leading-snug mt-0.5">{t.name || 'Meet the team'}</span>
              {t.note ? <span className="block text-[13px] mt-0.5" style={{ color: '#6E6E6E' }}>{t.note}</span> : !t.name && <span className="block text-[13px] mt-0.5" style={{ color: '#6E6E6E' }}>Photo and name coming from {name}</span>}
            </figcaption>
          </figure>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {s.story.map((p, i) => <p key={i} className="text-[17px] leading-relaxed text-[#2A2A2A]">{p}</p>)}
      </div>

      <dl className="mt-7 grid grid-cols-1 gap-2.5">
        {s.facts.map((f) => (
          <div key={f.label} className="flex justify-between gap-4 py-2.5 border-b" style={{ borderColor: 'rgba(20,20,20,0.08)' }}>
            <dt className="text-[15px]" style={{ color: '#6E6E6E' }}>{f.label}</dt>
            <dd className="text-[15px] font-semibold text-right">{f.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-[13px]" style={{ color: '#8A8578' }}>Written from public sources. Portraits are illustrations until {name} adds its own photos, names and story when it joins Menuz.</p>
    </section>
  );
};
