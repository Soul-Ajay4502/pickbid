'use client';

import type { ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MenuAction {
  label: string;
  /** Second line: what the action does, or why it can't run now. */
  hint?: string;
  Icon: LucideIcon;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

/** A button that opens a list of labelled actions. Groups are separated by a rule. */
export default function ActionMenu({ label, trigger, triggerClassName, groups, disabled }: {
  /** Accessible name of the trigger. */
  label: string;
  trigger: ReactNode;
  triggerClassName: string;
  groups: MenuAction[][];
  disabled?: boolean;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger className={triggerClassName} aria-label={label} title={label} disabled={disabled}>
        {trigger}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup
            className={cn(
              'min-w-56 max-w-72 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl outline-none',
              'origin-(--transform-origin) transition-[transform,opacity] duration-150',
              'data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0',
            )}
          >
            {groups.filter(group => group.length > 0).map((group, i) => (
              <div key={group[0].label} role="group" className={cn(i > 0 && 'mt-1 border-t border-border pt-1')}>
                {group.map(({ label: text, hint, Icon, onSelect, disabled: off, destructive }) => (
                  <Menu.Item key={text} onClick={onSelect} disabled={off}
                    className={cn(
                      'flex items-start gap-2.5 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer select-none outline-none',
                      'data-highlighted:bg-muted data-disabled:opacity-50 data-disabled:cursor-not-allowed',
                      destructive && 'text-destructive data-highlighted:bg-destructive/10',
                    )}>
                    <Icon className={cn('mt-0.5 size-4 shrink-0', !destructive && 'text-muted-foreground')} />
                    <span className="min-w-0">
                      {text}
                      {hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}
                    </span>
                  </Menu.Item>
                ))}
              </div>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
