#!/usr/bin/env python3
"""Compara com o original extraído do zip enviado e monta o pacote final cumulativo."""
import hashlib, zipfile, shutil, os
from pathlib import Path

ROOT = Path("/workspace/site/Gerente-de-tempo-main")
ORIG_EXTRACT = Path("/workspace/_original_check")
ZIP_SRC = Path("/workspace/documents/Gerente-de-tempo-main (8).zip")
OUT_ZIP = Path("/workspace/meu-dia-v75-final.zip")

# 1) extrai o original limpo (na primeira vez)
if not ORIG_EXTRACT.exists():
    tmp = ROOT.parent / "_tmp_unzip_orig"
    if tmp.exists():
        shutil.rmtree(tmp)
    tmp.mkdir(parents=True)
    with zipfile.ZipFile(ZIP_SRC) as z:
        z.extractall(tmp)
    # a pasta dentro do zip tem nome "Gerente-de-tempo-main"; move para _original_check
    movido = False
    for child in tmp.iterdir():
        if child.is_dir() and child.name == "Gerente-de-tempo-main":
            shutil.move(str(child), str(ORIG_EXTRACT))
            movido = True
    if not movido:
        raise SystemExit("Não achei Gerente-de-tempo-main dentro do zip original.")
    shutil.rmtree(tmp)
else:
    print("usando extração original já existente:", ORIG_EXTRACT)

def sha(p: Path):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()

orig_files = {p.relative_to(ORIG_EXTRACT): p for p in ORIG_EXTRACT.rglob("*") if p.is_file()}
now_files = {p.relative_to(ROOT): p for p in ROOT.rglob("*") if p.is_file()}

changed, added, removed = [], [], []
for rel, f in sorted(now_files.items()):
    if str(rel).startswith(("dist/", ".git/", "node_modules/")):
        continue
    o = orig_files.get(rel)
    if o is None:
        added.append(rel)
    elif sha(o) != sha(f):
        changed.append(rel)
for rel in orig_files:
    if rel not in now_files and not str(rel).startswith(("dist/", ".git/", "node_modules/")):
        removed.append(rel)

print("== RESUMO DA COMPARAÇÃO ==")
print(f"arquivos no projeto atual : {len(now_files)}")
print(f"alterados vs original     : {len(changed)}")
print(f"novos                     : {len(added)}")
print(f"removidos                 : {len(removed)}")
for r in removed:
    print("   REMOVIDO:", r)

# 2) monta o zip apenas com alterados + novos (mantendo pastas)
with zipfile.ZipFile(OUT_ZIP, "w", zipfile.ZIP_DEFLATED) as z:
    for rel in sorted(changed + added):
        src = ROOT / rel
        z.write(src, arcname=f"Gerente-de-tempo-main/{rel}")
        print("   +" , rel)

# 3) valida
with zipfile.ZipFile(OUT_ZIP) as z:
    bad = z.testzip()
    assert bad is None, f"corrompido: {bad}"
    n = len(z.namelist())
print(f"\nOK zip válido: {OUT_ZIP} | {n} arquivos | {OUT_ZIP.stat().st_size:,} bytes")

(OUT_ZIP.with_suffix(".manifesto.txt")).write_text("\n".join(sorted(str(x) for x in changed + added)) + "\n", encoding="utf-8")
print("manifesto salvo em:", OUT_ZIP.with_suffix(".manifesto.txt"))
