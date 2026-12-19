import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createWorkspace, type Workspace } from "./model";
import { repository } from "@/lib/storage/workspaces";
export function CreateDialog({
  dialog,
  onCreated,
}: {
  dialog: React.RefObject<HTMLDialogElement | null>;
  onCreated: (item: Workspace) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="create-title"
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={() => setError("")}
    >
      <form
        className="grid gap-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fields = new FormData(form);
          const name = fields.get("name");
          if (typeof name !== "string" || !name.trim()) {
            setError("Enter a workspace name.");
            return;
          }
          setBusy(true);
          try {
            const item = createWorkspace({
              name,
              kind: fields.get("kind"),
              year: Number(fields.get("year")),
            });
            await repository.add(item);
            form.reset();
            dialog.current?.close();
            onCreated(item);
          } catch {
            setError(
              "Couldn’t save this workspace. Check browser storage and try again.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex items-center justify-between">
          <h2 id="create-title">New workspace</h2>
          <Button
            disabled={busy}
            variant="secondary"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X size={16} />
          </Button>
        </div>
        <label>
          Workspace name
          <input
            name="name"
            required
            maxLength={80}
            placeholder="My year in review"
          />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label>
            Year
            <input
              name="year"
              type="number"
              required
              min={1900}
              max={2100}
              defaultValue={new Date().getFullYear()}
            />
          </label>
          <label>
            Review for
            <select name="kind">
              <option>Personal</option>
              <option>Team</option>
            </select>
          </label>
        </div>
        <p>
          Saved in this browser. Clearing site data will erase your workspace.
        </p>
        {error && <div role="alert">{error}</div>}
        <Button disabled={busy} type="submit">
          {busy ? "Saving…" : "Create workspace"}
        </Button>
      </form>
    </dialog>
  );
}
