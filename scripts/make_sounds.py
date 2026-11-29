"""Sintetiza los sonidos de la app (sin muestras externas, sin derechos de autor).
- open.wav: redoble + arpegio ascendente + acorde brillante (abrir el regalo)
- music.wav: «Jingle Bells» (dominio público) en caja de música con cascabeles, en bucle
Uso: python3 scripts/make_sounds.py && afconvert a m4a (ver README)."""
import math, random, struct, wave, sys

SR = 22050
random.seed(7)

def buf(sec): return [0.0] * int(SR * sec)

def freq(name):
    notes = {'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
    n, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((notes[n] + (o - 4) * 12 - 9) / 12)

def bell(out, t0, f, amp, dur=1.8, decay=2.6, partials=((1,1),(2,.45),(3,.18),(4.17,.12),(5.43,.05))):
    s0 = int(t0 * SR); n = int(dur * SR)
    for k, (m, a) in enumerate(partials):
        w = 2 * math.pi * f * m / SR; d = decay * (1 + k * 0.8) / SR; aa = amp * a
        for i in range(n):
            j = s0 + i
            if j >= len(out): break
            env = math.exp(-i * d) * min(1.0, i / (0.004 * SR))
            out[j] += aa * env * math.sin(w * i)

def soft(out, t0, f, amp, dur):
    s0 = int(t0 * SR); n = int(dur * SR); w = 2 * math.pi * f / SR
    for i in range(n):
        j = s0 + i
        if j >= len(out): break
        env = min(1.0, i / (0.02 * SR)) * math.exp(-i / (dur * SR * 0.6))
        out[j] += amp * env * (math.sin(w * i) + 0.2 * math.sin(2 * w * i))

def jingle(out, t0, amp, dur=0.12):
    s0 = int(t0 * SR); n = int(dur * SR); prev = 0.0
    for i in range(n):
        j = s0 + i
        if j >= len(out): break
        x = random.uniform(-1, 1); hp = x - prev; prev = x  # paso alto: suena metálico
        out[j] += amp * hp * math.exp(-i / (0.025 * SR)) * (0.6 + 0.4 * math.sin(2 * math.pi * 5300 * i / SR))

def write(path, out, gain):
    peak = max(1e-9, max(abs(x) for x in out))
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x / peak * gain)) * 32767)) for x in out))

def music(path):
    beat = 60 / 132
    A = [('E',1),('E',1),('E',2),('E',1),('E',1),('E',2),('E',1),('G',1),('C',1.5),('D',.5),('E',4),
         ('F',1),('F',1),('F',1.5),('F',.5),('F',1),('E',1),('E',1),('E',.5),('E',.5)]
    end1 = [('E',1),('D',1),('D',1),('E',1),('D',2),('G',2)]
    end2 = [('G',1),('G',1),('F',1),('D',1),('C',4)]
    melody = A + end1 + A + end2
    chords = ['C','C','C','C','F','C','G','G','C','C','C','C','F','C','G','C']
    roots = {'C':('C3','G3',['C4','E4','G4']), 'F':('F3','C4',['F4','A4','C5']), 'G':('G3','D4',['G4','B4','D5'])}
    total = 64 * beat
    out = buf(total + 0.01)
    t = 0.0
    for n, b in melody:
        o = 6 if n == 'C' and b >= 1.5 else 5
        bell(out, t, freq(n + str(o)), 0.5)
        bell(out, t, freq(n + str(o + 1)), 0.08, dur=0.8)
        t += b * beat
    for bar, ch in enumerate(chords):
        r, f5, triad = roots[ch]; t0 = bar * 4 * beat
        soft(out, t0, freq(r), 0.28, 2 * beat); soft(out, t0 + 2 * beat, freq(f5), 0.22, 2 * beat)
        for k, nn in enumerate(triad):  # acompañamiento arpegiado suave
            bell(out, t0 + (1 + k) * beat, freq(nn), 0.07, dur=1.2, decay=3.5)
        for k in range(8):  # cascabeles en corcheas, acentuados en 2 y 4
            jingle(out, t0 + k * beat / 2, 0.10 if k % 2 else (0.18 if k in (2, 6) else 0.07))
    # Bucle limpio: la cola del final se suma al principio
    tail = int(2.0 * SR); n = len(out) - tail
    loop = out[:n]
    for i in range(tail): loop[i] += out[n + i] if n + i < len(out) else 0
    write(path, loop, 0.7)

def opening(path):
    out = buf(3.2)
    for i in range(int(1.5 * SR)):  # redoble que crece
        x = i / SR; amp = 0.05 + 0.45 * (x / 1.5) ** 2
        trem = 0.5 + 0.5 * math.sin(2 * math.pi * (18 + 10 * x) * x)
        out[i] += amp * trem * random.uniform(-1, 1) * 0.5
        out[i] += amp * 0.4 * math.sin(2 * math.pi * (70 + 30 * x) * x)
    for k, n in enumerate(['C5','E5','G5','C6','E6','G6','C7']):  # arpegio ascendente
        bell(out, 1.05 + k * 0.065, freq(n), 0.32, dur=1.0)
    for n in ['C5','E5','G5','C6','E6']:  # acorde final brillante
        bell(out, 1.55, freq(n), 0.42, dur=1.7, decay=1.6)
    for k in range(22):  # destellos
        bell(out, 1.6 + random.random() * 1.3, freq(random.choice(['C7','E7','G7','B6','D7'])), 0.07, dur=0.5, decay=6)
    write(path, out, 0.85)

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else 'assets/sounds'
    opening(f'{d}/open.wav'); music(f'{d}/music.wav')
