import { useCallback, useMemo } from "react";

type Messages = Record<string, string>;

/**
 * Resolves the picker's strings: `labels` first, then the English `defaults`. Messages are
 * plain strings with `{name}` placeholders; numbers are formatted for `locale`.
 */
export function useMessages<T extends Messages>(
  defaults: T,
  labels: Partial<T> | undefined,
  locale: string,
) {
  // Inline `labels={{ … }}` is a new object every render; keying by content keeps `t` stable.
  const labelsKey = labels ? JSON.stringify(labels) : "";
  const stableLabels = useMemo(
    () => (labelsKey ? (JSON.parse(labelsKey) as Partial<T>) : undefined),
    [labelsKey],
  );
  return useCallback(
    (key: keyof T & string, values?: Record<string, string | number>) => {
      const template: string = stableLabels?.[key] ?? defaults[key] ?? key;
      if (!values) return template;
      return template.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = values[name];
        if (value === undefined) return match;
        return typeof value === "number" ? new Intl.NumberFormat(locale).format(value) : value;
      });
    },
    [defaults, stableLabels, locale],
  );
}
