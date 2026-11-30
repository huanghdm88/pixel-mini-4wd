#!/usr/bin/env python3
"""Render the original PIXEL MINI 4WD soundtrack from oscillator scores.

Run with Python 3 and an FFmpeg executable built with libmp3lame:
    python3 build_soundtrack.py ./race/assets/bgm
Use --ffmpeg to supply a non-default executable. No sample library is used.
"""

import argparse
from array import array
from dataclasses import dataclass
from math import exp, pi, sin, tanh
from pathlib import Path
from random import Random
import subprocess
from tempfile import TemporaryDirectory
import wave


SAMPLE_RATE = 44100
TAU = 2 * pi


@dataclass(frozen=True)
class Score:
    filename: str
    bpm: int
    bars: int
    chords: tuple
    riffs: tuple
    bass_pattern: tuple
    style: str


SCORES = (
    Score(
        "grid-garage.mp3", 112, 12,
        ((42, 57, 61, 64, 68), (38, 57, 60, 64, 66), (45, 57, 61, 64, 71), (40, 56, 59, 66, 68)),
        (
            ((0.5, 73, .22), (1.25, 69, .43), (2, 68, .22), (2.75, 64, .64), (3.75, 71, .18)),
            ((.25, 69, .25), (1, 72, .44), (1.75, 69, .38), (3, 66, .53)),
            ((.5, 76, .23), (1.25, 71, .49), (2.25, 73, .22), (2.75, 69, .62)),
            ((0, 68, .24), (.75, 71, .45), (2, 66, .24), (2.5, 68, .23), (3.25, 64, .50)),
        ),
        ((0, 0, .55), (.75, 12, .20), (1.5, 0, .36), (2.25, 7, .35), (3, 0, .32), (3.5, 12, .18)),
        "garage",
    ),
    Score(
        "apex-current.mp3", 156, 16,
        ((43, 58, 62, 65, 69), (39, 55, 58, 62, 65), (48, 55, 60, 63, 67), (41, 57, 60, 65, 67)),
        (
            ((0, 74, .20), (.25, 79, .23), (.75, 77, .21), (1.25, 74, .42), (2, 81, .21), (2.75, 77, .44), (3.5, 70, .24)),
            ((.25, 77, .23), (.75, 79, .24), (1.5, 74, .22), (2, 75, .42), (3.25, 70, .43)),
            ((0, 79, .20), (.5, 84, .22), (1, 82, .18), (1.5, 75, .43), (2.5, 79, .24), (3.25, 72, .52)),
            ((.5, 77, .32), (1.25, 72, .32), (2, 81, .22), (2.5, 79, .23), (3, 77, .43), (3.75, 72, .18)),
        ),
        ((.25, 0, .24), (.5, 0, .18), (1.25, 12, .19), (1.75, 0, .17), (2.25, 0, .22), (2.75, 7, .20), (3.25, 0, .23), (3.75, 12, .17)),
        "current",
    ),
    Score(
        "redline-drive.mp3", 148, 16,
        ((40, 55, 59, 64, 66), (36, 55, 59, 62, 66), (35, 54, 59, 62, 64), (38, 57, 61, 64, 66)),
        (
            ((.25, 76, .24), (.75, 71, .18), (1, 78, .49), (1.75, 76, .21), (2.5, 79, .22), (3, 74, .50)),
            ((0, 74, .21), (.5, 79, .41), (1.5, 83, .24), (2.25, 78, .20), (2.75, 74, .39), (3.75, 71, .20)),
            ((.25, 78, .24), (.75, 71, .20), (1.25, 74, .25), (1.75, 76, .20), (2.25, 71, .47), (3.25, 69, .39)),
            ((0, 76, .32), (.75, 78, .35), (1.5, 73, .20), (2, 81, .32), (2.75, 76, .23), (3.25, 73, .45)),
        ),
        ((0, 0, .39), (.5, 0, .20), (1.25, 12, .23), (1.75, 7, .19), (2.5, 0, .42), (3.25, 0, .30), (3.75, 7, .18)),
        "drive",
    ),
    Score(
        "podium-signal.mp3", 128, 4,
        ((43, 55, 59, 62, 64), (45, 57, 60, 64, 67), (38, 54, 57, 60, 64), (43, 55, 59, 62, 69)),
        (
            ((0, 74, .33), (.5, 76, .37), (1.25, 83, .35), (2, 81, 1.23), (3.5, 79, .30)),
            ((0, 76, .34), (.75, 84, .46), (1.5, 83, .37), (2.25, 79, .61), (3.25, 72, .34)),
            ((0, 74, .33), (.75, 78, .37), (1.5, 76, .36), (2.25, 81, .60), (3.25, 84, .36)),
            ((0, 83, .48), (.75, 81, .47), (1.5, 79, 1.62)),
        ),
        ((0, 0, .68), (1, 12, .37), (2, 7, .68), (3, 0, .50)),
        "podium",
    ),
)


