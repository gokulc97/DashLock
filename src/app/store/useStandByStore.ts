import {create} from 'zustand';

interface StandByStore {
  isActive: boolean;
  triggerReason: string | null;
  activeTab: 'dashboard' | 'music' | 'lyrics' | 'clock' | 'weather';
  activate: (reason: string) => void;
  deactivate: () => void;
  setActiveTab: (tab: StandByStore['activeTab']) => void;
}

export const useStandByStore = create<StandByStore>(set => ({
  isActive: false,
  triggerReason: null,
  activeTab: 'dashboard',
  activate: reason => set({isActive: true, triggerReason: reason}),
  deactivate: () => set({isActive: false, triggerReason: null}),
  setActiveTab: activeTab => set({activeTab}),
}));
