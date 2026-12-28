import { lstatSync, readdirSync, statSync, type PathLike } from "node:fs";
import { join, relative, resolve } from "node:path";
import fg from "fast-glob";

/**
 * The files in `folder` that match `pattern`, as paths from it; none when the folder is not there. fast-glob reads a
 * backslash in the path of its folder as a slash and then finds nothing. So it gets the root of the disk as its
 * folder, and each path that it opens there is looked up in the real folder.
 */
export function findFiles(folder: string, pattern: string, ignore: string[] = []): string[] {
  const root = resolve("/");
  const real = (path: PathLike): string => join(folder, relative(root, String(path)));
  return fg.sync(pattern, {
    cwd: root,
    onlyFiles: true,
    suppressErrors: true,
    ignore,
    fs: {
      lstatSync: ((path: PathLike) => lstatSync(real(path))) as typeof lstatSync,
      statSync: ((path: PathLike) => statSync(real(path))) as typeof statSync,
      readdirSync: ((path: PathLike, options: { withFileTypes: true }) => readdirSync(real(path), options)) as typeof readdirSync,
    },
  });
}