def frequency(note):
    return 440 * 2 ** ((note - 69) / 12)


def envelope(t, length, attack, release):
    return min(t / attack, 1.0, (length - t) / release)


class Synth:
    def __init__(self, score, seed):
        self.beat = 60 / score.bpm
        self.loop = score.style != "podium"
        self.frames = round(self.beat * score.bars * 4 * SAMPLE_RATE)
        self.left = array("f", [0.0]) * self.frames
        self.right = array("f", [0.0]) * self.frames
        self.noise = Random(seed)

    def add(self, at, seconds, gain, pan, sample):
        first = round(at * self.beat * SAMPLE_RATE)
        left_gain = gain * (1 - pan) ** .5
        right_gain = gain * (1 + pan) ** .5
        for local in range(round(seconds * SAMPLE_RATE)):
            position = first + local
            if position >= self.frames:
                if not self.loop:
                    break
                position %= self.frames
            value = sample(local / SAMPLE_RATE)
            self.left[position] += value * left_gain
            self.right[position] += value * right_gain

    def note(self, at, beats, pitch, gain, instrument, pan=0):
        body = beats * self.beat
        attack = .025 if instrument == "pad" else .008
        release = .11 if instrument == "pad" else .060
        length = body + release
        omega = TAU * frequency(pitch)

        def sound(t):
            phase = omega * t
            if instrument == "bass":
                voice = .78 * sin(phase) + .17 * sin(2 * phase)
                voice += .18 * sin(3 * phase) * exp(-10 * t)
                decay = .57 + .43 * exp(-7 * t)
            elif instrument == "pad":
                voice = .55 * sin(phase) + .28 * sin(phase * 1.003) + .15 * sin(2 * phase)
                pulse = ((at + t / self.beat) % 1) * self.beat
                decay = .34 + .66 * min(1, pulse / .15)
            elif instrument == "pluck":
                voice = .65 * sin(phase) + .28 * sin(2 * phase) + .12 * sin(4 * phase)
                decay = .17 + .83 * exp(-6 * t)
            else:
                voice = .73 * sin(phase) + .22 * sin(3 * phase) + .11 * sin(5 * phase)
                voice += .14 * sin(phase * 1.006)
                decay = .57 + .43 * exp(-5 * t)
            return voice * decay * envelope(t, length, attack, release)

        self.add(at, length, gain, pan, sound)

    def drum(self, instrument, at, gain, pan=0):
        noise = self.noise
        if instrument == "kick":
            length = .25

            def sound(t):
                phase = TAU * (48 * t + 95 * .022 * (1 - exp(-t / .022)))
                attack = min(t / .002, 1)
                return (sin(phase) * exp(-15 * t) + .09 * sin(phase * 3) * exp(-100 * t)) * attack

        elif instrument == "snare":
            length = .17

            def sound(t):
                band = (noise.random() * 2 - 1) * exp(-20 * t)
                snap = sin(TAU * 183 * t) * exp(-32 * t)
                return (.8 * band + .25 * snap) * min(t / .002, 1)

        else:
            length = .048 if instrument == "hat" else .19
            decay = 85 if instrument == "hat" else 27
            previous = 0

            def sound(t):
                nonlocal previous
                current = noise.random() * 2 - 1
                band = current - .74 * previous
                previous = current
                metallic = .10 * sin(TAU * 6827 * t)
                return (.58 * band + metallic) * exp(-decay * t) * min(t / .002, 1)

        self.add(at, length, gain, pan, sound)

    def write(self, output):
        peak = max(max(map(abs, self.left)), max(map(abs, self.right)), 1e-6)
        gain = min(1.7, .91 / peak)
        pcm = array("h")
        for index, (left, right) in enumerate(zip(self.left, self.right)):
            tail = 1 if self.loop else min(1, (self.frames - index) / (SAMPLE_RATE * .65))
            pcm.extend((round(tanh(left * gain) * tail * 32767),
                        round(tanh(right * gain) * tail * 32767)))
        import sys
        if sys.byteorder == "big":
            pcm.byteswap()
        with wave.open(str(output), "wb") as stream:
            stream.setnchannels(2)
            stream.setsampwidth(2)
            stream.setframerate(SAMPLE_RATE)
            stream.writeframes(pcm.tobytes())


