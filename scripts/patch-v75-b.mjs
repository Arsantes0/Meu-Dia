// Patch B: injeta o checklist nos 6 HTMLs, adiciona os estilos do onboarding/checklist
// e sobe a versão do Service Worker para v75.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const R = "/workspace/site/Gerente-de-tempo-main/";
const p = (f) => resolve(R, f);
let feitas = 0;

function patch(rel, edits) {
  const path = p(rel);
  let s = readFileSync(path, "utf8");
  for (const [oldS, newS] of edits) {
    const n = s.split(oldS).length - 1;
    if (n !== 1) throw new Error(`${rel}: âncora ${n === 0 ? "ausente" : `múltipla (${n})`}:\n${oldS.slice(0, 90)}`);
    s = s.replace(oldS, newS, 1);
  }
  writeFileSync(path, s, "utf8");
  feitas++;
  console.log("ok:", rel);
}

/* -------- injeção do checklist antes de </body> nos 6 HTMLs -------- */
for (const html of ["tarefas", "casa", "tempo", "leitura", "estudo", "dados"]) {
  patch(`public/${html}.html`, [[
    `</body>`,
    `<script type="module" src="/js/onboarding/checklist.js"></script>
</body>`]]);
}

/* -------- estilos do checklist/toast -------- */
patch("public/comum.css", [[
  `.data{color:var(--mute);font-size:.9rem;text-align:right}`,
  `.data{color:var(--mute);font-size:.9rem;text-align:right}

/* ---------- checklist de primeira vez ("Seu dia começa aqui") + celebração discreta ---------- */
.ob-card{margin:var(--e4) 0;padding:var(--e4);background:var(--card);border:1px solid var(--line);border-radius:var(--r-sm);box-shadow:var(--shadow-xs)}
.ob-card h3{margin:0 0 var(--e1);font-size:1rem}
.ob-card p{margin:0 0 var(--e2)}
.ob-passos{list-style:none;margin:var(--e2) 0;padding:0;display:grid;gap:var(--e2)}
.ob-passo{display:flex;align-items:center;gap:var(--e2);font-size:.92rem;line-height:1.4}
.ob-passo a{color:inherit;text-decoration:none;border-bottom:1px dotted var(--accent)}
.ob-bolinha{width:20px;height:20px;border-radius:50%;border:1.5px solid var(--field);display:inline-flex;align-items:center;justify-content:center;font-size:.75rem;color:var(--bg);flex:0 0 auto;background:transparent}
.ob-passo.feito .ob-bolinha{background:var(--ok);border-color:var(--ok);color:#fff}
.ob-passo.feito b{color:var(--mute)}
.ob-acoes{margin-top:var(--e3);display:flex;justify-content:flex-end}
.ob-feito h3{color:var(--ok)}
.ob-toast{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%) translateY(20px);opacity:0;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:10px 16px;font-size:.9rem;z-index:9999;pointer-events:none;transition:opacity .3s ease,transform .3s ease;max-width:min(92vw,520px);text-align:center;box-shadow:var(--shadow-md)}
.ob-toast.visivel{opacity:1;transform:translateX(-50%) translateY(0)}
@media (prefers-reduced-motion:reduce){.ob-toast{transition:none}}`]]);

/* -------- bump SW v74 -> v75 -------- */
patch("public/sw.js", [['const V = "v74";', 'const V = "v75";']]);

console.log(`\nPatches B aplicados: ${feitas} arquivos.`);
