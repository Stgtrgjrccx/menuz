import { Bell, BellRing, Receipt, Flame, Users, Armchair, ShieldQuestion, CalendarClock, Sparkles, UtensilsCrossed } from 'lucide-react';
import type { TState } from './floorLogic';

/** Every state has its own icon as well as its colour and word, so colour is never the only signal. */
export const STATE_ICON: Record<TState, React.ComponentType<{ className?: string }>> = {
  calling: Bell, pending: ShieldQuestion, ready: BellRing, bill: Receipt, cooking: Flame, served: UtensilsCrossed,
  seated: Users, reserved: CalendarClock, cleaning: Sparkles, free: Armchair,
};
