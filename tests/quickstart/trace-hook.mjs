import fs from "node:fs";
import { registerHooks, syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";

const { readFileSync, appendFileSync } = fs;
function trace(kind, path) {
  const name = path instanceof URL ? fileURLToPath(path) : path;
  if (typeof name === "string")
    appendFileSync(process.env.EBB_QUICKSTART_TRACE, `${kind} ${name.replaceAll("\\", "/")}\n`);
}

fs.readFileSync = function (...args) {
  trace("read", args[0]);
  return Reflect.apply(readFileSync, fs, args);
};
syncBuiltinESMExports();
registerHooks({
  load(url, context, next) {
    if (url.startsWith("file:")) trace("load", fileURLToPath(url));
    return next(url, context);
  },
});
