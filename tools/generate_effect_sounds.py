"""Generate the Spectator timeline effect cues: sounds/kill.wav, ace.wav, block.wav, fault.wav.

Usage: python tools/generate_effect_sounds.py

Original synthetic sounds (no sample), 44.1 kHz, 16-bit, mono, with a conservative peak (about -6 dBFS) so they do not
clip over commentary or arena audio. Durations follow the effects spec: KILL 0.52 s, ACE 0.62 s, BLOCK 0.58 s,
FAULT 0.50 s. The player applies a 0.40 gain (js/spectator-effects.js). Deterministic: same files on every run.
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


CUES = {"kill": (kill, 0.52), "ace": (ace, 0.62), "block": (block, 0.58), "fault": (fault, 0.50)}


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
