import { type ToolSet } from 'ai'
import { makeFsTools } from './fsTools.js'
import { imagesForModel } from './vision.js'
import { sharedDir } from '../../config/paths.js'
import { agentSpaceId } from '../../brain/boxes.js'
import { fileAuthorOf, recordFileCreated } from '../../brain/files.js'
import { logger } from '../../lib/logger.js'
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

// A file a coworker writes into the shared folder is filed in the Brain as its own (its routine's,
// in a routine), under its Box.
// The write already landed, so a filing that fails is logged rather than reported as a failed call.
export function sharedTools(ctx: RunContext): ToolSet {
    const onWrite = (path: string) =>
        agentSpaceId(ctx.agent.id)
            .then(spaceId => recordFileCreated(path, fileAuthorOf(ctx.agent.config.name, ctx.routine), spaceId))
            .catch(err => logger.warn({ err, path }, 'shared file not filed in the brain'))
    const tools = makeFsTools({
        prefix: 'shared',
        label: 'shared space every coworker can read and write (paths are relative to it; a leading "shared/" names the same place)',
        rootDir: sharedDir(),
        onWrite,
        images: imagesForModel(ctx),
    })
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
