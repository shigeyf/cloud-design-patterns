import { Component, lazy, Suspense, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { appText } from "./language";
import type { Language } from "./language";
import type { Pattern } from "./pattern";

type LoaderText = Pick<(typeof appText)[Language], "demoLoading" | "demoError" | "demoRetry">;

class DemoBoundary extends Component<{
  children: ReactNode;
  text: LoaderText;
  onRetry: () => void;
  reload: () => void;
}, { failed: boolean; failures: number }> {
  state = { failed: false, failures: 0 };

  static getDerivedStateFromError(_: unknown) {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Could not load or render a pattern demo.", error);
    this.setState(({ failures }) => ({ failures: failures + 1 }));
  }

  retry = () => {
    // Browsers can retain a failed module fetch; a reload clears that import failure.
    if (this.state.failures >= 2) this.props.reload();
    else {
      this.setState({ failed: false });
      this.props.onRetry();
    }
  };

  render() {
    if (this.state.failed) return (
      <div className="demo-load-error">
        <p role="alert">{this.props.text.demoError}</p>
        <Button type="button" variant="outline" onClick={this.retry}>{this.props.text.demoRetry}</Button>
      </div>
    );
    return this.props.children;
  }
}

export function DemoLoader({ pattern, language, reducedMotion, reload = () => window.location.reload() }: {
  pattern: Pick<Pattern, "loadDemo">;
  language: Language;
  reducedMotion: boolean;
  reload?: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const Demo = useMemo(() => lazy(() => pattern.loadDemo().then(component => ({ default: component }))), [pattern.loadDemo, attempt]);
  const text = appText[language];
  return (
    <DemoBoundary text={text} onRetry={() => setAttempt(value => value + 1)} reload={reload}>
      <Suspense fallback={<p className="muted" role="status">{text.demoLoading}</p>}>
        <Demo language={language} reducedMotion={reducedMotion} />
      </Suspense>
    </DemoBoundary>
  );
}
