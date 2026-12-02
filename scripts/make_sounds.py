"""Sintetiza los sonidos de la app (sin muestras externas, sin derechos de autor).
- open.wav: glissando de arpa + whoosh + acorde de celesta con reverberación (abrir el regalo)
- music.wav: «Noche de paz» (dominio público) en caja de música, pensada para repetirse sin corte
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

def pad(out, t0, f, amp, dur):
    """Colchón cálido: varias sinusoides levemente desafinadas con ataque y caída lentos."""
    s0 = int(t0 * SR); n = int(dur * SR)
    for det in (-0.004, 0.0, 0.0045):
        w = 2 * math.pi * f * (1 + det) / SR
        for i in range(n):
            j = s0 + i
            if j >= len(out): break
            x = i / n
            env = min(1.0, x / 0.25) * min(1.0, (1 - x) / 0.35)
            out[j] += amp / 3 * env * (math.sin(w * i) + 0.25 * math.sin(2 * w * i))

def music(path):
    """«Noche de paz» (Stille Nacht, 1818, dominio público) en caja de música.
    Se escribe el cuerpo del bucle más una cola de resonancia: la app arranca la
    siguiente vuelta en un segundo reproductor justo al final del cuerpo, así no hay corte."""
    beat = 60 / 84
    m = [('G4',1.5),('A4',.5),('G4',1),('E4',3),
         ('G4',1.5),('A4',.5),('G4',1),('E4',3),
         ('D5',2),('D5',1),('B4',3),
         ('C5',2),('C5',1),('G4',3),
         ('A4',2),('A4',1),('C5',1.5),('B4',.5),('A4',1),('G4',1.5),('A4',.5),('G4',1),('E4',3),
         ('A4',2),('A4',1),('C5',1.5),('B4',.5),('A4',1),('G4',1.5),('A4',.5),('G4',1),('E4',3),
         ('D5',2),('D5',1),('F5',1.5),('D5',.5),('B4',1),('C5',3),('E5',3),
         ('C5',1.5),('G4',.5),('E4',1),('G4',1.5),('F4',.5),('D4',1),('C4',3),('R',3)]
    chords = ['C','C','C','C','G','G','C','C','F','F','C','C','F','F','C','C','G','G','C','C','C','G','C','C']
    tri = {'C':('C3',['E4','G4','C5']), 'F':('F3',['A4','C5','F5']), 'G':('G2',['B4','D5','F5'])}
    padv = {'C':['C4','E4','G4'], 'F':['F3','A3','C4'], 'G':['G3','B3','D4']}
    body = 72 * beat
    out = buf(body + 3.0)
    t = 0.0
    for n, b in m:
        if n != 'R':
            up = n[:-1] + str(int(n[-1]) + 1)
            bell(out, t, freq(up), 0.42, dur=2.4, decay=1.6)
            bell(out, t, freq(up[:-1] + str(int(up[-1]) + 1)), 0.05, dur=0.9, decay=3)
        t += b * beat
    for bar, ch in enumerate(chords):
        t0 = bar * 3 * beat
        root, notes = tri[ch]
        soft(out, t0, freq(root), 0.22, 3 * beat)
        bell(out, t0 + beat, freq(notes[0]), 0.08, dur=1.4, decay=2.5)
        bell(out, t0 + 1.5 * beat, freq(notes[1]), 0.06, dur=1.2, decay=2.8)
        bell(out, t0 + 2 * beat, freq(notes[2]), 0.07, dur=1.4, decay=2.5)
        if bar % 2 == 0:
            for nn in padv[ch]: pad(out, t0, freq(nn), 0.09, 6 * beat + 0.3)
    for k in range(18):  # destellos sueltos, muy suaves
        bell(out, random.random() * (body - 2), freq(random.choice(['C7','E7','G7','D7'])), 0.02, dur=0.8, decay=4)
    write(path, out, 0.7)
    print('loop_seconds', round(body, 6))

def harp(out, t0, f, amp, dur=1.6):
    """Cuerda pulsada (Karplus-Strong): suena a arpa."""
    n = int(SR / f)
    buf_ = [random.uniform(-1, 1) for _ in range(n)]
    s0 = int(t0 * SR); total = int(dur * SR); prev = 0.0
    for i in range(total):
        j = s0 + i
        if j >= len(out): break
        k = i % n
        x = buf_[k]
        nxt = buf_[(k + 1) % n]
        buf_[k] = 0.4985 * (x + nxt)  # promedio con pérdida: decae como una cuerda
        y = x * 0.6 + prev * 0.4; prev = y  # suaviza el ataque
        out[j] += amp * y

def reverb(out, mix=0.35):
    """Reverberación sencilla (filtros peine + pasa-todo de Schroeder)."""
    n = len(out)
    wet = [0.0] * n
    for d, g in ((1557, 0.80), (1617, 0.79), (1491, 0.78), (1422, 0.77)):
        d = int(d * SR / 44100)
        line = [0.0] * n
        for i in range(n):
            line[i] = out[i] + (g * line[i - d] if i >= d else 0.0)
        for i in range(n): wet[i] += line[i] * 0.25
    for d, g in ((225, 0.5), (556, 0.5)):
        d = int(d * SR / 44100)
        y = [0.0] * n
        for i in range(n):
            y[i] = -g * wet[i] + (wet[i - d] if i >= d else 0.0) + (g * y[i - d] if i >= d else 0.0)
        wet = y
    return [out[i] * (1 - mix) + wet[i] * mix for i in range(n)]

def opening(path):
    """Apertura mágica: glissando de arpa que acelera (anticipación), whoosh y
    acorde de celesta al saltar la tapa (≈1.05 s), destellos y reverberación."""
    out = buf(4.0)
    # Glissando ascendente en pentatónica de Do, cada vez más rápido
    scale = ['C', 'D', 'E', 'G', 'A']
    notes = [f'{scale[i % 5]}{3 + i // 5}' for i in range(20)]  # C3..A6
    t = 0.0
    for k, nn in enumerate(notes):
        harp(out, t, freq(nn), 0.22 + 0.012 * k, dur=1.8)
        t += 0.085 * (1 - k / 26)
    # Whoosh: ruido filtrado que sube de brillo hacia el estallido
    lp = 0.0
    for i in range(int(0.9 * SR)):
        x = i / (0.9 * SR)
        a = 0.03 + 0.9 * x * x
        lp += (0.02 + 0.25 * x) * (random.uniform(-1, 1) - lp)
        j = int(0.2 * SR) + i
        out[j] += lp * a * 0.5
    T = 1.05
    # Golpe suave (cuerpo) + acorde de celesta brillante
    for i in range(int(0.5 * SR)):
        out[int(T * SR) + i] += 0.35 * math.sin(2 * math.pi * 70 * i / SR) * math.exp(-i / (0.09 * SR))
    for nn in ['C5', 'G5', 'C6', 'E6', 'G6', 'C7']:
        bell(out, T, freq(nn), 0.26, dur=2.8, decay=1.3, partials=((1, 1), (2, .35), (3, .12), (4.2, .06)))
        harp(out, T + 0.01, freq(nn), 0.12, dur=2.0)
    # Destellos que caen
    for k in range(26):
        tt = T + 0.05 + random.random() * 1.6
        bell(out, tt, freq(random.choice(['C7', 'E7', 'G7', 'A7', 'D7', 'E8'])), 0.05 * (1 - (tt - T) / 1.8), dur=0.6, decay=5)
    out = reverb(out, 0.38)
    write(path, out, 0.85)

if __name__ == '__main__':
    d = sys.argv[1] if len(sys.argv) > 1 else 'assets/sounds'
    which = sys.argv[2] if len(sys.argv) > 2 else 'all'
    if which in ('all', 'open'): opening(f'{d}/open.wav')
    if which in ('all', 'music'): music(f'{d}/music.wav')
