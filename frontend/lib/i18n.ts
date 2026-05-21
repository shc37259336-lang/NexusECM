import { enUS } from "@/locales/en-US";
import { zhCN } from "@/locales/zh-CN";

export const locale = "zh-CN";

const dictionaries = {
  "zh-CN": zhCN,
  "en-US": enUS,
} as const;

export type Locale = keyof typeof dictionaries;
export type TranslationKey = keyof typeof zhCN;

export function t(key: TranslationKey): string {
  return dictionaries[locale][key];
}

export function matchStatusLabel(status: string): string {
  const labels: Record<string, TranslationKey> = {
    MATCHED: "matched",
    UNMATCHED: "unregistered",
    DUPLICATE_HASH: "duplicateHash",
    AMBIGUOUS: "ambiguous",
    MISSING: "missing",
    IGNORED: "none",
  };
  return t(labels[status] ?? "noData");
}
