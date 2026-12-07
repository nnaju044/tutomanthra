import { useState } from 'react';
import { useAuth } from '../context/authContextDef.js';
import PageHeader from '../components/common/PageHeader.jsx';

export default function SettingsPage() {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);

  const handleCopyEndpoint = (text) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Studio Settings"
        description="Active environment variables, security policies, and service status."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Administrator Profile Card */}
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-[#FFBE91] text-[#292929] flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-xl">
                shield_person
              </span>
            </div>
            <div>
              <h3 className="font-bold text-[#292929] text-sm">
                Authenticated Session
              </h3>
              <p className="text-xs text-gray-500">Active role and identity</p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-gray-50">
              <span className="text-gray-500 font-medium">
                Administrator Name:
              </span>
              <span className="font-bold text-[#292929]">
                {user?.name || 'Administrator'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-gray-50">
              <span className="text-gray-500 font-medium">Email Account:</span>
              <span className="font-mono text-gray-700">
                {user?.email || 'admin@tutomanthra.org'}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-gray-50">
              <span className="text-gray-500 font-medium">Access Role:</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase text-[10px]">
                {user?.role || 'admin'}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-gray-500 font-medium">Account Status:</span>
              <span className="font-bold text-emerald-700">
                Active & Verified
              </span>
            </div>
          </div>
        </div>

        {/* Security & Transport Configuration */}
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-gray-100">
            <div className="w-10 h-10 rounded-xl bg-[#CFEBFF] text-[#292929] flex items-center justify-center font-bold">
              <span className="material-symbols-outlined text-xl">
                security
              </span>
            </div>
            <div>
              <h3 className="font-bold text-[#292929] text-sm">
                Security & Transport
              </h3>
              <p className="text-xs text-gray-500">
                CSRF, CORS, and token policy
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-gray-50">
              <span className="text-gray-500 font-medium">
                Authentication Token:
              </span>
              <span className="font-medium text-gray-700">
                HTTP-Only SameSite Cookie
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-gray-50">
              <span className="text-gray-500 font-medium">
                CSRF Protection:
              </span>
              <span className="font-medium text-gray-700">
                Strict Origin + X-Requested-With
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-gray-50">
              <span className="text-gray-500 font-medium">
                API Base Gateway:
              </span>
              <span className="font-mono text-gray-700">/api/v1</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-gray-500 font-medium">
                Live Socket Engine:
              </span>
              <span className="font-medium text-emerald-700">
                Socket.IO 4.x Active
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Backend API Endpoints Reference */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-[#292929] text-sm">
              API Gateway Configuration
            </h3>
            <p className="text-xs text-gray-500">
              Live backend services registered on server port 5001
            </p>
          </div>
          {copied && (
            <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
              <span className="material-symbols-outlined text-sm">check</span>
              <span>Copied!</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { label: 'Boards API', path: '/api/v1/admin/boards' },
            { label: 'Classes API', path: '/api/v1/admin/classes' },
            { label: 'Subjects API', path: '/api/v1/admin/subjects' },
            { label: 'Chapters API', path: '/api/v1/admin/chapters' },
            { label: 'Sessions API', path: '/api/v1/admin/sessions' },
            { label: 'Games API', path: '/api/v1/admin/games' },
            { label: 'Teachers API', path: '/api/v1/admin/teachers' },
            { label: 'Live Classrooms', path: '/api/v1/classrooms' },
            { label: 'Health Status', path: '/api/v1/health' },
          ].map((item) => (
            <div
              key={item.path}
              onClick={() => handleCopyEndpoint(item.path)}
              className="p-3 rounded-xl bg-gray-50 hover:bg-[#FFFCE1] border border-gray-200 transition-colors cursor-pointer group flex items-center justify-between"
            >
              <div>
                <div className="font-bold text-[#292929]">{item.label}</div>
                <div className="font-mono text-[11px] text-gray-500 mt-0.5">
                  {item.path}
                </div>
              </div>
              <span className="material-symbols-outlined text-gray-400 group-hover:text-[#292929] text-base">
                content_copy
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
