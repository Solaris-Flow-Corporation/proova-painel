'use client';

import * as React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { changeThemeWithInk } from '@/lib/theme-transition';

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={(e) => {
        const next = resolvedTheme === 'dark' ? 'light' : 'dark';
        const r = e.currentTarget.getBoundingClientRect();
        changeThemeWithInk({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, () => {
          // O DOM precisa mudar dentro da transição; o next-themes grava a escolha e confirma a mesma classe.
          const root = document.documentElement;
          root.classList.remove('light', 'dark');
          root.classList.add(next);
          root.style.colorScheme = next;
          setTheme(next);
        });
      }}
      className={cn(
        "rounded-full w-9 h-9 border border-primary/20 bg-background/50 backdrop-blur-sm transition-all duration-200 hover:bg-transparent active:bg-primary/20 active:scale-95 focus-visible:ring-0 focus-visible:ring-offset-0 focus:bg-transparent",
        className
      )}
    >
      <Moon className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0 text-primary" />
      <Sun className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100 text-primary" />
      <span className="sr-only">Alternar tema</span>
    </Button>
  );
}
