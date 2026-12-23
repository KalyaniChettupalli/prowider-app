import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
        <span className="inline-block px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full mb-4">
          Book My Packers • Technical Assessment
        </span>
        <h1 className="text-3xl font-bold text-slate-900 mb-3">
          Prowider – Lead Generation & Automatic Distribution System
        </h1>
        <p className="text-slate-600 mb-8">
          Automated 3-provider lead routing with PostgreSQL row-level locking, duplicate prevention, real-time dashboard updates, and HMAC-secured payment webhooks.
        </p>
        <div className="grid sm:grid-cols-3 gap-4">
          <Link
            href="/request-service"
            className="p-4 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
          >
            Customer Enquiry Form
            <span className="block text-xs font-normal text-blue-100 mt-1">/request-service</span>
          </Link>
          <Link
            href="/dashboard"
            className="p-4 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800 transition"
          >
            Provider Dashboard
            <span className="block text-xs font-normal text-slate-300 mt-1">/dashboard (Live)</span>
          </Link>
          <Link
            href="/test-tools"
            className="p-4 rounded-xl border-2 border-slate-300 text-slate-800 font-semibold hover:bg-slate-100 transition"
          >
            Admin Test Tools
            <span className="block text-xs font-normal text-slate-500 mt-1">/test-tools</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
