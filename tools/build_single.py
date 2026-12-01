# 여러 파일 → dmz-explorer.html 한 파일로 묶기 + 검증 (만든 이: 민석쌤)
# 사용법: 저장소 폴더에서  python tools/build_single.py
# · index.html이 불러오는 모든 js/css를 그대로 넣고, js·css 안의 assets/ 그림 경로를 data URL로 바꿔요.
# · 끝나면 자동으로 검증해요: 빠진 스크립트·그림이 있으면 오류로 멈춰요 (예전 파일을 손으로 넣지 않아도 돼요).
import re, base64, os, sys, hashlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + os.sep
OUT = sys.argv[1] if len(sys.argv) > 1 else R + 'dmz-explorer.html'
html = open(R + 'index.html', encoding='utf-8').read()
scripts = re.findall(r'<script src="(js/[^"]+)"></script>', html)
MIME = {'webp': 'image/webp', 'jpg': 'image/jpeg', 'png': 'image/png'}
assets = []
for d, _, fl in os.walk(R + 'assets'):
    for f in fl:
        if f.split('.')[-1] in MIME: assets.append(os.path.relpath(os.path.join(d, f), R).replace(os.sep, '/'))
assets.sort(key=len, reverse=True)   # 긴 경로부터 바꿔 겹침 방지
def inline_assets(t):
    for rel in assets:
        if rel in t: t = t.replace(rel, 'data:%s;base64,%s' % (MIME[rel.split('.')[-1]], base64.b64encode(open(R + rel, 'rb').read()).decode()))
    return t
html = html.replace('<link rel="stylesheet" href="css/style.css">', '<style>\n' + open(R + 'css/style.css', encoding='utf-8').read() + '\n</style>')
html = re.sub(r'<script src="(js/[^"]+)"></script>', lambda m: '<script>\n/* ' + m.group(1) + ' */\n' + open(R + m.group(1), encoding='utf-8').read().replace('</script', '<\\/script') + '\n</script>', html)
html = inline_assets(html)
open(OUT, 'w', encoding='utf-8').write(html)
# ---------- 검증 ----------
bad = []
for s in scripts:
    src = inline_assets(open(R + s, encoding='utf-8').read().replace('</script', '<\\/script'))
    if src not in html: bad.append('스크립트가 빠졌거나 다름: ' + s)
left = sorted(set(re.findall(r'assets/[\w\-/]+\.(?:webp|jpg|png)', html)))
def only_in_comment(a):
    for s in scripts + ['css/style.css']:
        for line in open(R + s, encoding='utf-8'):
            if a in line:
                st = line.strip()
                if not (st.startswith(('//', '/*', '*')) or '예:' in st): return False
    return True
warn = []
for a in left: (warn if only_in_comment(a) else bad).append(a)
for a in warn: print('  ⚠️ 주석 속 예시 경로(동작에 영향 없음):', a)
bad = [b if b.startswith(('스크립트', '외부')) else '그림 경로가 남아 있음(파일 없음?): ' + b for b in bad]
if '<script src=' in html: bad.append('외부 js 파일 참조가 남아 있음')
print(OUT, len(html) // 1024, 'KB ·', len(scripts), '개 스크립트 ·', len(assets), '개 그림')
for s in scripts: print('  ✓', s, hashlib.md5(open(R + s, 'rb').read()).hexdigest()[:8])
if bad:
    print('❌ 검증 실패'); [print('  -', b) for b in bad]; sys.exit(1)
print('✅ 검증 통과: index.html이 불러오는 모든 파일이 한 파일 버전에 들어 있어요')
