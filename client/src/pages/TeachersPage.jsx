import { useState, useEffect } from 'react';
import { apiRequest } from '../services/api.js';
import PageHeader from '../components/common/PageHeader.jsx';
import StatusBadge from '../components/common/StatusBadge.jsx';
import LoadingState from '../components/common/LoadingState.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Modal from '../components/common/Modal.jsx';

export default function TeachersPage() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modal & Form State for Create Teacher
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showCreatePassword, setShowCreatePassword] = useState(false);

  // Password Reset Modal State
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [teacherToReset, setTeacherToReset] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState(null);
  const [showResetPassword, setShowResetPassword] = useState(false);

  const fetchTeachers = async () => {
    try {
      setLoading(true);
      setError(null);
      let query = `?limit=100`;
      if (search.trim())
        query += `&search=${encodeURIComponent(search.trim())}`;
      if (statusFilter !== 'all') query += `&status=${statusFilter}`;

      const res = await apiRequest(`/admin/teachers${query}`);
      setTeachers(res?.data?.teachers || []);
    } catch (err) {
      setError(err.message || 'Failed to load teachers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTeachers();
  };

  const handleOpenCreate = () => {
    setFormData({
      name: '',
      email: '',
      password: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmitCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      await apiRequest('/admin/teachers', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        }),
      });

      setModalOpen(false);
      await fetchTeachers();
    } catch (err) {
      setFormError(err.message || 'Failed to create teacher account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (teacher) => {
    try {
      const teacherId = teacher.id || teacher._id;
      await apiRequest(`/admin/teachers/${teacherId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !teacher.isActive }),
      });
      await fetchTeachers();
    } catch (err) {
      alert(`Could not update teacher status: ${err.message}`);
    }
  };

  const handleOpenReset = (teacher) => {
    setTeacherToReset(teacher);
    setNewPassword('');
    setResetError(null);
    setResetModalOpen(true);
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (!teacherToReset) return;
    setResetSubmitting(true);
    setResetError(null);

    try {
      const teacherId = teacherToReset.id || teacherToReset._id;
      await apiRequest(`/admin/teachers/${teacherId}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ password: newPassword }),
      });
      setResetModalOpen(false);
      alert(`Password successfully updated for ${teacherToReset.name}`);
    } catch (err) {
      setResetError(err.message || 'Password reset failed.');
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Faculty Management"
        description="Administer teacher staff accounts, privileges, and live classroom access."
        actionLabel="Add Teacher"
        actionIcon="person_add"
        onAction={handleOpenCreate}
      />

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <form
          onSubmit={handleSearchSubmit}
          className="w-full sm:w-80 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-gray-400 text-lg">
              search
            </span>
            <input
              type="text"
              placeholder="Search teacher by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-[#FFDDB0]/60 hover:bg-[#FFDDB0] text-[#292929] text-xs font-bold transition-all cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-xs text-gray-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs text-[#292929] font-medium focus:outline-none focus:border-[#FFBE91] cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Main Content Area */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <span className="material-symbols-outlined text-lg">error</span>
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading teacher accounts..." />
      ) : teachers.length === 0 ? (
        <EmptyState
          icon="groups"
          title="No teachers registered"
          description="Create your first teacher account to enable live classroom sessions."
          actionLabel="Add Teacher"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-[#FFDDB0]/70 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#FFDDB0]/60 bg-[#FFFCE1]/40 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Faculty Member</th>
                  <th className="py-3.5 px-4">Email Address</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Joined Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#292929]">
                {teachers.map((item) => (
                  <tr
                    key={item.id || item._id}
                    className="hover:bg-[#FFFCE1]/20 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#CFEBFF] text-[#292929] flex items-center justify-center font-bold text-xs">
                          {item.name ? item.name[0].toUpperCase() : 'T'}
                        </div>
                        <span className="font-bold text-[#292929]">
                          {item.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-gray-600">
                      {item.email}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="capitalize px-2 py-0.5 rounded bg-gray-100 text-[11px] font-semibold text-gray-700">
                        {item.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-gray-500">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleDateString()
                        : '—'}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge isActive={item.isActive} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenReset(item)}
                          title="Reset Password"
                          className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#292929] font-bold text-[11px] transition-colors inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">
                            lock_reset
                          </span>
                          <span>Reset</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          title={
                            item.isActive
                              ? 'Deactivate Teacher'
                              : 'Activate Teacher'
                          }
                          className={`p-1.5 rounded-lg transition-colors ${
                            item.isActive
                              ? 'text-emerald-700 hover:bg-emerald-50'
                              : 'text-gray-400 hover:bg-gray-100'
                          }`}
                        >
                          <span className="material-symbols-outlined text-base">
                            {item.isActive ? 'toggle_on' : 'toggle_off'}
                          </span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Teacher Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Teacher Account"
        description="Register a new teacher credentials with active live classroom permissions"
      >
        <form onSubmit={handleSubmitCreate} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Full Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Dr. Ramesh Sharma"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="teacher@tutomanthra.org"
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
              className="w-full px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Temporary Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showCreatePassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={formData.password}
                onChange={(e) =>
                  setFormData({ ...formData, password: e.target.value })
                }
                className="w-full px-3 py-2 pr-9 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
              <button
                type="button"
                onClick={() => setShowCreatePassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-0.5 cursor-pointer"
                aria-label={
                  showCreatePassword ? 'Hide password' : 'Show password'
                }
              >
                <span className="material-symbols-outlined text-base">
                  {showCreatePassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#FFDDB0]/40">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {submitting && (
                <span className="material-symbols-outlined text-sm animate-spin">
                  progress_activity
                </span>
              )}
              <span>Create Account</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Password Reset Modal */}
      <Modal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Teacher Password"
        description={`Set a new secure password for ${teacherToReset?.name} (${teacherToReset?.email})`}
      >
        <form onSubmit={handleConfirmReset} className="space-y-4">
          {resetError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {resetError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              New Password <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                id="reset-teacher-password"
                name="new-password"
                type={showResetPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 pr-9 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:bg-white focus:outline-none focus:border-[#FFBE91]"
              />
              <button
                type="button"
                onClick={() => setShowResetPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-0.5 cursor-pointer"
                aria-label={
                  showResetPassword ? 'Hide password' : 'Show password'
                }
              >
                <span className="material-symbols-outlined text-base">
                  {showResetPassword ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#FFDDB0]/40">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={resetSubmitting}
              className="px-4 py-2 rounded-xl bg-[#FFBE91] hover:bg-[#FFBE91]/90 text-[#292929] text-xs font-bold transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              {resetSubmitting && (
                <span className="material-symbols-outlined text-sm animate-spin">
                  progress_activity
                </span>
              )}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
