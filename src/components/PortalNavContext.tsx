"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import type { MobileNavItem } from "./MobileBottomNav";

interface PortalNavState {
  items: MobileNavItem[];
  activeId: string;
  onChange?: (id: string) => void;
}

interface PortalNavContextValue extends PortalNavState {
  setNav: (state: PortalNavState) => void;
  clearNav: () => void;
}

const PortalNavContext = createContext<PortalNavContextValue>({
  items: [],
  activeId: "",
  setNav: () => {},
  clearNav: () => {},
});

export function PortalNavProvider({ children }: { children: React.ReactNode }) {
  const [nav, setNavState] = useState<PortalNavState>({ items: [], activeId: "" });

  const setNav = useCallback((state: PortalNavState) => {
    setNavState(state);
  }, []);

  const clearNav = useCallback(() => {
    setNavState({ items: [], activeId: "" });
  }, []);

  return (
    <PortalNavContext.Provider value={{ ...nav, setNav, clearNav }}>
      {children}
    </PortalNavContext.Provider>
  );
}

export function usePortalNav() {
  return useContext(PortalNavContext);
}
