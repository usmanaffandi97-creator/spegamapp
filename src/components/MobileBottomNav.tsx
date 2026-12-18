"use client";

import React, { useEffect, useRef } from "react";
import { usePortalNav } from "./PortalNavContext";

export interface MobileNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function MobileBottomNav({
  items,
  activeId,
  onChange,
}: {
  items: MobileNavItem[];
  activeId: string;
  onChange: (id: string) => void;
}) {
  const { setNav, clearNav } = usePortalNav();
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const itemsKey = items.map((i) => `${i.id}:${i.label}`).join("|");

  useEffect(() => {
    setNav({
      items: itemsRef.current,
      activeId,
      onChange: (id) => onChangeRef.current(id),
    });
  }, [itemsKey, activeId, setNav]);

  useEffect(() => {
    return () => clearNav();
  }, [clearNav]);

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 px-1.5 py-1.5 flex items-center justify-around gap-1 z-40 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] print:hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeId === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onChange(item.id);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-2xl text-[10px] font-bold transition min-w-0 ${
              isActive
                ? "text-emerald-700 bg-emerald-50"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate w-full text-center">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
