import type { Progress } from "@/features/planning/model";
import type { Turn } from "@/features/assistant/model";
import Dexie, { type Table } from "dexie";
import { workspace, type Workspace } from "@/features/workspace/model";
import type { Candidate, Entry, Source } from "@/features/ingestion/model";
import { hash } from "@/features/ingestion/parse";
class LocalDatabase extends Dexie {
  declare progress: Table<Progress, string>;
  declare turns: Table<Turn, string>;
  declare workspaces: Table<Workspace, string>;
  declare sources: Table<Source, string>;
  declare entries: Table<Entry, string>;
  constructor() {
    super("yearly");
    this.version(1).stores({ workspaces: "id,createdAt" });
    this.version(2).stores({
      sources: "id,workspaceId,&[workspaceId+digest]",
      entries: "id,workspaceId,sourceId,[workspaceId+fingerprint]",
    });
    this.version(3).stores({ turns: "id,workspaceId,*sourceIds" });
    this.version(4).stores({ progress: "id,workspaceId,*sourceIds" });
  }
}
const db = new LocalDatabase();
export const repository = {
  async list() {
    return workspace
      .array()
      .parse(await db.workspaces.orderBy("createdAt").reverse().toArray());
  },
  add(item: Workspace) {
    return db.workspaces.add(workspace.parse(item));
  },
  remove(id: string) {
    return db.transaction(
      "rw",
      [db.workspaces, db.sources, db.entries, db.turns, db.progress],
      async () => {
        await db.progress.where({ workspaceId: id }).delete();
        await db.turns.where({ workspaceId: id }).delete();
        await db.entries.where({ workspaceId: id }).delete();
        await db.sources.where({ workspaceId: id }).delete();
        await db.workspaces.delete(id);
      },
    );
  },
};

export const imports = {
  snapshot(workspaceId: string, preferDemo: boolean) {
    return db.transaction("r", db.sources, db.entries, async () => {
      const sources = await db.sources.where({ workspaceId }).toArray();
      const mixed = sources.some((s) => s.demo) && sources.some((s) => !s.demo);
      if (!mixed) {
        const entries = await db.entries.where({ workspaceId }).toArray();
        return { sources, entries };
      }

      // Keep both sets of source metadata for the switcher. Load only the
      // selected records, in the same read transaction as their metadata.
      const selected = sources.filter((s) => s.demo === preferDemo);
      const batches = await Promise.all(
        selected.map((s) => db.entries.where({ sourceId: s.id }).toArray()),
      );
      return { sources, entries: batches.flat() };
    });
  },
  list(workspaceId: string) {
    return db.sources.where({ workspaceId }).reverse().sortBy("createdAt");
  },
  preview(sourceId: string) {
    return db.entries.where({ sourceId }).limit(10).toArray();
  },
  remove(sourceId: string) {
    return db.transaction(
      "rw",
      db.sources,
      db.entries,
      db.turns,
      db.progress,
      async () => {
        await db.progress.where("sourceIds").equals(sourceId).delete();
        await db.turns.where("sourceIds").equals(sourceId).delete();
        await db.entries.where({ sourceId }).delete();
        await db.sources.delete(sourceId);
      },
    );
  },
  async save(
    source: Source,
    rows: Candidate[],
    policy: "review" | "skip" | "keep",
  ) {
    const { workspaceId, id: sourceId } = source;
    const entries: Entry[] = [];
    for (let i = 0; i < rows.length; i += 250) {
      entries.push(
        ...(await Promise.all(
          rows.slice(i, i + 250).map(async (row) => ({
            ...row,
            id: crypto.randomUUID(),
            workspaceId,
            sourceId,
            fingerprint: await hash(
              JSON.stringify({ ...row, location: undefined }),
            ),
          })),
        )),
      );
    }
    return db.transaction(
      "rw",
      db.workspaces,
      db.sources,
      db.entries,
      async () => {
        if (!(await db.workspaces.get(workspaceId)))
          throw Error("Workspace no longer exists.");
        if (
          await db.sources.where({ workspaceId, digest: source.digest }).count()
        )
          throw Error("File already imported.");
        const seen = new Set(
          (
            await db.entries
              .where("[workspaceId+fingerprint]")
              .between([workspaceId, ""], [workspaceId, "~"])
              .keys()
          ).map((key) => (Array.isArray(key) ? String(key[1]) : "")),
        );
        const unique = entries.filter((entry) => {
          if (seen.has(entry.fingerprint)) return false;
          seen.add(entry.fingerprint);
          return true;
        });
        const duplicates = entries.length - unique.length;
        if (duplicates && policy === "review") return { duplicates, saved: 0 };
        const selected = policy === "keep" ? entries : unique;
        if (!selected.length) throw Error("No new records to save.");
        await db.sources.add({ ...source, count: selected.length });
        await db.entries.bulkAdd(selected);
        return { duplicates, saved: selected.length };
      },
    );
  },
};

export const conversations = {
  list(workspaceId: string, demo: boolean) {
    return db.turns
      .where({ workspaceId })
      .filter((turn) => turn.demo === demo)
      .sortBy("createdAt");
  },
  clear(workspaceId: string, demo: boolean) {
    return db.turns
      .where({ workspaceId })
      .filter((turn) => turn.demo === demo)
      .delete();
  },
  append(turn: Omit<Turn, "id" | "createdAt">) {
    return db.transaction("rw", db.turns, db.sources, async () => {
      const sources = await db.sources
        .where({ workspaceId: turn.workspaceId })
        .filter((s) => s.demo === turn.demo)
        .primaryKeys();
      if (
        !sources.length ||
        sources.length !== turn.sourceIds.length ||
        sources.some((id) => !turn.sourceIds.includes(id))
      )
        throw Error("Sources changed");
      await db.turns.add({
        ...turn,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
      });
    });
  },
  decide(id: string, decision: "accepted" | "rejected") {
    return db.transaction("rw", db.turns, async () => {
      const turn = await db.turns.get(id);
      if (turn?.decision !== "pending") throw Error("Already reviewed");
      await db.turns.update(id, { decision });
    });
  },
};

export const reviews = {
  read(id: string) {
    return db.progress.get(id);
  },
  save(snapshot: Progress, demo: boolean) {
    return db.transaction("rw", db.sources, db.progress, async () => {
      const keys = await db.sources
        .where({ workspaceId: snapshot.workspaceId })
        .filter((s) => s.demo === demo)
        .primaryKeys();
      if (
        !keys.length ||
        snapshot.sourceIds.length !== keys.length ||
        keys.some((k) => !snapshot.sourceIds.includes(k))
      )
        throw Error("Dataset changed");
      await db.progress.put(snapshot);
    });
  },
  clear(id: string) {
    return db.progress.delete(id);
  },
};
