'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function RequestServicePage() {
  const [services, setServices] = useState<any[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');
  const [serviceId, setServiceId] = useState(1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/services').then(r => r.json()).then(data => {
      const list = Array.isArray(data) ? data : data.services || [];
      setServices(list);
      if (list.length) setServiceId(list[0].id);
    }).catch(() => setServices([{id:1,name:'Service 1'},{id:2,name:'Service 2'},{id:3,name:'Service 3'}]));
  }, []);

  const handleSubmit = async (e: any) => {
    e.preventDefault(); setLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({customerName, mobileNumber, city, description, serviceId: Number(serviceId)})
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Failed to submit');
      else { setResult(data); setCustomerName(''); setMobileNumber(''); setCity(''); setDescription(''); }
    } catch { setError('Network error'); }
    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm border p-6">
        <div className="flex justify-between mb-6">
          <h1 className="text-2xl font-bold">Request a Service</h1>
          <Link href="/dashboard" className="text-blue-600 text-sm">Dashboard</Link>
        </div>
        {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded">{error}</div>}
        {result && <div className="mb-4 p-3 bg-emerald-50 text-emerald-800 rounded">Enquiry Submitted Successfully! Status: {result.status} {result.reason ? `- ${result.reason}` : ''} {result.assignedProviders ? `Providers: ${result.assignedProviders.join(', ')}` : ''}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input required value={customerName} onChange={e=>setCustomerName(e.target.value)} placeholder="Customer Name" className="w-full px-3 py-2 border rounded-lg" />
          <input required pattern="[0-9]{10}" value={mobileNumber} onChange={e=>setMobileNumber(e.target.value)} placeholder="10-digit Mobile Number" className="w-full px-3 py-2 border rounded-lg" />
          <input required value={city} onChange={e=>setCity(e.target.value)} placeholder="City" className="w-full px-3 py-2 border rounded-lg" />
          <select value={serviceId} onChange={e=>setServiceId(Number(e.target.value))} className="w-full px-3 py-2 border rounded-lg bg-white">
            {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <textarea required value={description} onChange={e=>setDescription(e.target.value)} placeholder="Description - What service do you need?" className="w-full px-3 py-2 border rounded-lg" rows={3} />
          <button disabled={loading} className="w-full py-2.5 bg-blue-600 text-white font-semibold rounded-lg">
            {loading ? 'Submitting...' : 'Submit Service Enquiry'}
          </button>
        </form>
      </div>
    </main>
  );
}
