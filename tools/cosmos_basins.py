#!/usr/bin/env python3
"""Großstrukturen für die Kosmos-Ansicht: Einzugsgebiete (Laniakea und Nachbarn), Strömungslinien und Superhaufen.

Laniakea ist als Einzugsgebiet definiert (Tully et al. 2014, Nature 513, 71): alle Orte, deren Strömungslinien im
Geschwindigkeitsfeld der Galaxien zum selben Attraktor laufen. Tully et al. gewannen das Feld aus gemessenen
Eigenbewegungen (Cosmicflows-2). Dieses Werkzeug rechnet es nach der linearen Störungstheorie aus der
Galaxienverteilung des 2MASS Redshift Survey (Huchra et al. 2012) nach – so wie 2M++ (Lavaux & Hudson 2011):
  1. Entfernungen aus der Rotverschiebung (wie js/cosmos.js), Finger-of-God der MCXC-Haufen zusammengeschoben,
  2. Leuchtkraftgewichte gegen die Helligkeitsgrenze K = 11,75 (Schechter-Funktion K-Band, Kochanek et al. 2001:
     M* = −23,39 + 5 log h, α = −1,09), die vom Milchstraßenband verdeckte Zone (|b| < 5°, am Zentrum 8°) mit den
     gespiegelten Galaxien der Nachbarstreifen gefüllt,
  3. Dichtekontrast δ auf einem Gitter, Potential aus ∇²Φ = δ (geglättet), Strömung v ∝ −∇Φ,
  4. Einzugsgebiete: jedes Gitterfeld fließt zum tiefsten Nachbarn, bis zum Attraktor (Senke von Φ),
  5. Superhaufen: zusammenhängende Gebiete mit δ über einer festen Schwelle (Einasto et al. 2007: Dichte-Superhaufen).
Ausgabe: data/cosmos/basins.json + basins.bin (Flächen als Dreiecksnetze, Strömungslinien), Koordinaten wie die App
(kpc, galaktische Achsen, Ursprung Milchstraßenzentrum).

Aufruf: python3 -I tools/cosmos_basins.py <2mrs.tsv> [--sigma 8] [--report]
2mrs.tsv: VizieR J/ApJS/199/26/table3, -out=RAJ2000,DEJ2000,GLON,GLAT,Ktmag,cz (asu-tsv).
Braucht numpy, scipy, scikit-image.
"""
import json, math, os, struct, sys
import numpy as np
from scipy import ndimage, special
from skimage import measure

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D2R = math.pi / 180
R0, ZSUN = 8.275, 0.0208
SUN = np.array([-R0, 0.0, ZSUN])   # kpc, wie js/cosmos.js
MEQ = np.array([[-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
                [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
                [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669]])
C, H0, OM = 299792.458, 70.0, 0.3
MSTAR, ALPHA, KLIM = -23.39 + 5 * math.log10(0.7), -1.09, 11.75
RMAX, HALF, CELL = 250.0, 450.0, 3.0     # Mpc: Reichweite der Daten, halbe Kantenlänge des Gitters, Zellgröße


def gal_vec(ra, dec):
    a, d = np.radians(ra), np.radians(dec)
    e = np.stack([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)], -1)
    return e @ MEQ.T


def lb_vec(l, b):
    l, b = np.radians(l), np.radians(b)
    return np.stack([np.cos(b) * np.cos(l), np.cos(b) * np.sin(l), np.sin(b)], -1)


APEX_LG, APEX_CMB = lb_vec(93, -4), lb_vec(264.021, 48.253)


def v_frame(g, vh):
    vlg = vh + 316 * (g @ APEX_LG); vcmb = vh + 369.82 * (g @ APEX_CMB)
    w = np.clip((vlg - 2000) / 4000, 0, 1)
    return vlg + w * (vcmb - vlg)


ZT = np.linspace(0, 0.2, 2001)
DT = np.concatenate([[0], np.cumsum(1 / np.sqrt(OM * (1 + (ZT[1:] + ZT[:-1]) / 2) ** 3 + 1 - OM) * np.diff(ZT))]) * C / H0
z_dist = lambda z: np.interp(z, ZT, DT)                    # mitbewegte Entfernung in Mpc


def load_2mrs(fn):
    rows = []
    for line in open(fn):
        if not line[:1].isdigit(): continue
        p = line.rstrip('\n').split('\t')
        try: rows.append([float(p[0]), float(p[1]), float(p[2]), float(p[3]), float(p[4]), float(p[5])])
        except ValueError: pass
    return np.array(rows)


def main():
    args = sys.argv[1:]
    global sig_used
    sig = sig_used = float(args[args.index('--sigma') + 1]) if '--sigma' in args else 6.0
    report = '--report' in args
    if '--from' in args:            # Felder aus einem früheren Lauf (--save) übernehmen, nur neu exportieren
        F = np.load(args[args.index('--from') + 1]); N = F['phi'].shape[0]
        ax = (np.arange(N) + 0.5) * CELL - HALF; X, Y, Z = np.meshgrid(ax, ax, ax, indexing='ij'); R = np.sqrt(X * X + Y * Y + Z * Z)
        cl = json.load(open(os.path.join(ROOT, 'data/cosmos/clusters.json')))['cl']
        return export(F['phi'], 2 * float(np.median(F['sphi'][R < 150])), F['d4'], F['delta'], F['inside'], R, cl, N)
    T = load_2mrs(args[0]); ra, de, gl, gb, K, cz = T.T
    g = gal_vec(ra, de); v = np.maximum(v_frame(g, cz), 30.0); z = v / C; d = z_dist(z)
    # Finger-of-God: Mitglieder der MCXC-Haufen auf die Entfernung des Haufens (Streuung ±R200/2)
    cl = json.load(open(os.path.join(ROOT, 'data/cosmos/clusters.json')))['cl']; rng = np.random.default_rng(7)
    moved = 0
    for c in sorted(cl, key=lambda c: -c['m5']):
        pc = (np.array(c['p']) - SUN) / 1000; dc = np.linalg.norm(pc); u = pc / dc
        r200 = c['r5'] * 1.52 / 1000; vc = v_frame(u[None], np.array([c['z'] * C]))[0]; s = max(c.get('sig') or 500, 300)
        sel = (np.arccos(np.clip(g @ u, -1, 1)) < 1.5 * r200 / dc) & (np.abs(v - vc) < 2.5 * s)
        d[sel] = dc + rng.normal(0, 0.5 * r200, sel.sum()); moved += sel.sum()
    d = np.maximum(d, 0.5)
    # Leuchtkraftgewichte
    zz = np.interp(d, DT, ZT); DM = 5 * np.log10(d * (1 + zz)) + 25; M = K - DM + 6 * np.log10(1 + zz)
    L = 10 ** (-0.4 * (M - MSTAR))
    xl = 10 ** (-0.4 * (KLIM - DM + 6 * np.log10(1 + zz) - MSTAR))
    psi = special.gammaincc(ALPHA + 2, xl)
    w = L / np.maximum(psi, 0.03)
    # verdeckte Zone: Streifen B < |b| < 2B gespiegelt (B = 5°, am Zentrum |l| < 30°: 8°)
    B = np.where((gl < 30) | (gl > 330), 8.0, 5.0)
    band = (np.abs(gb) > B) & (np.abs(gb) < 2 * B)
    gb2 = np.sign(gb[band]) * (2 * B[band] - np.abs(gb[band]))
    g2 = lb_vec(gl[band], gb2)
    P = np.concatenate([g * d[:, None], g2 * d[band][:, None]]); W = np.concatenate([w, w[band]]); dd = np.concatenate([d, d[band]])
    keep = dd < RMAX; P, W = P[keep], W[keep]
    # Röntgenhaufen in der verdeckten Zone (Norma, CIZA …) fehlen in 2MRS: als Masse M200 ≈ 1,4·M500 hinzu, umgerechnet über die
    # mittlere Gewichtsdichte (Licht folgt im Mittel der Masse). Außerhalb der Zone sind ihre Galaxien schon enthalten.
    shell = (np.linalg.norm(P, axis=1) > 20) & (np.linalg.norm(P, axis=1) < RMAX)
    wbar = W[shell].sum() / (4 / 3 * math.pi * (RMAX ** 3 - 20 ** 3))
    rhom = OM * 2.775e11 * (H0 / 100) ** 2
    zoa = []
    for c in cl:
        pc = (np.array(c['p']) - SUN) / 1000; dc = np.linalg.norm(pc)
        l_ = math.degrees(math.atan2(pc[1], pc[0])) % 360; b_ = math.degrees(math.asin(pc[2] / dc))
        if dc < RMAX and abs(b_) < (8 if (l_ < 30 or l_ > 330) else 5):
            zoa.append((pc, 1.4 * c['m5'] * 1e14 / rhom * wbar, c['n']))
    if zoa:
        P = np.concatenate([P, np.array([z_[0] for z_ in zoa])]); W = np.concatenate([W, np.array([z_[1] for z_ in zoa])])
    print('Haufen in der verdeckten Zone:', ', '.join(z_[2] for z_ in zoa))
    N = int(round(2 * HALF / CELL))
    ax = (np.arange(N) + 0.5) * CELL - HALF
    X, Y, Z = np.meshgrid(ax, ax, ax, indexing='ij'); R = np.sqrt(X * X + Y * Y + Z * Z); del X, Y, Z
    inside = R < RMAX; inner = (R > 20) & inside
    k = np.fft.fftfreq(N, CELL) * 2 * np.pi; kz = np.fft.rfftfreq(N, CELL) * 2 * np.pi
    KX, KY, KZ = np.meshgrid(k, k, kz, indexing='ij'); k2 = (KX ** 2 + KY ** 2 + KZ ** 2).astype(np.float32); del KX, KY, KZ
    k2[0, 0, 0] = 1

    def field(P, W):
        """Dichtekontrast δ (CIC, Gitter in Mpc relativ zur Sonne, galaktische Achsen) und Potential Φ mit ∇²Φ = δ, Gauß-geglättet"""
        rho = np.zeros((N, N, N), np.float32)
        f = (P + HALF) / CELL - 0.5; i0 = np.floor(f).astype(int); t = f - i0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    wt = W * np.abs(1 - dx - t[:, 0]) * np.abs(1 - dy - t[:, 1]) * np.abs(1 - dz - t[:, 2])
                    np.add.at(rho, ((i0[:, 0] + dx) % N, (i0[:, 1] + dy) % N, (i0[:, 2] + dz) % N), wt.astype(np.float32))
        mean = rho[inner].sum() / inner.sum()
        delta = np.where(inside, rho / mean - 1, 0).astype(np.float32); del rho
        dk = np.fft.rfftn(delta)
        phi = np.fft.irfftn(-dk * np.exp(-0.5 * k2 * sig * sig) / k2, s=delta.shape, axes=(0, 1, 2)).astype(np.float32)
        return delta, phi, dk

    delta, phi, dk = field(P, W)
    # Rauschen von Φ durch die endliche Zahl der Galaxien: Bootstrap (Poisson-Gewichte)
    NB = int(args[args.index('--boot') + 1]) if '--boot' in args else 6
    rngb = np.random.default_rng(11); acc = np.zeros_like(phi); acc2 = np.zeros_like(phi)
    for _ in range(NB):
        _, pb, _ = field(P, W * rngb.poisson(1.0, len(W)))
        acc += pb; acc2 += pb * pb
    sphi = np.sqrt(np.maximum(acc2 / NB - (acc / NB) ** 2, 0)); del acc, acc2
    hmin = 2 * float(np.median(sphi[R < 150]))
    # Einzugsgebiete: Wasserscheiden von Φ; Senken, die weniger als 2σ (Rauschen) tief sind, gehören zum Nachbarn
    from skimage.morphology import h_minima
    from skimage.segmentation import watershed
    mk, nmk = ndimage.label(h_minima(phi, hmin), structure=np.ones((3, 3, 3)))
    lab = watershed(phi, mk, connectivity=3)
    o = np.array([int(HALF / CELL)] * 3); lg = lab[o[0], o[1], o[2]]
    def at(p):   # Label am Ort p (Mpc relativ zur Sonne)
        q = np.clip(((np.asarray(p) + HALF) / CELL).astype(int), 0, N - 1); return lab[q[0], q[1], q[2]]
    def sink_pos(l):
        m_ = lab == l; a = np.unravel_index(np.argmin(np.where(m_, phi, np.inf)), (N, N, N)); return (np.array(a) + 0.5) * CELL - HALF
    known = {}
    for c in cl:
        pc = (np.array(c['p']) - SUN) / 1000
        if np.linalg.norm(pc) < RMAX: known[c['n']] = (pc, at(pc), c['m5'])
    vol = lambda l: (lab == l).sum() * CELL ** 3
    # Strömung am Ort der Milchstraße (Richtung) zum Vergleich mit dem CMB-Dipol (l = 276°, b = 30°)
    vlg = -np.array([np.gradient(phi, CELL, axis=a_)[o[0], o[1], o[2]] for a_ in range(3)]); vlg /= np.linalg.norm(vlg)
    lvel = math.degrees(math.atan2(vlg[1], vlg[0])) % 360; bvel = math.degrees(math.asin(vlg[2]))
    ang = math.degrees(math.acos(float(vlg @ lb_vec(276, 30))))
    print(f'σ = {sig} Mpc: {len(T)} Galaxien, {moved} in Haufen verschoben, {band.sum()} gespiegelt; Zug auf die Milchstraße l = {lvel:.0f}°, b = {bvel:.0f}° ({ang:.0f}° vom CMB-Dipol)')
    print(f'  Rauschen Φ (Median bis 150 Mpc) {hmin / 2:.3g}, Senken tiefer als {hmin:.3g}: {nmk}')
    sp = sink_pos(lg)
    m_lg = ((1 + delta[lab == lg]).clip(0).sum()) * CELL ** 3 * OM * 2.775e11 * (H0 / 100) ** 2
    pts = np.argwhere(lab == lg) * CELL - HALF + CELL / 2; ext = pts.max(0) - pts.min(0)
    print(f'  Masse ≈ {m_lg:.2g} M☉ (Tully 2014: 1e17), Ausdehnung x/y/z {np.round(ext)} Mpc, größter Abstand vom Schwerpunkt {np.linalg.norm(pts - pts.mean(0), axis=1).max():.0f} Mpc, reicht bis {np.linalg.norm(pts, axis=1).max():.0f} Mpc')
    print(f'Einzugsgebiet der Milchstraße: Volumen {vol(lg):.3g} Mpc³ (≙ Kugel {2 * (3 * vol(lg) / 4 / math.pi) ** (1 / 3):.0f} Mpc), Attraktor bei {np.round(sp)} Mpc, {np.linalg.norm(sp):.0f} Mpc entfernt')
    if report:
        for n in ['Virgo', 'FORNAX', 'A3526', 'A1060', 'A3627', 'A0426', 'Coma', 'A3558', 'A1367', 'A2199', 'A2151', 'A3571', 'A0262', 'A2063', 'A0119', 'A3266', 'A0085']:
            if n in known: p_, l_, m_ = known[n]; print(f'  {n:8} {np.linalg.norm(p_):5.0f} Mpc  {"LANIAKEA" if l_ == lg else "Becken " + str(l_)}  Attraktor {np.round(sink_pos(l_))}')
    d4 = np.fft.irfftn(dk * np.exp(-0.5 * k2 * 16) * (k2 != 1), s=delta.shape, axes=(0, 1, 2)).astype(np.float32)
    if '--save' in args:
        np.savez_compressed(args[args.index('--save') + 1], lab=lab.astype(np.int32), phi=phi, d4=d4, delta=delta, inside=inside, sphi=sphi)
    if '--out' in args:
        export(phi, hmin, d4, delta, inside, R, cl, N)

# ---------------------------------------------------------------- Export für js/cosmos.js
UNIT = 10.0          # kpc je Int16-Schritt (Lage relativ zur Sonne, reicht bis ±327 Mpc)
BASIN_NAME = {'A3558': ('Shapley', 'Shapley'), 'A0426': ('Perseus-Pisces', 'Perseus–Pisces'), 'Coma': ('Coma', 'Coma'),
              'A2151a': ('Herkules', 'Hercules'), 'A2199': ('Herkules', 'Hercules')}


def export(phi, hmin, d4, delta, inside, R, cl, N):
    from skimage.morphology import h_minima
    from skimage.segmentation import watershed
    ax = lambda q: (np.asarray(q) + HALF) / CELL - 0.5            # Mpc → Gitterkoordinate
    idx = lambda p: tuple(np.clip(((np.asarray(p) + HALF) / CELL).astype(int), 0, N - 1))
    st = np.ones((3, 3, 3))
    lab0 = watershed(phi, ndimage.label(h_minima(phi, 1e-3), structure=st)[0], connectivity=3)          # feinste Stufe
    labR = watershed(phi, ndimage.label(h_minima(phi, hmin), structure=st)[0], connectivity=3)          # über dem Rauschen
    clip = R < RMAX - 6
    rhom = OM * 2.775e11 * (H0 / 100) ** 2
    cls = []
    for c in cl:
        p = (np.array(c['p']) - SUN) / 1000
        if np.linalg.norm(p) < RMAX: cls.append((c, p))
    cls.sort(key=lambda x: -x[0]['m5'])
    o = idx([0, 0, 0])
    verts, tris, parts = [], [], []

    def mesh(field, level, step):
        v, f, _, _ = measure.marching_cubes(field, level, step_size=step, allow_degenerate=False)
        return (v + 0.5) * CELL - HALF, f          # Mpc relativ zur Sonne

    def add_part(meta, v, f):      # Indizes je Teil ab 0 (Uint16)
        assert len(v) < 65536
        meta.update(vOff=sum(len(x) for x in verts), vCnt=len(v), iOff=sum(len(x) for x in tris) * 3, iCnt=len(f) * 3)
        verts.append(v); tris.append(f); parts.append(meta)

    def shape(m):
        P = np.argwhere(m) * CELL - HALF + CELL / 2; c = P.mean(0); q = P - c
        ev, evec = np.linalg.eigh(q.T @ q / len(q)); L = 2 * np.sqrt(5 * np.maximum(ev[::-1], 0))   # Ellipsoid gleicher Momente
        return c, L, len(P) * CELL ** 3, float(((1 + delta[m]).clip(0)).sum() * CELL ** 3 * rhom)

    def members(m, k=8):
        return [c['n'] for c, p in cls if m[idx(p)]][:k]

    # 1) Laniakea: feinste Stufe, Becken der Milchstraße
    lan = (lab0 == lab0[o]) & clip
    c, L, V, M = shape(lan)
    sink = np.argwhere(lab0 == lab0[o]); sink = sink[np.argmin(phi[tuple(sink.T)])] * CELL - HALF + CELL / 2
    v, f = mesh(ndimage.gaussian_filter(lan.astype(np.float32), 1.0), 0.5, 1)
    add_part({'id': 'lan', 'kind': 'lan', 'c': (c * 1000).round().tolist(), 'L': L.round(1).tolist(), 'V': float(V), 'M': M, 'sink': (sink * 1000).round().tolist(),
              'mem': members(lan)}, v, f)
    print(f'Laniakea-Modell: Achsen {L.round()} Mpc, V = {V:.3g} Mpc³, M ≈ {M:.2g} M☉, Senke {np.linalg.norm(sink):.0f} Mpc, {len(f)} Dreiecke')
    # 2) Becken über dem Rauschen (das der Milchstraße enthält Laniakea)
    nl = labR.max(); vols = ndimage.sum(clip, labR, index=np.arange(1, nl + 1)) * CELL ** 3
    mins = ndimage.minimum_position(phi, labR, index=np.arange(1, nl + 1))
    cand = []
    for i in np.argsort(-vols):
        lb = i + 1; sk = (np.array(mins[i]) + 0.5) * CELL - HALF
        if vols[i] < 1.5e6 or np.linalg.norm(sk) > RMAX - 10: continue
        m = (labR == lb) & clip; mem = members(m)
        if not mem and lb != labR[o]: continue
        nm = next((BASIN_NAME[x] for x in mem if x in BASIN_NAME), None)
        cand.append((nm is None, -vols[i], lb, sk, m, mem, nm))
    for named_not, _, lb, sk, m, mem, nm in sorted(cand, key=lambda x: x[:2])[:9]:     # benannte zuerst, dann die größten
        if nm is None: nm = ('um ' + mem[0], 'around ' + mem[0])
        c, L, V, M = shape(m)
        v, f = mesh(ndimage.gaussian_filter(m.astype(np.float32), 1.6), 0.5, 3 if nm[0][:3] != 'um ' else 4)
        add_part({'id': 'bas%d' % lb, 'kind': 'basin', 'mw': bool(lb == labR[o]), 'de': nm[0], 'en': nm[1], 'c': (c * 1000).round().tolist(), 'L': L.round(1).tolist(),
                  'V': float(V), 'M': M, 'sink': (sk * 1000).round().tolist(), 'mem': mem}, v, f)
        print(f'Becken {nm[0]:22} Achsen {L.round()} Mpc, V = {V:.3g} Mpc³, M ≈ {M:.2g} M☉, {len(f)} Dreiecke | {" ".join(mem[:5])}')
    # 3) Superhaufen: Dichte (σ = 4 Mpc) über der Schwelle knapp oberhalb der Perkolation, nur die nahen Kerne
    D = 2.8
    sl, _ = ndimage.label((1 + d4 >= D) & clip, structure=st)
    for key, cn, nm in [('vsc', 'Virgo', ('Virgo-Superhaufen', 'Virgo Supercluster')), ('hcs', 'A3526', ('Hydra-Centaurus-Superhaufen', 'Hydra–Centaurus Supercluster'))]:
        p = next(p for c, p in cls if c['n'] == cn); l = sl[idx(p)]
        if not l: continue
        m = sl == l; c, L, V, M = shape(m)
        v, f = mesh(np.where(ndimage.binary_dilation(m, iterations=2), 1 + d4, 0), D, 1 if key == 'vsc' else 2)
        add_part({'id': key, 'kind': 'scl', 'de': nm[0], 'en': nm[1], 'D': D, 'c': (c * 1000).round().tolist(), 'L': L.round(1).tolist(), 'V': float(V), 'M': M, 'mem': members(m)}, v, f)
        print(f'{nm[0]:26} Achsen {L.round()} Mpc, V = {V:.3g} Mpc³, M ≈ {M:.2g} M☉, {len(f)} Dreiecke | {" ".join(members(m)[:6])}')
    # 4) Strömungslinien: v ∝ −∇Φ, von Startpunkten im Datenvolumen bis zur Senke
    gx, gy, gz = [ndimage.gaussian_filter(np.gradient(phi, CELL, axis=a_), 0.7) for a_ in range(3)]
    rng = np.random.default_rng(3); seeds = []; want = {1: 360, 2: 260, 0: 420}; got = {1: 0, 2: 0, 0: 0}
    while sum(got.values()) < sum(want.values()):      # geschichtet: Laniakea dichter besetzt
        q = rng.uniform(-RMAX + 30, RMAX - 30, 3)
        if np.linalg.norm(q) > RMAX - 30: continue
        t_ = 1 if lab0[idx(q)] == lab0[o] else 2 if labR[idx(q)] == labR[o] else 0
        if got[t_] < want[t_]: got[t_] += 1; seeds.append(q)
    lines, ltag = [], []
    for q in seeds:
        pts = [q.copy()]; x = q.copy()
        for _ in range(400):
            g = np.array([ndimage.map_coordinates(G, ax(x)[:, None], order=1)[0] for G in (gx, gy, gz)])
            n = np.linalg.norm(g)
            if n < 1e-6: break
            x = x - g / n * 1.0
            if np.linalg.norm(x) > RMAX - 6: break
            pts.append(x.copy())
            if len(pts) > 12 and np.linalg.norm(pts[-1] - pts[-9]) < 3.0: break       # an der Senke angekommen
        if len(pts) < 20: continue
        P = np.array(pts)[::3]
        lines.append(P); ltag.append(1 if lab0[idx(q)] == lab0[o] else 2 if labR[idx(q)] == labR[o] else 0)
    print(f'{len(lines)} Strömungslinien, davon {ltag.count(1)} aus Laniakea, {ltag.count(2)} aus dem übrigen Shapley-Becken')
    # Binärdatei: Flächen (Int16 ×3, Uint16-Indizes je Teil), Linien (Int16 ×3, Uint32-Anfänge, Uint8-Kennung)
    V_ = np.concatenate(verts) * 1000 / UNIT; I_ = np.concatenate(tris).astype(np.uint16).ravel()
    LV = np.concatenate(lines) * 1000 / UNIT; LS = np.cumsum([0] + [len(x) for x in lines]).astype(np.uint32); LT = np.array(ltag, np.uint8)
    blobs = [np.round(V_).astype('<i2').tobytes(), I_.astype('<u2').tobytes(), np.round(LV).astype('<i2').tobytes(), LS.astype('<u4').tobytes(), LT.tobytes()]
    off, buf = [], b''
    for bl in blobs:
        buf += b'\0' * (-len(buf) % 4); off.append(len(buf)); buf += bl
    open(os.path.join(ROOT, 'data/cosmos/struct.bin'), 'wb').write(buf)
    meta = {'src': '2MRS (Huchra et al. 2012), MCXC (Piffaretti et al. 2011); lineare Theorie, Wasserscheiden, tools/cosmos_basins.py',
            'sigma': sig_used, 'unit': UNIT, 'nv': int(len(V_)), 'ni': int(len(I_)), 'nl': len(lines), 'nlv': int(len(LV)), 'off': off, 'parts': parts,
            'noise': round(hmin / 2, 1)}
    json.dump(meta, open(os.path.join(ROOT, 'data/cosmos/struct.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'data/cosmos/struct.bin {len(buf)} Bytes, {len(V_)} Ecken, {len(I_) // 3} Dreiecke, {len(LV)} Linienpunkte')


sig_used = None

if __name__ == '__main__':
    main()
