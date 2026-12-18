"use client";

import { useEffect, useState } from "react";
import { Bell, Loader2, Send } from "lucide-react";
import { useRamis } from "@/lib/store";
import { timeAgo, toGhanaMsisdn } from "@/lib/format";
import { ARKESEL_LIB_SOURCE, SMS_ROUTE_SOURCE } from "@/lib/generated/snippets";
import { inputCls } from "../ui";
import { CodeBlock } from "./SetupPanel";

const KIND_LABEL = { new_order: "New order → Owner", out_for_delivery: "Out for delivery → Customer", test: "Test" } as const;
const STATUS_STYLE = { sent: "bg-emerald-100 text-emerald-800", simulated: "bg-amber-100 text-amber-800", failed: "bg-red-100 text-red-700" } as const;

export default function SmsPanel() {
  const { ownerPhone, ownerPhoneFromEnv, setOwnerPhone, smsLog, sendTestSms } = useRamis();
  const [phone, setPhone] = useState(ownerPhone);
  const [saved, setSaved] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  useEffect(() => setPhone(ownerPhone), [ownerPhone]);

  const valid = Boolean(toGhanaMsisdn(phone));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-6">
        <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
          <h2 className="flex items-center gap-2 font-semibold"><Bell className="h-4 w-4 text-amber-600" /> Owner alert phone</h2>
          <p className="mt-1 text-sm text-stone-500">Every new order sends an instant SMS to this number via Arkesel.</p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!valid) return setSaved("Enter a valid Ghana number, e.g. 0244123456");
              try {
                await setOwnerPhone(phone.trim());
                setSaved("Saved ✓");
              } catch (err) {
                setSaved(err instanceof Error ? err.message : "Could not save");
              }
            }}
          >
            <input className={inputCls} placeholder="024 412 3456" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={ownerPhoneFromEnv} />
            <button disabled={ownerPhoneFromEnv} className="rounded-xl bg-stone-900 px-4 text-sm font-semibold text-white disabled:opacity-50">Save</button>
          </form>
          {ownerPhoneFromEnv && <p className="mt-2 text-xs text-stone-500">Set by the RAMIS_OWNER_PHONE environment variable on Vercel.</p>}
          {saved && <p className="mt-2 text-xs text-stone-600">{saved}</p>}
          <button
            onClick={async () => {
              setTesting(true);
              await sendTestSms(phone);
              setTesting(false);
            }}
            disabled={!valid || testing}
            className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-stone-300 hover:bg-stone-50 disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send test SMS
          </button>
        </section>

        <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
          <h2 className="font-semibold">Live SMS log</h2>
          {smsLog.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">No SMS dispatched yet. Place a test order on the storefront to see an alert here.</p>
          ) : (
            <ul className="mt-3 max-h-[480px] space-y-3 overflow-y-auto pr-1">
              {smsLog.map((s) => (
                <li key={s.id} className="rounded-2xl bg-stone-50 p-3 text-sm ring-1 ring-stone-200">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-stone-700">{KIND_LABEL[s.kind] ?? s.kind}</span>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS_STYLE[s.status] ?? ""}`}>{s.status}</span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-stone-500">To {s.to} • {timeAgo(s.created_at)}</p>
                  <p className="mt-2 whitespace-pre-line text-stone-800">{s.message}</p>
                  {s.detail && <p className="mt-1 text-xs text-stone-400">{s.detail}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="min-w-0 space-y-4">
        <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200">
          <h2 className="font-semibold">Arkesel integration</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-stone-600">
            <li>Create an account at arkesel.com and register the sender ID <code className="rounded bg-stone-100 px-1">Ramis</code>.</li>
            <li>Copy your API key from Dashboard → SMS API.</li>
            <li>On Vercel add <code className="rounded bg-stone-100 px-1">ARKESEL_API_KEY</code>, <code className="rounded bg-stone-100 px-1">ARKESEL_SENDER_ID</code> and optionally <code className="rounded bg-stone-100 px-1">RAMIS_OWNER_PHONE</code>, then redeploy.</li>
          </ol>
          <p className="mt-2 text-xs text-stone-500">Until the key is set, messages show here as “simulated” so the whole flow can be tested.</p>
        </div>
        <CodeBlock title="src/app/api/sms/route.ts" code={SMS_ROUTE_SOURCE} />
        <CodeBlock title="src/lib/arkesel.ts" code={ARKESEL_LIB_SOURCE} />
      </section>
    </div>
  );
}
