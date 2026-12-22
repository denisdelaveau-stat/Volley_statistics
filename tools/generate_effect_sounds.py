"""Generate the Spectator effect cues: sounds/kill.wav, ace.wav, block.wav, fault.wav (actions) and setpoint.wav,
setwon.wav, setlost.wav, matchwon.wav, matchlost.wav (results, UI-SPECTATOR-CELEBRATIONS-25).

Usage: python tools/generate_effect_sounds.py

Original synthetic sounds (no sample), 44.1 kHz, 16-bit, mono, with a conservative peak (about -6 dBFS) so they do not
clip over commentary or arena audio. Durations follow the effects spec: KILL 0.52 s, ACE 0.62 s, BLOCK 0.58 s,
FAULT 0.50 s; SET POINT 0.45 s, SET WON 0.90 s, SET LOST 0.70 s, MATCH WON 1.20 s, MATCH LOST 1.00 s. The player applies a 0.40 gain (js/spectator-effects.js). Deterministic: same files on every run.
"""
from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

RATE = 44100
PEAK = 0.5
OUT = Path(__file__).resolve().parents[1] / "sounds"


def envelope(t, attack, decay):
    """Fast linear attack, exponential decay."""
    if t < attack:
        return t / attack
    return math.exp(-(t - attack) / decay)


def kill(t, noise):
    # Offensive impact: a falling low thump, a bright noise crack and a short high ring.
    thump = math.sin(2 * math.pi * (140 - 80 * min(t / 0.18, 1)) * t) * envelope(t, 0.004, 0.09)
    crack = noise * envelope(t, 0.001, 0.025)
    ring = math.sin(2 * math.pi * 880 * t) * 0.35 * envelope(t, 0.01, 0.12)
    return 0.9 * thump + 0.55 * crack + ring


def ace(t, noise):
    # Sudden, clean: two quick rising electric chirps.
    out = 0.0
    for start in (0.0, 0.16):
        local = t - start
        if local < 0:
            continue
        freq = 1200 + 1800 * min(local / 0.09, 1)
        out += math.sin(2 * math.pi * freq * local) * envelope(local, 0.003, 0.07)
        out += 0.25 * math.sin(2 * math.pi * 2 * freq * local) * envelope(local, 0.003, 0.05)
    return 0.8 * out + 0.05 * noise * envelope(t, 0.001, 0.02)


def block(t, noise):
    # Heavy net impact: a deep thud and a smaller rebound.
    out = 0.0
    for start, level in ((0.0, 1.0), (0.2, 0.45)):
        local = t - start
        if local < 0:
            continue
        freq = 95 - 35 * min(local / 0.15, 1)
        out += level * math.sin(2 * math.pi * freq * local) * envelope(local, 0.003, 0.1)
        out += level * 0.3 * noise * envelope(local, 0.001, 0.015)
    return out


def fault(t, noise):
    # Error: a short falling two-tone buzzer (odd harmonics give it an edge).
    freq = 420 - 160 * min(t / 0.45, 1)
    tone = sum(math.sin(2 * math.pi * freq * k * t) / k for k in (1, 3, 5))
    gate = 1.0 if (t % 0.12) < 0.09 else 0.35
    return 0.7 * tone * gate * envelope(t, 0.005, 0.22)


def bell(t, freq):
    """A struck bell: the fundamental and two inharmonic partials, a fast attack and a ringing decay."""
    if t < 0:
        return 0.0
    return (
        math.sin(2 * math.pi * freq * t) * envelope(t, 0.004, 0.32)
        + 0.45 * math.sin(2 * math.pi * freq * 2.76 * t) * envelope(t, 0.002, 0.12)
        + 0.25 * math.sin(2 * math.pi * freq * 5.4 * t) * envelope(t, 0.002, 0.06)
    )


def soft(t, freq, decay):
    """A soft low tone (no attack click)."""
    if t < 0:
        return 0.0
    return math.sin(2 * math.pi * freq * t) * envelope(t, 0.03, decay) * (1 + 0.15 * math.sin(2 * math.pi * 5 * t))


def setpoint(t, noise):
    # Tension: two short referee-whistle pips with a slight warble.
    out = 0.0
    for start in (0.0, 0.2):
        local = t - start
        if 0 <= local < 0.16:
            freq = 2300 + 60 * math.sin(2 * math.pi * 28 * local)
            out += math.sin(2 * math.pi * freq * local) * envelope(local, 0.01, 0.09) + 0.08 * noise * envelope(local, 0.005, 0.05)
    return out


def setwon(t, noise):
    # A bright bell chord (C6, E6, G6).
    return bell(t, 1046.5) + 0.8 * bell(t - 0.03, 1318.5) + 0.7 * bell(t - 0.06, 1568.0)


def setlost(t, noise):
    # Two soft falling tones, never harsh.
    return soft(t, 392.0, 0.18) + 0.9 * soft(t - 0.28, 293.7, 0.22)


def matchwon(t, noise):
    # Three rising bell notes, then a held chord.
    return bell(t, 784.0) + bell(t - 0.14, 987.8) + bell(t - 0.28, 1318.5) + 0.6 * bell(t - 0.28, 1568.0)


def matchlost(t, noise):
    # Three soft falling tones.
    return soft(t, 329.6, 0.16) + 0.9 * soft(t - 0.22, 261.6, 0.16) + 0.85 * soft(t - 0.44, 196.0, 0.25)


# Order matters: the seed of each cue is its position, so the cues of the actions stay byte-identical.
CUES = {
    "kill": (kill, 0.52),
    "ace": (ace, 0.62),
    "block": (block, 0.58),
    "fault": (fault, 0.50),
    "setpoint": (setpoint, 0.45),
    "setwon": (setwon, 0.90),
    "setlost": (setlost, 0.70),
    "matchwon": (matchwon, 1.20),
    "matchlost": (matchlost, 1.00),
}


def render(shape, duration, seed):
    rng = random.Random(seed)
    count = int(RATE * duration)
    samples = [shape(i / RATE, rng.uniform(-1, 1)) for i in range(count)]
    # Short fade-out so the file never ends on a click.
    fade = int(RATE * 0.02)
    for i in range(fade):
        samples[count - 1 - i] *= i / fade
    top = max(abs(s) for s in samples) or 1.0
    return [s / top * PEAK for s in samples]


def write(path, samples):
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, s)) * 32767)) for s in samples))


def main():
    OUT.mkdir(exist_ok=True)
    for seed, (name, (shape, duration)) in enumerate(CUES.items()):
        path = OUT / f"{name}.wav"
        write(path, render(shape, duration, seed))
        print(f"{path.name}: {duration:.2f} s")


if __name__ == "__main__":
    main()
