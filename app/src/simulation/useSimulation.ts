import { useEffect, useReducer } from "react";

export interface StepModel<Config, State extends { step: number }> {
  initial(config: Config): State;
  advance(previous: State, config: Config): State;
  isComplete?(state: State): boolean;
}

type Frame<Config, State> = {
  config: Config;
  current: State;
  previous: State | null;
  playing: boolean;
};

type Action<Config> =
  | { type: "configure"; config: Config }
  | { type: "reset" | "toggle" | "step" | "tick" };

export function useSimulation<Config, State extends { step: number }>(
  model: StepModel<Config, State>,
  defaults: Config,
  playbackInterval = 1150,
) {
  const start = (config: Config): Frame<Config, State> => ({
    config,
    current: model.initial(config),
    previous: null,
    playing: false,
  });

  function advance(frame: Frame<Config, State>): Frame<Config, State> {
    if (model.isComplete?.(frame.current)) return frame;
    const current = model.advance(frame.current, frame.config);
    return { ...frame, previous: frame.current, current, playing: frame.playing && !model.isComplete?.(current) };
  }

  const [frame, dispatch] = useReducer(
    (frame: Frame<Config, State>, action: Action<Config>): Frame<Config, State> => {
      switch (action.type) {
        case "configure": return start(action.config);
        case "reset": return start(frame.config);
        case "toggle": return frame.playing || model.isComplete?.(frame.current)
          ? { ...frame, playing: false }
          : advance({ ...frame, playing: true });
        case "step": return frame.playing ? frame : advance(frame);
        case "tick": return frame.playing ? advance(frame) : frame;
      }
    },
    defaults,
    start,
  );

  useEffect(() => {
    if (!frame.playing) return;
    const timer = window.setInterval(() => dispatch({ type: "tick" }), playbackInterval);
    return () => window.clearInterval(timer);
  }, [frame.playing, playbackInterval]);

  return {
    ...frame,
    configure: (config: Config) => dispatch({ type: "configure", config }),
    controls: {
      step: frame.current.step,
      playing: frame.playing,
      toggle: () => dispatch({ type: "toggle" }),
      advance: () => dispatch({ type: "step" }),
      reset: () => dispatch({ type: "reset" }),
    },
  };
}
