# web/index.html 한 파일로 묶는다.  실행: python3 web/build.py
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
t = (root/'web'/'template.html').read_text(encoding='utf-8')
t = t.replace('/*ENGINE*/', (root/'src'/'engine.js').read_text(encoding='utf-8'))
t = t.replace('/*UI*/', (root/'web'/'ui.js').read_text(encoding='utf-8'))
(root/'web'/'index.html').write_text(t, encoding='utf-8')
print('web/index.html', len(t))