def arrange(score, seed):
    song = Synth(score, seed)
    for bar in range(score.bars):
        start = bar * 4
        phase = bar % 4
        root, *harmony = score.chords[phase]
        last = score.style == "podium" and bar == score.bars - 1
        kicks = {
            "garage": (0, 1.5, 2.75, 3.5),
            "current": (0, 1, 2, 3),
            "drive": (0, .75, 1.75, 2.25, 3),
            "podium": (0, 1.25, 2.25, 3.5),
        }[score.style]
        for beat in (0, .75) if last else kicks:
            song.drum("kick", start + beat, .44 if score.style == "garage" else .55)
        for beat in (1, 3) if not last else (1,):
            song.drum("snare", start + beat, .31, -.13)
        for eighth in range(8 if not last else 4):
            beat = eighth * .5 + (.045 if score.style == "garage" and eighth % 2 else 0)
            opened = score.style == "current" and eighth % 2
            song.drum("open" if opened else "hat", start + beat, .10 if eighth % 2 else .072,
                      .37 if eighth % 2 else -.41)
        if phase == 3 and not last:
            song.drum("hat", start + 3.75, .09, .29)
            song.drum("snare", start + 3.875, .12, .04)

        for beat, semitones, duration in score.bass_pattern:
            if last and beat > 1:
                continue
            song.note(start + beat, duration if not last else 2.2, root + semitones, .30, "bass")
        for index, note in enumerate(harmony):
            song.note(start + index * .018, 3.82, note, .068, "pad", (index - 1.5) * .44)
        if last:
            song.note(start + 1.5, 1.56, root - 12, .18, "bass")

        if score.style in ("current", "drive"):
            for eighth in range(8):
                index = (eighth * 3 + bar // 4) % len(harmony)
                note = harmony[index] + (12 if eighth % 4 == 3 else 0)
                pan = (-.57, .55, .24, -.28)[eighth % 4]
                song.note(start + eighth / 2 + .12, .21, note, .107, "pluck", pan)

        for index, (beat, note, duration) in enumerate(score.riffs[phase]):
            instrument = "pluck" if score.style in ("garage", "drive") else "lead"
            accent = .145 if score.style == "garage" else .174
            if score.style == "drive" and bar // 4 % 2:
                note -= 12 if index % 3 == 1 else 0
            if score.style == "current" and bar // 4 % 2 and index == 0:
                note += 12
            pan = -.13 if phase % 2 else .12
            song.note(start + beat, duration, note, accent, instrument, pan)
            song.note(start + beat + .375, duration * .66, note, accent * .28, instrument, -pan * 3)
            if score.style == "podium" and beat < 2:
                song.note(start + beat + .025, duration, note - 5, accent * .32, "pluck", .33)

    return song


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)

    with TemporaryDirectory() as work:
        pcm = Path(work) / "music.wav"
        for index, score in enumerate(SCORES):
            mix = arrange(score, 4406 + index)
            mix.write(pcm)
            subprocess.run([
                args.ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(pcm),
                "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "112k",
                str(args.output / score.filename),
            ], check=True)
            print(f"{score.filename} {mix.frames / SAMPLE_RATE:.2f}s")


if __name__ == "__main__":
    main()
