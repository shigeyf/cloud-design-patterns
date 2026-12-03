import type { ComponentType } from "react";
import type { Architecture } from "./architecture";

export interface Pattern {
  id: string;
  title: string;
  englishTitle: string;
  category: string;
  wave: number;
  summary: string;
  model: "stepped" | "switchable";
  objectives: readonly string[];
  Demo: ComponentType;
  architecture: Architecture;
  notes: readonly string[];
  references: readonly { label: string; url: string }[];
}

export const implementedStatus = "実装済み" as const;
