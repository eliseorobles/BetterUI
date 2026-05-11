// Light JSX introspection — regex-based, no AST. Good enough to surface
// likely flow modules, exported screen components, and their prop signatures
// so bu-configurer can draft the config.

export function findExports(jsxSource) {
  const fnDecls = [];

  // function Name(params) { ... }
  for (const m of jsxSource.matchAll(/(?:^|\n)\s*function\s+([A-Z][A-Za-z0-9_]*)\s*\(([^)]*)\)/g)) {
    fnDecls.push({ name: m[1], paramSig: m[2].trim() });
  }

  // const Name = (params) => / const Name = singleArg =>
  for (const m of jsxSource.matchAll(/(?:^|\n)\s*(?:const|let)\s+([A-Z][A-Za-z0-9_]*)\s*=\s*(?:\(([^)]*)\)|([A-Za-z0-9_]+))\s*=>/g)) {
    fnDecls.push({ name: m[1], paramSig: (m[2] ?? m[3] ?? "").trim() });
  }

  // Object.assign(window, { Name1, Name2, ... })
  const registry = [];
  for (const m of jsxSource.matchAll(/Object\.assign\(\s*window\s*,\s*\{([\s\S]*?)\}\s*\)/g)) {
    const names = [...m[1].matchAll(/([A-Za-z_][A-Za-z0-9_]*)/g)].map((x) => x[1]);
    for (const n of names) if (!registry.includes(n)) registry.push(n);
  }

  return { fnDecls, registry };
}

export function findRouterCases(jsxSource) {
  return [...jsxSource.matchAll(/case\s+["']([^"']+)["']\s*:/g)].map((m) => m[1]);
}

export function findScreenCalls(jsxSource) {
  return [...jsxSource.matchAll(/<([A-Z][A-Za-z0-9_]*)([^/>]*)\/>/g)].map((m) => ({
    component: m[1],
    props: m[2].trim(),
  }));
}

export function inferPropTemplate(name, jsxSource) {
  const re = new RegExp(`<${name}\\b([^/>]*)/?>`, "g");
  const matches = [...jsxSource.matchAll(re)];
  if (matches.length === 0) return "";
  return matches.map((x) => x[1].trim()).sort((a, b) => b.length - a.length)[0];
}

export function componentToStep(name) {
  const stripped = name.replace(/^(Buyer|Host|Admin|App|Page|Screen)/, "");
  const slug = stripped
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return slug || name.toLowerCase();
}

export function summarizeFlow(jsxSource, { flowName = "flow" } = {}) {
  const { fnDecls, registry } = findExports(jsxSource);
  const routerCases = findRouterCases(jsxSource);

  const candidates = (registry.length ? registry : fnDecls.map((f) => f.name))
    .filter((n) => /^[A-Z]/.test(n))
    .filter((n) => !/^(App|PageShell|TopMenu|Sub[Nn]av|Topbar)$/.test(n));

  const screens = candidates.map((component) => {
    const step = componentToStep(component);
    const props = inferPropTemplate(component, jsxSource);
    return { step, component, props, label: humanLabel(step) };
  });

  return {
    flow: flowName,
    componentCount: candidates.length,
    routerCases,
    screens,
  };
}

function humanLabel(slug) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w[0]?.toUpperCase() + w.slice(1))
    .join(" ");
}
