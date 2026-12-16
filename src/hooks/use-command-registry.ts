import type { Icon } from "@tabler/icons-react";
import { useEffect, useRef, type ReactNode } from "react";
import { create } from "zustand";

/** A command the current screen adds to the ⌘K palette. */
export interface PaletteCommand {
  id: string;
  label: string;
  icon?: Icon;
  /** Key hint, e.g. `<ShortcutKbd … />`. */
  shortcut?: ReactNode;
  /** Extra search terms. */
  keywords?: string[];
  disabled?: boolean;
  run: () => void;
}

export interface PaletteGroup {
  heading: string;
  commands: PaletteCommand[];
}

interface CommandRegistry {
  groups: Record<string, PaletteGroup>;
  set: (key: string, group: PaletteGroup | null) => void;
}

const useCommandRegistry = create<CommandRegistry>()((set) => ({
  groups: {},
  set: (key, group) =>
    set((registry) => {
      const { [key]: _previous, ...rest } = registry.groups;
      return { groups: group ? { ...rest, [key]: group } : rest };
    }),
}));

/** The groups screens have registered, for the command palette. */
export function usePaletteGroups() {
  return useCommandRegistry((registry) => registry.groups);
}

/**
 * Adds a group of commands to the ⌘K palette while the calling component is mounted. Commands
 * always run their latest `run`; the palette only re-renders when labels or states change.
 */
export function useRegisterCommands(key: string, group: PaletteGroup | null) {
  const latest = useRef(group);
  useEffect(() => {
    latest.current = group;
  });

  const signature = group
    ? JSON.stringify([group.heading, group.commands.map((c) => [c.id, c.label, c.disabled])])
    : "";

  useEffect(() => {
    const current = latest.current;
    if (!current) return;
    const { set } = useCommandRegistry.getState();
    set(key, {
      heading: current.heading,
      commands: current.commands.map((command) => ({
        ...command,
        run: () => latest.current?.commands.find((c) => c.id === command.id)?.run(),
      })),
    });
    return () => set(key, null);
  }, [key, signature]);
}
