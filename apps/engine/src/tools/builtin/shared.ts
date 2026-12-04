import { type ToolSet } from 'ai'
import { makeFsTools } from './fsTools.js'
import { sharedDir } from '../../config/paths.js'
import type { RunContext } from '../../runtime/context.js'

// Coworkers, skills and the Files tab call this space "shared", so a model often writes
// `shared/RULEBOOK.md` for the file at its root. Taken literally, that path reads and writes a
// `shared/` folder nested inside the space, and the same file name then lives in two places
// (Ring.io, 2026-12-04: edits went to the root, the skills read the nested copy). A leading
// `shared/` always means the space itself.
export function withinSharedSpace(path: string): string {
    const stripped = path.replace(/^(\.\/)?shared(\/+|$)/, '')
    return stripped === '' ? '.' : stripped
}

export function sharedTools(_ctx: RunContext): ToolSet {
    const tools = makeFsTools({ prefix: 'shared', label: 'shared space every coworker can read and write (paths are relative to it; a leading "shared/" names the same place)', rootDir: sharedDir() })
    return Object.fromEntries(
        Object.entries(tools).map(([name, t]) => [
            name,
            t.execute
                ? {
                      ...t,
                      execute: (input: Record<string, unknown>, options: Parameters<NonNullable<typeof t.execute>>[1]) =>
                          t.execute!(typeof input.path === 'string' ? { ...input, path: withinSharedSpace(input.path) } : input, options),
                  }
                : t,
        ]),
    )
}
