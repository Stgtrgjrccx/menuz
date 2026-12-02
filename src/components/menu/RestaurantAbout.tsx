import React, { useMemo } from 'react';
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

/** The full story after the menu: the people, the history and photos. */
export const StorySection: React.FC<{ slug: string; name: string; photos: string[] }> = ({ slug, name, photos }) => {
  const s = RESTAURANT_STORIES[slug];
  const gallery = useMemo(() => [...new Set(photos)].slice(0, 7), [photos]);
  if (!s) return null;
  return (
    <section id="story-section" className="mt-10 pt-8 border-t" style={{ borderColor: 'rgba(20,20,20,0.1)', scrollMarginTop: 'calc(var(--mz-top) + 150px)' }} aria-label={`Our story: ${name}`}>
      <h2 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 34, lineHeight: 1.05, letterSpacing: 0.4 }}>THE STORY OF {name.toUpperCase()}</h2>

      {gallery.length > 0 && (
        <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-[22px] overflow-hidden" role="list" aria-label="Photos">
          {gallery.map((src, i) => (
            <div key={src} role="listitem" className={`${i === 0 ? 'col-span-2 row-span-2' : ''} bg-[#E8DCC8] aspect-square`}>
              <img src={src} alt="" loading="lazy" className="w-full h-full object-cover" />
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {s.story.map((p, i) => <p key={i} className="text-[17px] leading-relaxed text-[#2A2A2A]">{p}</p>)}
      </div>

      {s.people.length > 0 && (
        <div className="mt-7">
          <h3 className="text-[13px] font-semibold tracking-[0.14em] mb-3" style={{ color: '#F4511E' }}>THE PEOPLE</h3>
          <div className="space-y-2.5">
            {s.people.map((p) => (
              <div key={p.name} className="glass-strong rounded-[22px] p-4 flex items-center gap-3.5">
                <span className="w-12 h-12 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: '#2D4A3E', fontFamily: "'Anton', Impact, sans-serif", fontSize: 22 }} aria-hidden>{p.name.trim().charAt(0)}</span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold tracking-wide" style={{ color: '#6E6E6E' }}>{p.role.toUpperCase()}</span>
                  <span className="block text-[17px] font-semibold">{p.name}</span>
                  {p.note && <span className="block text-[14px]" style={{ color: '#6E6E6E' }}>{p.note}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <dl className="mt-7 grid grid-cols-1 gap-2.5">
        {s.facts.map((f) => (
          <div key={f.label} className="flex justify-between gap-4 py-2.5 border-b" style={{ borderColor: 'rgba(20,20,20,0.08)' }}>
            <dt className="text-[15px]" style={{ color: '#6E6E6E' }}>{f.label}</dt>
            <dd className="text-[15px] font-semibold text-right">{f.value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-[13px]" style={{ color: '#8A8578' }}>Written from public sources. {name} will add its own story, people and photos when it joins Menuz.</p>
    </section>
  );
};
