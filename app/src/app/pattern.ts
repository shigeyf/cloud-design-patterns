import type { ComponentType, ReactNode } from "react";
import type { Architecture } from "./architecture";
import type { Language } from "./language";

export type PatternCopy = {
  summary: string;
  objectives: readonly string[];
  architecture: Architecture;
  notes: readonly ReactNode[];
  references: readonly { label: string; url: string }[];
};

export type DemoComponent = ComponentType<{ language: Language; reducedMotion: boolean }>;

export interface Pattern extends PatternCopy {
  id: string;
  title: string;
  englishTitle: string;
  category: string;
  wave: number;
  model: "stepped" | "switchable";
  loadDemo: () => Promise<DemoComponent>;
  english?: PatternCopy;
}

export const implementedStatus = "実装済み" as const;
