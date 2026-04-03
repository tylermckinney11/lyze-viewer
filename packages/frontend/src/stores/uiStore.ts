import { create } from 'zustand';

interface UIStore {
  panelSizes: {
    left: number;
    rightTop: number;
    rightBottom: number;
  };
  activePanel: 'documents' | 'chat' | 'scratchpad';
  setPanelSize: (panel: keyof UIStore['panelSizes'], size: number) => void;
  setActivePanel: (panel: UIStore['activePanel']) => void;
}

const DEFAULT_SIZES = {
  left: 25,
  rightTop: 60,
  rightBottom: 40,
};

export const useUIStore = create<UIStore>((set) => ({
  panelSizes: DEFAULT_SIZES,
  activePanel: 'chat',
  setPanelSize: (panel, size) =>
    set((state) => ({
      panelSizes: {
        ...state.panelSizes,
        [panel]: size,
      },
    })),
  setActivePanel: (panel) => set({ activePanel: panel }),
}));
