import json, numpy as np, sys
sys.argv = sys.argv[:1]
exec(open('/home/claude/work7/bench/scripts/acoustic.py').read().split("for thr in (-30, -40):")[0])
print('نهايات قبل وقف (المجوّد): ملف كلمة | الحقيقة | المتنبأ | انقطاع −30dB | انقطاع −40dB')
for r in M:
    if r['last'] and r['rid'] != 'minshawi-luqman':
        o3 = offset(r['rid'], r['key'], r['te'], thr=-30); o4 = offset(r['rid'], r['key'], r['te'], thr=-40)
        if abs(r['ee']) > 0.25: print('  ', r['key'], r['w'], '| %.2f | %.2f | %s | %s' % (r['te'], r['pe'], o3, o4))
print('بدايات بعد وقف: ملف كلمة | الحقيقة | المتنبأ | بدء −30dB')
for r in M:
    if r['first'] and r['rid'] != 'minshawi-luqman':
        o3 = onset(r['rid'], r['key'], r['ts'], thr=-30)
        print('  ', r['key'], r['w'], '| %.2f | %.2f | %s | pred-onset %+.2f' % (r['ts'], r['ps'], o3, r['ps'] - o3 if o3 else float('nan')))
