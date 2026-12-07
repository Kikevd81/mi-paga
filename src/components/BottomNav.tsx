import { ReactNode } from 'react';

export interface NavTab<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
}

interface BottomNavProps<T extends string> {
  tabs: NavTab<T>[];
  active: T;
  onChange: (id: T) => void;
}

export function BottomNav<T extends string>({ tabs, active, onChange }: BottomNavProps<T>) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 mx-auto flex max-w-md border-t border-[#E5E7EB] bg-white px-2 py-2">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-xs font-medium transition ${
              isActive ? 'text-[#5B21B6]' : 'text-[#6B7280] hover:text-[#111827]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
