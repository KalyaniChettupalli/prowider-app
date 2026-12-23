'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

interface DashboardState {
  providers: any;
  pendingLeads: any;
  failedNotifications: any;
  paymentEvents: any;
}

export default function TestToolsPage() {
  const [secret, setSecret] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [logs, setLogs] = useState<string[]>(new Array<string>());
  const [busy, setBusy] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState(1);
  const [lastEventId, setLastEventId] = useState('');
  const [data, setData] = useState<DashboardState>({
    providers: new Array(),
    pendingLeads: new Array(),
    failedNotifications: new Array(),
    paymentEvents: new Array(),
  });

  const addLog = (msg: string) => {
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 19)]);
  };

  const refreshData = useCallback(async () => {
    const res = await fetch('/api/providers', { cache: 'no-store' });
    const json = await res.json();
    setData(json);
  }, []);

  useEffect(() => {
    if (unlocked) refreshData();
  }, [unlocked, refreshData]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (secret === (process.env.NEXT_PUBLIC_TEST_SECRET || 'admin_test_123')) {
      setUnlocked(true);
    } else {
      alert('Invalid Admin Secret! Hint: admin_test_123');
    }
  };

  const generateLeads = async (count: number, failNotif = false) => {
    setBusy(true);
    addLog(`Generating ${count} simultaneous lead(s)...`);
    const batchId = Date.now();
    const cities = new Array('Hyderabad', 'Bangalore', 'Chennai', 'Mumbai');
    const promises = Array.from({ length: count }).map((_, idx) => {
      const serviceId = (idx % 3) + 1;
      return fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: `Test User ${idx + 1}`,
          mobileNumber: `98${String((batchId + idx) % 100000000).padStart(8, '0')}`,
          city: cities[idx % 4],
          serviceId,
          description: `Automated concurrency test lead #${idx + 1}`,
          simulateNotificationFail: failNotif,
        }),
      }).then((r) => r.json());
    });

    const results = await Promise.all(promises);
    const allocated = results.filter((r) => r.status === 'ALLOCATED').length;
    const pending = results.filter((r) => r.status === 'PENDING').length;
    const errors = results.filter((r) => r.error).length;
    addLog(`Result: ${allocated} Allocated, ${pending} Pending, ${errors} Rejected.`);
    await refreshData();
    setBusy(false);
  };

  const initiateAndTriggerWebhook = async (mode: 'SUCCESS' | 'FAILED' | 'DUPLICATE' | 'INVALID_SIG') => {
    setBusy(true);
    try {
      let eventId = lastEventId;

      if (mode !== 'DUPLICATE' || !eventId) {
        const subRes = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ providerId: selectedProvider }),
        });
        const subData = await subRes.json();
        eventId = subData.payment.eventId;
        setLastEventId(eventId);
        addLog(`Created PENDING subscription for Provider ${selectedProvider} (Event: ${eventId})`);
      }

      const payload = {
        eventId,
        providerId: selectedProvider,
        status: mode === 'FAILED' ? 'FAILED' : 'SUCCESS',
      };

      const signRes = await fetch('/api/test-tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-secret': secret },
        body: JSON.stringify({ action: 'SIGN_PAYLOAD', payload }),
      });
      const { signature, raw } = await signRes.json();

      const whRes = await fetch('/api/webhook/payment-success', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-webhook-signature': mode === 'INVALID_SIG' ? 'tampered_invalid_signature_999' : signature,
        },
        body: raw,
      });
      const whData = await whRes.json();
      addLog(`Webhook (${mode}) -> HTTP ${whRes.status}: ${whData.message || whData.error}`);
      await refreshData();
    } finally {
      setBusy(false);
    }
  };

  const runAdminAction = async (action: string, extra = {}) => {
    setBusy(true);
    const res = await fetch('/api/test-tools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-secret': secret },
      body: JSON.stringify({ action, ...extra }),
    });
    const json = await res.json();
    addLog(json.message || json.error);
    await refreshData();
    setBusy(false);
  };
  if (!unlocked) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form onSubmit={handleUnlock} className="bg-white p-8 rounded-2xl max-w-sm w-full shadow-lg">
          <h1 className="text-xl font-bold text-slate-900 mb-2">Protected Test Tools</h1>
          <p className="text-xs text-slate-500 mb-4">
            Enter admin secret key to unlock simulation controls. (Default: <code>admin_test_123</code>)
          </p>
          <input
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="Enter admin secret..."
            className="w-full border border-slate-300 rounded-lg px-3.5 py-2.5 text-slate-900 mb-4"
          />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-semibold">
            Unlock Test Panel
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-slate-900">Prowider Testing & Reliability Panel</h1>
          <div className="flex gap-3">
            <Link href="/dashboard" className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm">
              View Dashboard
            </Link>
            <button
              onClick={() => runAdminAction('RESET_DEMO')}
              className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium"
            >
              Reset All Data
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="font-bold text-slate-900">1. Lead & Concurrency Load Tests</h2>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} onClick={() => generateLeads(1)} className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                Generate 1 Lead
              </button>
              <button disabled={busy} onClick={() => generateLeads(10)} className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold">
                Generate 10 Simultaneous Leads
              </button>
              <button disabled={busy} onClick={() => generateLeads(20)} className="px-3.5 py-2 rounded-lg bg-purple-600 text-white text-xs font-semibold">
                Generate 20 Simultaneous Leads
              </button>
              <button disabled={busy} onClick={() => generateLeads(1, true)} className="px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold">
                Lead with Email Failure
              </button>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
            <h2 className="font-bold text-slate-900">2. Subscription & Webhook Security</h2>
            <div className="flex items-center gap-2 mb-2">
              <label className="text-xs font-medium text-slate-600">Target Provider:</label>
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(Number(e.target.value))}
                className="border border-slate-300 rounded px-2 py-1 text-xs text-slate-900"
              >
                {data.providers.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Used: {p.leadsReceived}/{p.monthlyQuota})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy} onClick={() => initiateAndTriggerWebhook('SUCCESS')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">
                Simulate Payment Success
              </button>
              <button disabled={busy} onClick={() => initiateAndTriggerWebhook('FAILED')} className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold">
                Simulate Failed Payment
              </button>
              <button disabled={busy} onClick={() => initiateAndTriggerWebhook('DUPLICATE')} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold">
                Trigger Duplicate Webhook
              </button>
              <button disabled={busy} onClick={() => initiateAndTriggerWebhook('INVALID_SIG')} className="px-3 py-2 rounded-lg bg-slate-700 text-white text-xs font-semibold">
                Test Invalid Signature
              </button>
            </div>
          </div>
        </div>

        <div className="bg-slate-900 text-emerald-400 p-4 rounded-xl font-mono text-xs h-36 overflow-y-auto">
          {logs.length === 0 ? 'Ready. Click any test button above to view execution results...' : logs.map((l, i) => <div key={i}>{l}</div>)}
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200">
          <h2 className="font-bold text-slate-900 mb-3">3. Provider Quotas & Status Control</h2>
          <div className="grid sm:grid-cols-4 gap-3">
            {data.providers.map((p: any) => (
              <div key={p.id} className="p-3 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <div>
                  <p className="font-bold text-slate-900">{p.name}</p>
                  <p className="text-slate-500">Quota: {p.leadsReceived}/{p.monthlyQuota}</p>
                </div>
                <button
                  onClick={() => runAdminAction('TOGGLE_PROVIDER', { providerId: p.id })}
                  className={`px-2.5 py-1 rounded font-semibold ${
                    p.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {p.isActive ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <h2 className="font-bold text-slate-900 mb-3">Pending Lead Allocations ({data.pendingLeads.length})</h2>
            {data.pendingLeads.length === 0 ? (
              <p className="text-xs text-slate-400">No pending leads.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {data.pendingLeads.map((l: any) => (
                  <div key={l.id} className="p-2.5 rounded bg-amber-50 border border-amber-200">
                    <p className="font-semibold text-amber-900">{l.customerName} ({l.service.name})</p>
                    <p className="text-amber-700">{l.pendingReason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-bold text-slate-900">Failed Notifications ({data.failedNotifications.length})</h2>
              {data.failedNotifications.length > 0 && (
                <button
                  onClick={() => runAdminAction('RETRY_NOTIFICATIONS')}
                  className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-semibold"
                >
                  Retry All Failed
                </button>
              )}
            </div>
            {data.failedNotifications.length === 0 ? (
              <p className="text-xs text-slate-400">All notifications delivered.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {data.failedNotifications.map((f: any) => (
                  <div key={f.id} className="p-2.5 rounded bg-rose-50 border border-rose-200">
                    <p className="font-semibold text-rose-900">{f.provider.name} ← Lead: {f.lead.customerName}</p>
                    <p className="text-rose-700">{f.failureReason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
