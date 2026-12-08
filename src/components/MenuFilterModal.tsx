import React from 'react';
import { createPortal } from 'react-dom';
import { X, Check } from 'lucide-react';

export type DietaryOption = 'all' | 'veg' | 'non_veg' | 'vegan' | 'jain' | 'gluten_free' | 'halal' | 'nut_free' | 'dairy_free' | 'keto';
export type SpiceOption = 'all' | 'mild' | 'medium' | 'hot' | 'fiery';
export type SortOption = 'default' | 'price_asc' | 'price_desc' | 'spice_asc' | 'spice_desc';
export type HighlightOption = 'all' | 'chef_pick' | 'bestseller' | 'has_pairing' | 'has_story';

export interface MenuFilterState {
  dietary: DietaryOption;
  spice: SpiceOption;
  sort: SortOption;
  highlight: HighlightOption;
}

interface MenuFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  filters: MenuFilterState;
  onFiltersChange: (filters: MenuFilterState) => void;
  totalFilteredCount: number;
}

export const MenuFilterModal: React.FC<MenuFilterModalProps> = ({
  isOpen,
  onClose,
  filters,
  onFiltersChange,
  totalFilteredCount
}) => {
  if (!isOpen) return null;

  const handleReset = () => {
    onFiltersChange({
      dietary: 'all',
      spice: 'all',
      sort: 'default',
      highlight: 'all'
    });
  };

  const isFiltered =
    filters.dietary !== 'all' ||
    filters.spice !== 'all' ||
    filters.sort !== 'default' ||
    filters.highlight !== 'all';

  const dietaryItems: { id: DietaryOption; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'veg', label: 'Vegetarian' },
    { id: 'non_veg', label: 'Non-veg' },
    { id: 'vegan', label: 'Vegan' },
    { id: 'jain', label: 'Jain' },
    { id: 'gluten_free', label: 'Gluten-free' },
    { id: 'halal', label: 'Halal' },
    { id: 'nut_free', label: 'Nut-free' },
    { id: 'dairy_free', label: 'Dairy-free' },
    { id: 'keto', label: 'Keto' }
  ];

  const spiceItems: { id: SpiceOption; label: string }[] = [
    { id: 'all', label: 'Any' },
    { id: 'mild', label: 'Mild' },
    { id: 'medium', label: 'Medium' },
    { id: 'hot', label: 'Spicy' },
    { id: 'fiery', label: 'Fiery' }
  ];

  const sortItems: { id: SortOption; label: string }[] = [
    { id: 'default', label: "Chef's order" },
    { id: 'price_asc', label: 'Price: low to high' },
    { id: 'price_desc', label: 'Price: high to low' },
    { id: 'spice_asc', label: 'Mildest first' },
    { id: 'spice_desc', label: 'Spiciest first' }
  ];

  const highlightItems: { id: HighlightOption; label: string }[] = [
    { id: 'all', label: 'Everything' },
    { id: 'chef_pick', label: "Chef's picks" },
    { id: 'bestseller', label: 'Bestsellers' },
    { id: 'has_pairing', label: 'With a drink pairing' },
    { id: 'has_story', label: 'With a story' }
  ];

  const Chip: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`${on ? 'glass-dark' : 'glass'} h-11 px-4 rounded-full text-[15px] font-semibold flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95`}
      style={on ? undefined : { color: '#2A2A2A' }}
    >
      {on && <Check className="w-4 h-4" strokeWidth={3} />}
      {children}
    </button>
  );

  const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <section className="px-5 pt-5">
      <h4 className="text-[17px] font-semibold mb-3">{title}</h4>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );

  return createPortal(
    <div data-mz-overlay className="fixed inset-0 z-50 glass-scrim flex items-end sm:items-center justify-center" onClick={onClose}>
      <div
        className="glass-sheet text-[#141414] w-full max-w-lg rounded-t-[30px] sm:rounded-[30px] max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Filter and sort"
      >
        <div className="px-5 pt-5 pb-1 flex items-start justify-between gap-3">
          <h3 style={{ fontFamily: "'Anton', Impact, sans-serif", fontSize: 32, lineHeight: 1, letterSpacing: 0.4 }}>FILTER &amp; SORT</h3>
          <div className="flex items-center gap-2 shrink-0">
            {isFiltered && (
              <button type="button" onClick={handleReset} className="h-11 px-4 rounded-full text-[15px] font-semibold cursor-pointer" style={{ color: '#F4511E' }}>
                Reset
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close" className="glass w-11 h-11 rounded-full flex items-center justify-center cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pb-4">
          <Section title="Sort by">
            {sortItems.map((i) => <Chip key={i.id} on={filters.sort === i.id} onClick={() => onFiltersChange({ ...filters, sort: filters.sort === i.id ? 'default' : i.id })}>{i.label}</Chip>)}
          </Section>
          <Section title="Diet">
            {dietaryItems.map((i) => <Chip key={i.id} on={filters.dietary === i.id} onClick={() => onFiltersChange({ ...filters, dietary: filters.dietary === i.id ? 'all' : i.id })}>{i.label}</Chip>)}
          </Section>
          <Section title="Spice level">
            {spiceItems.map((i) => <Chip key={i.id} on={filters.spice === i.id} onClick={() => onFiltersChange({ ...filters, spice: filters.spice === i.id ? 'all' : i.id })}>{i.label}</Chip>)}
          </Section>
          <Section title="Show me">
            {highlightItems.map((i) => <Chip key={i.id} on={filters.highlight === i.id} onClick={() => onFiltersChange({ ...filters, highlight: filters.highlight === i.id ? 'all' : i.id })}>{i.label}</Chip>)}
          </Section>
        </div>

        <div className="px-5 pt-3 border-t" style={{ borderColor: 'rgba(20,20,20,0.08)', paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}>
          <button type="button" onClick={onClose} className="w-full h-14 rounded-2xl text-white text-[17px] font-semibold cursor-pointer" style={{ background: '#F4511E' }}>
            Show {totalFilteredCount} dish{totalFilteredCount === 1 ? '' : 'es'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
