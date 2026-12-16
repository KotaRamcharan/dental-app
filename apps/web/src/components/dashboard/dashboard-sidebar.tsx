'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties, ReactNode } from 'react';

import { CalendarIcon, ToothIcon, UsersIcon } from '@/components/icons';

const ITEMS: { href: string; label: string; icon: ReactNode }[] = [
  { href: '/dashboard', label: 'Today', icon: <CalendarIcon /> },
  { href: '/dashboard/patients', label: 'Patients', icon: <UsersIcon /> },
  { href: '/dashboard/dentists', label: 'Dentists', icon: <ToothIcon /> },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="mt-3 flex flex-col gap-1">
      {ITEMS.map((item, i) => {
        // /dashboard must not light up for every child route.
        const active =
          item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            style={{ '--i': i } as CSSProperties}
            className={`anim-rise relative flex items-center gap-3 rounded-[12px] px-3 py-2 text-[14px] transition-all duration-200 ${
              active
                ? 'bg-powder font-semibold text-aqua-ink before:absolute before:top-2 before:bottom-2 before:-left-4 before:w-1 before:rounded-r-full before:bg-aqua'
                : 'text-muted hover:translate-x-0.5 hover:bg-powder/60 hover:text-navy'
            }`}
          >
            {item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
