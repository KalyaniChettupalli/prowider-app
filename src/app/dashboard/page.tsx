'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';

interface LeadItem {
  id: string;
  notificationStatus: string;
  failureReason: string | null;
  createdAt: string;
  lead: {
    id: string;
    customerName: string;
    mobileNumber: string;
    city: string;
    description: string;
    createdAt: string;
    service: { id: number; name: string };
  };
}

interface ProviderData {
  id: number;
  name: string;
  monthlyQuota: number;
  leadsReceived: number;
  isActive: boolean;
  services: { service: { id: number; name: string } }[];
  assignments: LeadItem[];
}

export default function DashboardPage() {
  const [providers, setProviders] = useState<ProviderData[]>([]);
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('ALL');
  const [pages, setPages] = useState<Record<number, number>>({});
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const PAGE_SIZE = 3;

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/providers', { cache: 'no-store' });
      const data = await res.json();
      if (data.providers) {
        setProviders(data.providers);
        setLastUpdated(new Date().toLocaleTimeString());
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 2500);
    return () => clearInterval(interval);
  }, [fetchDashboard]);

  return (
    <main className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Provider Dashboard (All 8 Providers)</h1>
            <p className="text-xs text-emerald-700 font-medium mt-1">
              ● Live Auto-Sync Active {lastUpdated && `(Last synced: ${lastUpdated})`}
            </p>
          </div>
          <div className="flex gap-3">
            <Link href="/request-service" className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">
              + New Customer Enquiry
            </Link>
            <Link href="/test-tools" className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-900">
              Test Tools
            </Link>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 mb-6 flex flex-wrap gap-4">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPages({}); }}
            placeholder="Search leads by customer name, mobile, city..."
            className="flex-1 min-w-[240px] rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
          />
          <select
            value={serviceFilter}
            onChange={(e) => { setServiceFilter(e.target.value); setPages({}); }}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white"
          >
            <option value="ALL">All Services</option>
            <option value="Service 1">Service 1</option>
            <option value="Service 2">Service 2</option>
            <option value="Service 3">Service 3</option>
          </select>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {providers.map((provider) => {
            const remaining = Math.max(0, provider.monthlyQuota - provider.leadsReceived);
            const filteredLeads = provider.assignments.filter((a) => {
              const matchesService = serviceFilter === 'ALL' || a.lead.service.name === serviceFilter;
              const q = search.toLowerCase();
              const matchesSearch = !q ||
                a.lead.customerName.toLowerCase().includes(q) ||
                a.lead.mobileNumber.includes(q) ||
                a.lead.city.toLowerCase().includes(q) ||
                a.lead.description.toLowerCase().includes(q);
              return matchesService && matchesSearch;
            });

            const currentPage = pages[provider.id] || 1;
            const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
            const paginatedLeads = filteredLeads.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

            return (
              <div key={provider.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{provider.name}</h2>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${provider.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                          {provider.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Services: {provider.services.map((s) => s.service.name).join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100 mb-4 text-center">
                    <div>
                      <span className="block text-xs text-slate-500">Monthly Quota</span>
                      <span className="text-base font-bold text-slate-900">{provider.monthlyQuota}</span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Leads Received</span>
                      <span className="text-base font-bold text-blue-600">{provider.leadsReceived}</span>
                    </div>
                    <div>
                      <span className="block text-xs text-slate-500">Remaining</span>
                      <span className={`text-base font-bold ${remaining === 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {remaining}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Received Leads ({filteredLeads.length})
                  </h3>

                  {paginatedLeads.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                      No leads found.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {paginatedLeads.map((item) => (
                        <div key={item.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 text-xs">
                          <div className="flex justify-between font-semibold text-slate-800">
                            <span>{item.lead.customerName} ({item.lead.mobileNumber})</span>
                            <span className="text-blue-700">{item.lead.service.name}</span>
                          </div>
                          <p className="text-slate-600 mt-1">
                            <strong>City:</strong> {item.lead.city} • {item.lead.description}
                          </p>
                          <div className="flex justify-between items-center mt-1.5 text-[11px] text-slate-400">
                            <span>{new Date(item.createdAt).toLocaleString()}</span>
                            <span className={item.notificationStatus === 'FAILED' ? 'text-rose-600 font-semibold' : 'text-emerald-600'}>
                              Email: {item.notificationStatus}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {totalPages > 1 && (
                  <div className="flex justify-between items-center mt-4 pt-3 border-t border-slate-100 text-xs">
                    <button
                      disabled={currentPage <= 1}
                      onClick={() => setPages({ ...pages, [provider.id]: currentPage - 1 })}
                      className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span className="text-slate-500">Page {currentPage} of {totalPages}</span>
                    <button
                      disabled={currentPage >= totalPages}
                      onClick={() => setPages({ ...pages, [provider.id]: currentPage + 1 })}
                      className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
