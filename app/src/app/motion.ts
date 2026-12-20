import { useSyncExternalStore } from "react";

const storageKey = "cloud-pattern-lab-animation";
type Stored = "on" | "off" | null;

const osQuery = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const listeners = new Set<() => void>();
const notifyAll = () => listeners.forEach(notify => notify());

export function resolveAnimation(stored: Stored, osReducesMotion: boolean) {
  return stored === null ? !osReducesMotion : stored === "on";
}

function readStored(): Stored {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === "on" || saved === "off" ? saved : null;
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== "SecurityError") throw error;
    return memory;
  }
}

// ストレージが使えない環境では、このページを開いている間だけ設定を保持する。
let memory: Stored = null;

function subscribe(notify: () => void) {
  listeners.add(notify);
  const preference = osQuery();
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) notify();
  };
  preference.addEventListener("change", notify);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(notify);
    preference.removeEventListener("change", notify);
    window.removeEventListener("storage", onStorage);
  };
}

export function setAnimationEnabled(enabled: boolean) {
  memory = enabled ? "on" : "off";
  try {
    localStorage.setItem(storageKey, memory);
  } catch (error) {
    if (!(error instanceof DOMException) || !["SecurityError", "QuotaExceededError"].includes(error.name)) throw error;
    console.warn("アニメーションの設定を保存できませんでした。", error);
  }
  notifyAll();
}

export function useAnimationPreference() {
  const stored = useSyncExternalStore(subscribe, readStored);
  const osReducesMotion = useSyncExternalStore(subscribe, () => osQuery().matches);
  return {
    enabled: resolveAnimation(stored, osReducesMotion),
    // OS が「動きを減らす」でも、ユーザーがこのアプリだけアニメーションを有効にしている状態
    overridingOs: osReducesMotion && stored === "on",
    followingOs: osReducesMotion && stored === null,
  };
}
