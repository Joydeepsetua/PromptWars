import { useState } from "react";
import { ArrowRight, Orbit } from "lucide-react";
import { Button } from "@/components/ui/button";

const demo = { email: "demo@yearly.app", password: "Yearly2026" };

export function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState(false);

  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center gap-6 px-5 py-10">
      <div className="flex items-center justify-center gap-2 text-2xl font-semibold tracking-tight">
        <Orbit className="text-primary" size={30} /> Yearly
      </div>
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-xl sm:p-8">
        <h1 className="text-3xl">Sign in to Yearly</h1>
        <p className="mt-2 text-sm">Use the demo account to open your workspaces.</p>
        <div className="my-6 rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="eyebrow">Demo account</h2>
            <button
              type="button"
              className="text-primary underline underline-offset-4"
              onClick={() => {
                setEmail(demo.email);
                setPassword(demo.password);
                setInvalid(false);
              }}
            >
              Fill both
            </button>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted">Email</dt>
            <dd className="break-all font-mono">{demo.email}</dd>
            <dt className="text-muted">Password</dt>
            <dd className="font-mono">{demo.password}</dd>
          </dl>
        </div>
        <form
          className="grid gap-5"
          onChange={() => setInvalid(false)}
          onSubmit={(event) => {
            event.preventDefault();
            if (email.trim().toLowerCase() !== demo.email || password !== demo.password) {
              setInvalid(true);
              return;
            }
            onLogin();
          }}
        >
          <label>
            Email
            <input type="email" autoComplete="username" required value={email}
              onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label>
            Password
            <input type="password" autoComplete="current-password" required value={password}
              onChange={(event) => setPassword(event.target.value)} />
          </label>
          {invalid && <p role="alert">Use the demo email and password shown above.</p>}
          <Button type="submit">Sign in <ArrowRight size={17} /></Button>
        </form>
      </div>
      <p className="text-center text-sm">
        Anyone using this browser profile can access saved workspaces. Use sample data for the demo.
      </p>
    </main>
  );
}
