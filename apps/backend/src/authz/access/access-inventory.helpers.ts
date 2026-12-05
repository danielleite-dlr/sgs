import "reflect-metadata";
import * as fs from "node:fs";
import * as path from "node:path";
import { REQUIRED_ACCESS_KEY } from "../decorators/require-access.decorator";
import { REQUIRED_PERMISSIONS_KEY } from "../decorators/require-permission.decorator";

const RESOLVER_TYPE_METADATA = "graphql:resolver_type";
const RESOLVER_NAME_METADATA = "graphql:resolver_name";

/** Operação GraphQL (Query/Mutation) encontrada nos `*.resolver.ts`. */
export interface InventoryOp {
  file: string;
  method: string;
  operation: string;
  hasPermission: boolean;
  /** Permissões exigidas por @RequirePermission (método ou classe). */
  permissions: string[];
  access: string[] | undefined;
}

function listResolverFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listResolverFiles(full, out);
    else if (entry.name.endsWith(".resolver.ts")) out.push(full);
  }
  return out;
}

/** Lê todos os resolvers de `src/` e devolve as operações com seus metadados de acesso. */
export function collectOperations(): InventoryOp[] {
  const root = path.resolve(__dirname, "../../");
  const ops: InventoryOp[] = [];
  for (const file of listResolverFiles(root)) {
    const mod = require(file) as Record<string, unknown>;
    for (const exported of Object.values(mod)) {
      if (typeof exported !== "function" || !exported.prototype) continue;
      const proto = exported.prototype as Record<string, unknown>;
      const classPerm = Reflect.getMetadata(
        REQUIRED_PERMISSIONS_KEY,
        exported,
      ) as string[] | undefined;
      const classAccess = Reflect.getMetadata(REQUIRED_ACCESS_KEY, exported) as
        | string[]
        | undefined;
      for (const method of Object.getOwnPropertyNames(proto)) {
        const fn = proto[method];
        if (method === "constructor" || typeof fn !== "function") continue;
        const type = Reflect.getMetadata(RESOLVER_TYPE_METADATA, fn) as
          | string
          | undefined;
        if (type !== "Query" && type !== "Mutation") continue;
        const name =
          (Reflect.getMetadata(RESOLVER_NAME_METADATA, fn) as
            | string
            | undefined) || method;
        const perm = (Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, fn) ??
          classPerm) as string[] | undefined;
        const access = (Reflect.getMetadata(REQUIRED_ACCESS_KEY, fn) ??
          classAccess) as string[] | undefined;
        ops.push({
          file: path.relative(root, file),
          method,
          operation: name,
          hasPermission: !!perm,
          permissions: Array.isArray(perm) ? [...perm] : [],
          access,
        });
      }
    }
  }
  return ops;
}
