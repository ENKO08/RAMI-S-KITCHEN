"use client";

import { useState } from "react";
import { Check, Cloud, Copy, Database, Loader2, Terminal, UploadCloud } from "lucide-react";
import { useRamis } from "@/lib/store";
import { SCHEMA_SQL } from "@/lib/generated/snippets";

export function CodeBlock({ title, code, maxH = "max-h-96" }: { title: string; code: string; maxH?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-2xl bg-stone-900 ring-1 ring-stone-800">
      <div className="flex items-center justify-between border-b border-stone-800 px-4 py-2">
        <span className="truncate font-mono text-xs text-stone-400">{title}</span>
        <button
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-stone-300 hover:bg-stone-800"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className={`${maxH} overflow-auto p-4 text-xs leading-relaxed text-stone-200`}><code>{code}</code></pre>
    </div>
  );
}

const ENV = `NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...           # server only
ARKESEL_API_KEY=...
ARKESEL_SENDER_ID=Ramis
RAMIS_OWNER_PHONE=0244123456
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY=pk_live_...
PAYSTACK_SECRET_KEY=sk_live_...            # server only; also signs the webhook

# Owner login: Supabase → Authentication → Users → Add user,
# then add that email to public.admins (see the SQL below).
# Paystack webhook URL: https://YOUR-SITE/api/paystack/webhook`;

const COMMANDS = `# 1. Install & run locally (works immediately on localStorage)
npm install
npm run dev                # http://localhost:3000

# 2. Connect Supabase
cp .env.example .env.local # fill in the values below
# Supabase → SQL Editor → paste supabase/schema.sql → Run

# 3. Deploy to Vercel
npm i -g vercel
vercel                     # link project (framework: Next.js, zero config)
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
vercel env add SUPABASE_SECRET_KEY
vercel env add PAYSTACK_SECRET_KEY
vercel env add ARKESEL_API_KEY
vercel env add RAMIS_OWNER_PHONE
vercel --prod`;

export default function SetupPanel() {
  const { mode, importLocalToSupabase } = useRamis();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Step Icon={Database} n={1} title="Create Supabase project" body="supabase.com → New project. Run the SQL below in the SQL Editor. It creates tables, RLS, Realtime and the ramis-products photo bucket." />
        <Step Icon={Terminal} n={2} title="Set environment variables" body="Copy .env.example to .env.local (local) and add the same keys in Vercel → Project → Settings → Environment Variables." />
        <Step Icon={Cloud} n={3} title="Deploy on Vercel" body="Import the Git repo on vercel.com or run `vercel --prod`. No build settings needed." />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-5 ring-1 ring-stone-200">
        <div>
          <p className="font-semibold">Status: {mode === "supabase" ? "Connected to Supabase" : "Offline preview (localStorage)"}</p>
          <p className="text-sm text-stone-500">
            {mode === "supabase"
              ? "Push the menu you built in preview mode (including uploaded photos) into Supabase."
              : "Everything you do now is saved in this browser. Once Supabase is connected you can push this menu up from here."}
          </p>
          {msg && <p className="mt-1 text-sm text-emerald-700">{msg}</p>}
        </div>
        <button
          disabled={mode !== "supabase" || busy}
          onClick={async () => {
            setBusy(true);
            setMsg(null);
            try {
              const n = await importLocalToSupabase();
              setMsg(`Imported ${n} items into Supabase ✓`);
            } catch (e) {
              setMsg(e instanceof Error ? e.message : "Import failed");
            }
            setBusy(false);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} Sync local menu → Supabase
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <CodeBlock title="Terminal — setup & deploy commands" code={COMMANDS} />
        <CodeBlock title=".env.local / Vercel environment variables" code={ENV} />
      </div>
      <CodeBlock title="supabase/schema.sql — paste into Supabase SQL Editor" code={SCHEMA_SQL} maxH="max-h-[560px]" />
    </div>
  );
}

function Step({ Icon, n, title, body }: { Icon: typeof Database; n: number; title: string; body: string }) {
  return (
    <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white"><Icon className="h-4 w-4" /></span>
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">Step {n}</span>
      </div>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mt-1 text-sm text-stone-600">{body}</p>
    </div>
  );
}
