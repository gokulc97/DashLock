import {create} from 'zustand';

export type StandByActivationSource = 'Automatic' | 'Manual';

interface StandByStore {
  isActive: boolean;
  triggerReason: string | null;
  activationSource: StandByActivationSource;
  activeTab: 'dashboard' | 'music' | 'lyrics' | 'clock' | 'weather';
  activate: (reason: string, source?: StandByActivationSource) => void;
  deactivate: () => void;
  setActiveTab: (tab: StandByStore['activeTab']) => void;
}

export const useStandByStore = create<StandByStore>(set => ({
  isActive: false,
  triggerReason: null,
  activationSource: 'Manual',
  activeTab: 'dashboard',
  activate: (reason, source = 'Automatic') =>
    set({isActive: true, triggerReason: reason, activationSource: source}),
  deactivate: () => set({isActive: false, triggerReason: null}),
  setActiveTab: activeTab => set({activeTab}),
}));
