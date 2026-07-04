/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Calendar, Plus, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';
import { AcademicYear } from '../types';

interface AcademicYearViewProps {
  years: AcademicYear[];
  onAddYear: (name: string) => void;
  onSetActiveYear: (id: string) => void;
  onDeleteYear: (id: string) => void;
}

export default function AcademicYearView({
  years,
  onAddYear,
  onSetActiveYear,
  onDeleteYear
}: AcademicYearViewProps) {
  const [newYearName, setNewYearName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation: e.g. "2025-2026"
    const trimmed = newYearName.trim();
    if (!trimmed) {
      setError('Please enter a scholastic academic year.');
      return;
    }
    const regex = /^\d{4}-\d{4}$/;
    if (!regex.test(trimmed)) {
      setError('Academic Year must follow the "YYYY-YYYY" format (e.g., 2025-2026).');
      return;
    }

    // Check duplicate
    if (years.some(y => y.name === trimmed)) {
      setError('This academic year already exists.');
      return;
    }

    onAddYear(trimmed);
    setNewYearName('');
  };

  return (
    <div id="academic_year_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="border-b border-slate-100 pb-4">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="w-5.5 h-5.5 text-blue-700" /> Academic Year Configuration
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Configure active scholastic terms. Only one term may carry the Active global state to scope assessment registries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Term registration form */}
        <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-800">Register New Academic Year</h3>
          
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="p-3 bg-red-50 border border-red-100 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Scholastic Year (YYYY-YYYY)
              </label>
              <input
                type="text"
                value={newYearName}
                onChange={(e) => setNewYearName(e.target.value)}
                placeholder="2026-2027"
                className="w-full text-sm border border-slate-200 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-800"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-blue-700 hover:bg-blue-800 text-white rounded-lg py-2 px-4 font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Register Year
            </button>
          </form>

          <div className="text-[11px] text-slate-400 bg-slate-50 p-3 rounded-lg leading-relaxed">
            <strong>Format Rule:</strong> Enter consecutive years separated by a hyphen, like <code>2025-2026</code>. Registering a year does not automatically set it active.
          </div>
        </div>

        {/* Existing Year Table */}
        <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm md:col-span-2 space-y-4">
          <h3 className="text-sm font-semibold text-slate-800">Academic Year Registries</h3>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-mono uppercase text-[10px] pb-2">
                  <th className="pb-2">Academic Year</th>
                  <th className="pb-2">Scope Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {years.map(y => (
                  <tr key={y.id} className="hover:bg-slate-50/50 transition">
                    <td className="py-3 font-semibold text-slate-800 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      {y.name}
                    </td>
                    <td className="py-3">
                      {y.isActive ? (
                        <span className="inline-flex items-center gap-1 bg-green-50 text-green-700 border border-green-100 rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active Scope
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-slate-50 text-slate-400 border border-slate-100 rounded-full px-2.5 py-0.5 text-[10px]">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right space-x-2">
                      {!y.isActive && (
                        <button
                          onClick={() => onSetActiveYear(y.id)}
                          className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-[10px] font-bold cursor-pointer transition-all"
                        >
                          Set Active
                        </button>
                      )}
                      
                      {/* Delete Year if not active */}
                      {!y.isActive && years.length > 1 && (
                        <button
                          onClick={() => onDeleteYear(y.id)}
                          className="p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-all cursor-pointer inline-flex items-center"
                          title="Delete Year"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
}
