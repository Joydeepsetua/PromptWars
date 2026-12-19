import Dexie, { type Table } from "dexie";
import { workspace, type Workspace } from "@/features/workspace/model";
class LocalDatabase extends Dexie {
  declare workspaces: Table<Workspace, string>;
  constructor() {
    super("yearly");
    this.version(1).stores({ workspaces: "id,createdAt" });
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
    return db.workspaces.delete(id);
  },
};
