import { useEffect, useRef, useState } from "react";
import type { World } from "../lib/world";

type Cue =
  | "hover"
  | "choose"
  | "flash"
  | "gain"
  | "loss"
  | "advance"
  | "ending"
  | "error";
const notes: Record<Cue, number[]> = {
  hover: [659],
  choose: [330, 494],
  flash: [554, 415],
  gain: [392, 494, 659],
  loss: [330, 294, 247],
  advance: [294, 440, 587],
  ending: [220, 330, 440, 494, 659],
  error: [247, 233],
};

// Older Web Audio implementations lack cancelAndHoldAtTime.
function hold(param: AudioParam, now: number) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
  else {
    const value = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(value, now);
  }
}

function createSound() {
  const ctx = new AudioContext();
  const master = ctx.createGain(),
    ambience = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  ambience.connect(master);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  let bed: ReturnType<typeof landscape> | undefined;
  let lastHover = -1;
  function tone(
    bus: GainNode,
    hz: number,
    time: number,
    length: number,
    volume: number,
    slide = 1,
    attack = 0.018,
  ) {
    const wave = ctx.createOscillator(),
      amp = ctx.createGain();
    wave.frequency.setValueAtTime(hz, time);
    wave.frequency.exponentialRampToValueAtTime(hz * slide, time + length);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(volume, time + attack);
    amp.gain.exponentialRampToValueAtTime(0.00001, time + length);
    wave.connect(amp).connect(bus);
    wave.start(time);
    wave.stop(time + length);
  }
  function landscape(
    biome: World["biome"],
    time: World["time"],
    weather: World["weather"],
    venue: boolean,
  ) {
    const bus = ctx.createGain(),
      sources: AudioScheduledSourceNode[] = [];
    bus.connect(ambience);
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.6);
    function layer(hz: number, level: number, rate: number, pitched = false) {
      const amp = ctx.createGain(),
        swell = ctx.createOscillator(),
        depth = ctx.createGain();
      amp.gain.value = level;
      swell.frequency.value = rate;
      depth.gain.value = level * 0.48;
      swell.connect(depth).connect(amp.gain);
      swell.start();
      sources.push(swell);
      if (pitched) {
        const wave = ctx.createOscillator();
        wave.frequency.value = hz;
        wave.connect(amp);
        wave.start();
        sources.push(wave);
      } else {
        const wind = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter();
        wind.buffer = noise;
        wind.loop = true;
        filter.type = "bandpass";
        filter.frequency.value = hz;
        filter.Q.value = 0.85;
        wind.connect(filter).connect(amp);
        wind.start(0, Math.random() * 3);
        sources.push(wind);
      }
      amp.connect(bus);
    }
    const night = time === "night" || time === "dusk";
    const indoors = biome === "interior",
      offshore = biome === "space" || biome === "underwater";
    const rain = weather === "rain" || weather === "storm";
    const urban = biome === "city" || biome === "suburb";
    const rural = ["village", "forest", "jungle", "suburb"].includes(biome);
    if (offshore) {
      layer(biome === "space" ? 110 : 82, 0.022, 0.08, true);
      layer(biome === "space" ? 164.8 : 123, 0.013, 0.11, true);
      layer(170, 0.19, 0.2);
    } else {
      layer(
        indoors ? 125 : urban ? 190 : 350,
        indoors ? 0.09 : night ? 0.13 : 0.19,
        0.08,
      );
      if (urban) layer(88, night ? 0.19 : 0.32, 0.13);
      if (indoors) layer(venue ? 410 : 60, venue ? 0.11 : 0.012, 0.22, !venue);
      if (biome === "coast") {
        layer(770, 0.23, 0.105);
        layer(2300, 0.055, 0.11);
      }
      if (rain) layer(indoors ? 990 : 3200, indoors ? 0.055 : 0.095, 0.17);
      if (
        ["storm", "dust", "snow", "fog"].includes(weather) ||
        ["mountain", "arctic", "desert"].includes(biome)
      )
        layer(510, weather === "storm" ? 0.23 : 0.12, 0.19);
    }
    function texture() {
      if (ctx.state !== "running" || document.hidden) return;
      const now = ctx.currentTime;
      if (rural && !rain) {
        const pitch = (night ? 3400 : 1600) + Math.random() * 400;
        for (let i = 0; i < (night ? 4 : 2); i++)
          tone(
            bus,
            pitch,
            now + i * (night ? 0.095 : 0.18),
            night ? 0.085 : 0.24,
            night ? 0.004 : 0.009,
            night ? 1.02 : 1.32,
          );
      } else if (venue && indoors) {
        tone(bus, 990 + Math.random() * 300, now, 0.33, 0.009);
        tone(bus, 1980, now + 0.04, 0.23, 0.004);
      } else if (urban) tone(bus, 112, now, 3, 0.016, 0.7, 0.9);
    }
    const timer = window.setInterval(
      texture,
      (night ? 5200 : 3400) + Math.random() * 2300,
    );
    return () => {
      clearInterval(timer);
      const end = ctx.currentTime + 1.6;
      hold(bus.gain, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(0, end);
      sources.forEach((source) => source.stop(end));
    };
  }
  let sleep: number;
  return {
    scene(key: string) {
      bed?.();
      bed = key
        ? landscape(...(JSON.parse(key) as Parameters<typeof landscape>))
        : undefined;
    },
    play(cue: Cue) {
      const now = ctx.currentTime,
        calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (
        ctx.state !== "running" ||
        (calm && (cue === "hover" || cue === "flash"))
      )
        return;
      if (cue === "hover") {
        if (now - lastHover < 0.18) return;
        lastHover = now;
        tone(master, notes.hover[0], now, 0.15, 0.014);
        return;
      }
      hold(ambience.gain, now);
      ambience.gain.linearRampToValueAtTime(0.42, now + 0.06);
      ambience.gain.setTargetAtTime(1, now + 0.48, 0.38);
      const ghost = cue === "flash";
      notes[cue].slice(0, calm ? 1 : undefined).forEach((hz, i) => {
        const at = now + i * (ghost ? 0.23 : 0.125);
        tone(
          master,
          hz,
          at,
          ghost ? 1.8 : 1.15,
          ghost ? 0.038 : 0.061,
          ghost ? 0.965 : 1,
          ghost ? 0.26 : 0.017,
        );
        tone(master, hz * 2.003, at, 0.52, 0.011);
      });
    },
    changes(deltas: number[]) {
      if (
        ctx.state !== "running" ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      deltas.forEach((delta, i) => {
        if (delta)
          tone(
            master,
            [440, 494, 587, 659][i],
            ctx.currentTime + 0.42 + i * 0.08,
            0.28,
            0.012,
            delta > 0 ? 1.12 : 0.89,
          );
      });
    },
    volume(value: number) {
      clearTimeout(sleep);
      if (value && ctx.state === "suspended") void ctx.resume().catch(() => {});
      master.gain.setTargetAtTime(value, ctx.currentTime, 0.04);
      if (!value)
        sleep = window.setTimeout(
          () => void ctx.suspend().catch(() => {}),
          240,
        );
    },
    close() {
      clearTimeout(sleep);
      bed?.();
      void ctx.close().catch(() => {});
    },
  };
}

export function useSound(world: World | null, active: boolean) {
  const engine = useRef<ReturnType<typeof createSound> | null>(null);
  const [volume, setVolume] = useState(55);
  const previous = useRef(55);
  const key =
    world && active
      ? JSON.stringify([
          world.biome,
          world.time,
          world.weather,
          /bar\b|pub|kitchen|izakaya|restaurant|café|cafe|diner|club|market/i.test(
            world.setting,
          ),
        ])
      : "";
  useEffect(() => {
    try {
      const stored = localStorage.getItem("branch.volume");
      if (stored !== null && +stored >= 0 && +stored <= 100) setVolume(+stored);
    } catch {}
    return () => {
      engine.current?.close();
      engine.current = null;
    };
  }, []);
  useEffect(() => {
    engine.current?.scene(key);
  }, [key]);
  useEffect(() => {
    if (volume) previous.current = volume;
    function adjust() {
      engine.current?.volume(document.hidden || !active ? 0 : volume / 100);
    }
    adjust();
    function unlock() {
      if (engine.current || !active || !volume) return;
      try {
        engine.current = createSound();
        engine.current.scene(key);
        adjust();
      } catch {
        /* Audio is optional. */
      }
    }
    document.addEventListener("visibilitychange", adjust);
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      document.removeEventListener("visibilitychange", adjust);
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [volume, active, key]);
  function change(value: number) {
    setVolume(value);
    try {
      localStorage.setItem("branch.volume", String(value));
    } catch {}
    if (value && !engine.current) {
      try {
        engine.current = createSound();
        engine.current.scene(key);
      } catch {}
    }
  }
  return {
    volume,
    change,
    start: () => {
      if (volume) {
        change(volume);
        engine.current?.volume(volume / 100);
        engine.current?.play("advance");
      }
    },
    toggle: () => change(volume ? 0 : previous.current),
    changes: (deltas: number[]) => engine.current?.changes(deltas),
    play: (cue: Cue) => engine.current?.play(cue),
  };
}
