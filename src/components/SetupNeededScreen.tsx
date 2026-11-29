import React from 'react';
import { AlertTriangle, Key, Terminal, Globe } from 'lucide-react';

interface SetupNeededScreenProps {
  missingVars: string[];
}

export const SetupNeededScreen: React.FC<SetupNeededScreenProps> = ({ missingVars }) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">SpendWise Setup Needed</h1>
            <p className="text-xs text-slate-400">Supabase environment variables are missing or not configured.</p>
          </div>
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-sm">
          <p className="text-slate-300 font-medium">Missing required environment variable(s):</p>
          <ul className="space-y-1.5 font-mono text-xs text-rose-400">
            {missingVars.map((v) => (
              <li key={v} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                <span>{v}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 text-xs text-slate-300">
          <div className="flex items-start gap-2.5">
            <Terminal className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-white">Local Development:</span> Open your project root folder, open <code className="text-emerald-300 bg-slate-950 px-1 py-0.5 rounded">.env.local</code>, and add your Supabase project URL and publishable key.
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Globe className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-white">Vercel Deployment:</span> Add these environment variables in your Vercel Project Settings &gt; Environment Variables.
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-500 text-center">
          Never expose secret or service_role keys in client code or VITE_ variables.
        </div>
      </div>
    </div>
  );
};
