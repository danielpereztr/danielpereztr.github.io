"""Genera _includes/curvas.svg: Kaplan-Meier de datos simulados y cuatro ajustes por máxima verosimilitud."""
import math, random
random.seed(7)
N, CUT, HOR = 90, 24, 60
T = [22 * (-math.log(random.random())) ** (1 / 1.25) for _ in range(N)]
D = sorted((min(t, CUT), t <= CUT) for t in T)
Phi = lambda z: .5 * math.erfc(z / math.sqrt(2))
S = {
  'exp': (lambda t, a, b: math.exp(-t / a)),
  'wei': (lambda t, a, b: math.exp(-(t / a) ** b)),
  'llo': (lambda t, a, b: 1 / (1 + (t / a) ** b)),
  'lno': (lambda t, a, b: Phi((math.log(t / a)) * b)),
}
def ll(s, a, b):
    if a <= 0 or b <= 0: return -1e9
    h, r = 1e-4, 0
    for t, e in D:
        v = (s(t - h, a, b) - s(t + h, a, b)) / (2 * h) if e else s(t, a, b)
        r += math.log(max(v, 1e-300))
    return r
def fit(s):
    p, step, best = [20., 1.], [8., .4], None
    best = ll(s, *p)
    while max(step) > 1e-4:
        moved = False
        for i in (0, 1):
            for d in (step[i], -step[i]):
                q = p[:]; q[i] += d; v = ll(s, *q)
                if v > best: p, best, moved = q, v, True
        if not moved: step = [x / 2 for x in step]
    return p
W, H = 640, 400
X = lambda t: round(t / HOR * W, 1)
Y = lambda s: round(12 + (1 - s) * (H - 24), 1)
s, risk, km = 1., N, f'M0 {Y(1)}'
for t, e in D:
    if e: s *= 1 - 1 / risk; km += f'H{X(t)}V{Y(s)}'
    risk -= 1
km += f'H{X(CUT)}'
out = [f'<svg class="curves" viewBox="0 0 {W} {H}" aria-hidden="true" focusable="false">',
       f'<rect class="future" x="{X(CUT)}" y="0" width="{W - X(CUT)}" height="{H}"/>',
       f'<path class="axis" d="M0 {H-12}H{W}M{X(CUT)} 0V{H}"/>']
for k, f in S.items():
    a, b = fit(f); print(k, round(a, 2), round(b, 2), 'S(60)=', round(f(60, a, b), 3))
    out.append(f'<path class="fit {k}" pathLength="1" d="M' + 'L'.join(f'{X(t)} {Y(f(max(t, .01), a, b))}' for t in range(0, HOR + 1, 2)) + '"/>')
out.append(f'<path class="km" pathLength="1" d="{km}"/></svg>')
open('_includes/curvas.svg', 'w').write('\n'.join(out) + '\n')
