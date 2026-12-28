import { basename, dirname, relative, resolve } from "node:path";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { images } from "./mondwacht.ts";

const src = resolve(import.meta.dirname, "src");
const localPath = (file) => relative(src, file).replaceAll("\\", "/");
const fixture = (path) => /(^|\/)__(tests|stories)__\//.test(path);

function role(path) {
  if (fixture(path)) return "fixture";
  if (path.endsWith(".vue"))
    return basename(path).startsWith("Async") ? "async" : "sync";
  if (path === "app/main.ts") return "startup";
  if (path.startsWith("app/api/")) return "client";
  if (
    path === "app/characterAdapter.ts" ||
    path === "app/sessionAdapter.ts" ||
    path === "app/catalogueAdapter.ts"
  )
    return "adapter";
  if (/^features\/[^/]+\/index\.ts$/.test(path)) return "public";
  if (/^features\/[^/]+\/ui\.ts$/.test(path)) return "ui";
  if (!path.startsWith("features/")) return "helper";
  if (/^features\/[^/]+\/application\//.test(path)) return "application";
  if (/^features\/[^/]+\/ports\//.test(path)) return "port";
  if (/^features\/[^/]+\/composables\//.test(path)) return "composable";
  if (path.endsWith("SourceKey.ts")) return "key";
  if (path.endsWith("Query.ts")) return "query";
  if (path.endsWith("Mapper.ts")) return "mapper";
  if (path.endsWith("ViewModel.ts")) return "model";
  return "helper";
}

// Keep pure roles closed under imports. UI helpers may never lead to a query,
// port or calculation. Only a feature composable can bridge both sides.
const edges = {
  startup: ["sync", "ui", "adapter", "helper", "public"],
  adapter: ["client", "public"],
  client: ["client"],
  public: ["port", "mapper", "model"],
  ui: ["sync", "async", "key", "helper"],
  application: ["application", "port", "mapper", "model", "public"],
  mapper: ["model"],
  model: ["model"],
  port: ["port"],
  key: ["port"],
  query: ["port"],
  composable: ["composable", "query", "application", "port", "key", "model"],
  sync: ["sync", "helper", "model", "ui", "public"],
  async: ["sync", "helper", "model", "ui", "public", "composable"],
  helper: ["helper", "model"],
};
const frameworks = [
  "sync",
  "async",
  "helper",
  "startup",
  "composable",
  "query",
];
const isType = (node, specifier) =>
  node.importKind === "type" ||
  node.exportKind === "type" ||
  specifier.importKind === "type" ||
  specifier.exportKind === "type";
const symbolName = (node) => node.name ?? node.value;
const importedName = (s) => symbolName(s.imported ?? s.local);
const internalRoles = new Set(["application", "query", "composable", "port"]);
const named = (node, test) =>
  node.specifiers?.length > 0 &&
  node.specifiers.every(
    (s) => ["ImportSpecifier", "ExportSpecifier"].includes(s.type) && test(s),
  );
const onlyTypes = (node) => named(node, (s) => isType(node, s));

// Follow type assertions and namespace member accesses back to the imported binding.
function binding(node) {
  while (
    [
      "ChainExpression",
      "TSAsExpression",
      "TSSatisfiesExpression",
      "TSTypeAssertion",
      "TSNonNullExpression",
      "TSInstantiationExpression",
    ].includes(node?.type)
  )
    node = node.expression;
  if (node?.type === "MemberExpression") return binding(node.object);
  return node?.type === "Identifier" ? node : undefined;
}

// Check the declaration, not just the spelling of a local method or receiver.
function isDomProperty(type, name) {
  return (
    type
      .getProperty(name)
      ?.declarations?.some(
        (declaration) =>
          basename(declaration.getSourceFile().fileName) === "lib.dom.d.ts",
      ) || type.types?.some((part) => isDomProperty(part, name))
  );
}

function permits(from, to, node) {
  if (!edges[from]?.includes(to)) return false;
  if (
    node.type.startsWith("Export") &&
    from !== "public" &&
    from !== "ui" &&
    internalRoles.has(to)
  )
    return false;
  if (from === "public" || from === "ui") {
    if (node.type !== "ExportNamedDeclaration") return false;
    return named(node, (s) => {
      const name = s.exported.name;
      if (!name) return false;
      if (to === "model") return isType(node, s) && name.endsWith("ViewModel");
      if (to === "mapper")
        return !name.endsWith("ViewModel") && /^map[A-Z]/.test(name);
      if (to === "port")
        return isType(node, s)
          ? !name.endsWith("ViewModel")
          : name.endsWith("Error");
      if (to === "key")
        return name.endsWith("SourceKey") && /^[a-z]/.test(name);
      if (to === "async")
        return importedName(s) === "default" && name.startsWith("Async");
      if (to === "sync")
        return importedName(s) === "default" && /^[A-Z]/.test(name);
      if (to === "helper")
        return name === "createSheetI18n" && importedName(s) === name;
      return true;
    });
  }
  if (to === "public" && ["sync", "async"].includes(from))
    return named(
      node,
      (s) => isType(node, s) && importedName(s)?.endsWith("ViewModel"),
    );
  if (to === "ui" && from !== "startup")
    return named(
      node,
      (s) =>
        /^[A-Z]/.test(importedName(s)) && !importedName(s).startsWith("Async"),
    );
  if (from === "key" || (to === "model" && !["sync", "async"].includes(from)))
    return onlyTypes(node);
  return true;
}

function allowsCharacter(from, node) {
  if (node.type !== "ImportDeclaration") return false;
  if (from === "application") return named(node, () => true);
  if (!["mapper", "port", "adapter"].includes(from) || !onlyTypes(node))
    return false;
  return (
    from !== "mapper" ||
    named(
      node,
      (s) => !["CharacterInput", "CharacterResult"].includes(importedName(s)),
    )
  );
}

export function frontendRoles(options) {
  const resolver = createTypeScriptImportResolver(options);
  return {
    create(context) {
      const file = localPath(context.filename);
      const from = role(file);
      const report = (node, reason) =>
        context.report({
          node,
          message: "{{file}} ({{from}}) → {{target}}: {{reason}}",
          data: { file, from, target: node.source?.value ?? node.type, reason },
        });
      const entry = from === "public" || from === "ui";
      const operations = new Set();
      // Exports may precede their imports. Check local names after resolving all edges.
      const internalBindings = new Set();
      const aliases = new Map();
      const localExports = [];
      function isInternal(name) {
        const seen = new Set();
        while (aliases.has(name) && !seen.has(name)) {
          seen.add(name);
          name = aliases.get(name);
        }
        return internalBindings.has(name);
      }
      function keepLocal(node) {
        for (const specifier of node.specifiers ?? [])
          internalBindings.add(specifier.local.name);
      }
      function inspect(node) {
        const name = node.source?.value;
        if (typeof name !== "string") return;
        const deny = (reason) => report(node, reason);
        if (name === "@mira/character-mechanics") {
          if (from !== "fixture" && !allowsCharacter(from, node))
            return deny(
              "FE-903: import only the types or functions allowed for this role.",
            );
          if (from === "application")
            for (const specifier of node.specifiers)
              if (!isType(node, specifier))
                operations.add(specifier.local.name);
          return;
        }
        if (name.startsWith("@mira/") && !name.startsWith("@mira/compendium-"))
          return deny("Use the public character-mechanics package only.");
        const local =
          name.startsWith(".") ||
          name.startsWith("@/") ||
          name.startsWith("@mira/");
        const target = local && resolver.resolve(name, context.filename).path;
        const path = target && localPath(target);
        if (
          path &&
          !path.startsWith("../") &&
          !/\.(ts|vue)$/.test(path) &&
          path !== "app/theme.scss"
        )
          return deny("FE-5: local modules must be checked .ts or .vue files.");
        if (from === "fixture") {
          if (
            path &&
            !path.startsWith("../") &&
            dirname(file) !== dirname(path) &&
            !name.startsWith("@/")
          )
            deny("FE-401: use @/ across directories.");
          return;
        }
        if (name.startsWith("@mondwacht/")) {
          if (
            !images.some((i) => i.alias === name) ||
            node.type !== "ImportDeclaration" ||
            !["adapter", "sync", "async"].includes(from)
          )
            deny("FE-402: use static approved image imports.");
          return;
        }
        if (name === "@pinia/colada") {
          if (node.type === "ImportDeclaration") keepLocal(node);
          if (
            node.type.startsWith("Export") ||
            !["query", "composable", "startup"].includes(from)
          )
            deny("FE-9: queries and composables own server access.");
          return;
        }
        if (!local) {
          if (
            from === "key" &&
            name === "vue" &&
            named(
              node,
              (s) => isType(node, s) && importedName(s) === "InjectionKey",
            )
          )
            return;
          if (
            !frameworks.includes(from) ||
            !["vue", "vue-i18n", "reka-ui", "vue-router", "pinia"].includes(
              name,
            )
          )
            deny("FE-8: framework or external dependency is not allowed.");
          return;
        }
        if (!path) return;
        if (path.startsWith("../")) {
          if (
            path.startsWith("../../mechanics/") ||
            path.startsWith("../../examples/mondwacht/bilder/")
          )
            deny("Use the public package or approved image alias.");
          return; // Other repositories and compendium paths are checked by boundaries.
        }
        if (fixture(path)) return; // FE-5 is enforced by boundaries.
        if (dirname(file) !== dirname(path) && !name.startsWith("@/"))
          return deny("FE-401: use @/ across directories.");
        if (node.type === "ImportDeclaration" && internalRoles.has(role(path)))
          keepLocal(node);
        if (!permits(from, role(path), node))
          return deny(
            "Presentation boundary: forbidden dependency on " +
              role(path) +
              " (" +
              path +
              ").",
          );
      }
      return {
        ImportDeclaration: inspect,
        VariableDeclarator(node) {
          const source = binding(node.init);
          if (!source) return;
          const owner = node.parent.parent;
          if (!["ExportNamedDeclaration", "Program"].includes(owner.type))
            return;
          const names =
            node.id.type === "ObjectPattern"
              ? node.id.properties.map((p) => p.value ?? p.argument)
              : [node.id];
          for (const pattern of names) {
            const name =
              pattern.type === "AssignmentPattern" ? pattern.left : pattern;
            if (name.type !== "Identifier") continue;
            if (owner.type === "ExportNamedDeclaration")
              localExports.push(name);
            aliases.set(name.name, source.name);
          }
        },
        "Program:exit"() {
          for (const node of localExports)
            if (isInternal(node.name))
              report(node, "FE-9: do not re-export internal imports.");
        },
        // DOM properties can also expose a Window, even through aliases.
        "MemberExpression, ObjectPattern > Property"(node) {
          if (from === "client" || from === "fixture") return;
          const key = node.property ?? node.key;
          const name = node.computed
            ? context.sourceCode.parserServices.getTypeAtLocation(key).value
            : symbolName(key);
          if (
            ["defaultView", "contentWindow", "opener", "fetch"].includes(
              name,
            ) &&
            isDomProperty(
              context.sourceCode.parserServices.getTypeAtLocation(
                node.object ?? node.parent,
              ),
              name,
            )
          )
            report(node, "FE-9: keep browser window access in the API client.");
        },
        Identifier(node) {
          // Operations may be called but must never become values passed on to a component.
          if (
            !operations.has(node.name) ||
            node.parent.type === "ImportSpecifier"
          )
            return;
          if (
            node.parent.type === "CallExpression" &&
            node.parent.callee === node
          )
            return;
          report(
            node,
            "FE-903: call the calculation here instead of forwarding it.",
          );
        },
        ImportExpression: inspect,
        TSImportType: inspect,
        ExportAllDeclaration(node) {
          if (entry) report(node, "FE-4: name every public export.");
          else inspect(node);
        },
        ExportNamedDeclaration(node) {
          if (entry && !node.source)
            report(node, "FE-4: use direct named re-exports.");
          else if (!node.source)
            for (const specifier of node.specifiers)
              localExports.push(specifier.local);
          else inspect(node);
        },
        ExportDefaultDeclaration(node) {
          const source = binding(node.declaration);
          if (source) localExports.push(source);
          if (entry) report(node, "FE-4: use named exports.");
        },
      };
    },
  };
}
