"""땅 · 물 재질."""
from atmos import *


def meadow_color(g, P):
    n1 = g.noise(P, 1 / 46.0, 4, .6); n2 = g.noise(P, 1 / 9.0, 4, .6); n3 = g.noise(P + (31, 7, 0), 1 / 130.0, 3, .5)
    c = g.mixc(g.smooth(n1, .34, .66), (.095, .190, .030), (.230, .300, .055))
    c = g.mixc(g.smooth(n3, .42, .64) * .75, c, (.360, .340, .085))
    return g.mixc(g.smooth(n2, .50, .70) * .55, c, (.045, .105, .022))


def far_land():
    m, g = material('골짜기와산'); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True)
    at = lambda k: S(g, g.node('ShaderNodeAttribute', attribute_name=k).outputs['Fac'], False)
    sl, bank, mt, cl = at('slope'), at('bank'), at('mount'), at('cliff')
    c = meadow_color(g, P)
    # 숲 얼룩과 산의 풀, 바위
    L = g.length(P); fa = g.smooth(L, 700, 2600)                                        # 멀수록 큰 결만 남긴다
    f = g.noise(P, 1 / 34.0, 6, .68); fo = g.smooth(f, .47, .56) * g.smooth(mt, .02, .5, .30, .85)
    c = g.mixc(fo, c, g.mixc(g.noise(P, 1 / 5.0, 3, .6), (.018, .050, .014), (.075, .125, .030)))
    rk = g.noise(P * (1, 1, .32), 1 / 15.0, 7, .64) * (1.0 - fa) + g.noise(P * (1, 1, .40), 1 / 120.0, 6, .62) * fa; rc = g.ramp(rk, [(.28, (.10, .085, .085)), (.5, (.30, .225, .165)), (.72, (.52, .39, .26))])
    th = g.noise(P, 1 / 60.0, 5, .6) * .16
    r = 1.0 - g.smooth(sl + th, .80, .93); r = r * g.smooth(mt, .04, .35)
    c = g.mixc(g.max(r, cl * (1.0 - g.smooth(sl, .75, .93))), c, rc)
    c = g.mixc((1.0 - bank) * .8, c, (.33, .25, .14))
    ck = g.abs(g.noise(P * (1, 1, .16), 1 / 9.0, 5, .62) - .5) * 2.0; b = bump(g, (g.noise(P, 1 / 7.0, 8, .66) + cl * g.smooth(ck, 0, .25) * 1.6) * (1.0 - fa * .75), .75, 3.2, bump(g, g.noise(P * (1, 1, .5), 1 / 95.0, 6, .62), .9 , 40.0))
    finish(g, principled(g, c, .92, .12, b)); return m


def near_land():
    m, g = material('언덕흙'); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True)
    n = g.noise(P, 2.1, 6, .62); n2 = g.noise(P, 17, 5, .65)
    c = g.mixc(g.smooth(n, .35, .62), (.050, .098, .015), (.105, .138, .030)); c = g.mixc(g.smooth(n2, .48, .74) * .5, c, (.095, .068, .032))
    d = g.length((P - (0.75, -3.55, 0)) * (1 / 1.75, 1 / .78, 0)); wet = 1.0 - g.smooth(d + (n - .5) * .7, .62, 1.05)
    c = g.mixc(wet * .85, c, (.085, .060, .032))
    b = bump(g, n2 * (1.0 - wet * .72) + n * 2.0, g.smooth(wet, 0, 1, .7, .38), .035)                      # 젖은 흙은 매끈하고 어둡다. 금박처럼 번쩍이지 않게 거칠기를 남긴다
    finish(g, principled(g, c, g.smooth(wet, 0, 1, .9, .60), .24, b)); return m


def water(name='강물', scale=1.0, tint=(.030, .070, .075), rough=.045, amp=.35, lift=.06):
    m, g = material(name); P = g.n('ShaderNodeNewGeometry', out='Position', vec=True)
    tv = g.node('ShaderNodeValue'); tv.name = '물결시간'; dr = tv.outputs[0].driver_add('default_value').driver; dr.expression = 'frame/24.0'
    t = S(g, tv.outputs[0], False)
    q = P * (.55 / scale, 1.0 / scale, 0); 
    h = g.noise(q + g.combine(t * .05, t * -.12, 0), .55, 4, .6, w=t * .22) + g.noise(q, .10, 3, .5, w=t * .06) * 2.2
    b = bump(g, h, amp, .22 * scale)
    fr = g.n('ShaderNodeFresnel', {'IOR': 1.36, 'Normal': b}); gl = g.n('ShaderNodeBsdfGlossy', {'Color': (1, .97, .93), 'Roughness': rough, 'Normal': b})
    df = g.n('ShaderNodeBsdfDiffuse', {0: tint})
    finish(g, g.n('ShaderNodeMixShader', {0: g.clamp(fr * 1.15 + lift), 1: df, 2: gl})); return m
