/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Layers, Plus, FolderPlus, X, Trash2, HelpCircle } from 'lucide-react';
import { GradeLevel } from '../types';

interface GradeSectionViewProps {
  grades: GradeLevel[];
  onAddGrade: (name: string, sections: string[]) => void;
  onDeleteGrade: (id: string) => void;
  onUpdateSections: (id: string, sections: string[]) => void;
}

export default function GradeSectionView({
  grades,
  onAddGrade,
  onDeleteGrade,
  onUpdateSections
}: GradeSectionViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [gradeName, setGradeName] = useState('Grade 7');
  const [entryMethod, setEntryMethod] = useState<'count' | 'manual'>('count');
  const [sectionCount, setSectionCount] = useState(3);
  const [manualSections, setManualSections] = useState('A, B, C');
  const [error, setError] = useState('');

  // Local state for editing sections of an existing grade
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
  const [editingSectionsText, setEditingSectionsText] = useState('');

  const handleOpenAdd = () => {
    setGradeName(`Grade ${grades.length + 7}`);
    setSectionCount(3);
    setManualSections('A, B, C');
    setError('');
    setShowModal(true);
  };

  const handleCreateGrade = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = gradeName.trim();
    if (!trimmedName) {
      setError('Grade Level Name is required.');
      return;
    }

    if (grades.some(g => g.name.toLowerCase() === trimmedName.toLowerCase())) {
      setError('This Grade Level name already exists.');
      return;
    }

    let resolvedSections: string[] = [];
    if (entryMethod === 'count') {
      if (sectionCount < 1 || sectionCount > 26) {
        setError('Number of sections must be between 1 and 26.');
        return;
      }
      // Generate letters A, B, C, D...
      for (let i = 0; i < sectionCount; i++) {
        resolvedSections.push(String.fromCharCode(65 + i)); // 65 is 'A'
      }
    } else {
      // Split by comma and clean
      resolvedSections = manualSections
        .split(',')
        .map(s => s.trim().toUpperCase())
        .filter(s => s.length > 0);
      
      if (resolvedSections.length === 0) {
        setError('Please enter at least one section (e.g. A, C, D).');
        return;
      }
    }

    onAddGrade(trimmedName, resolvedSections);
    setShowModal(false);
  };

  const handleStartEditSections = (g: GradeLevel) => {
    setEditingGradeId(g.id);
    setEditingSectionsText(g.sections.join(', '));
  };

  const handleSaveEditSections = (id: string) => {
    const split = editingSectionsText
      .split(',')
      .map(s => s.trim().toUpperCase())
      .filter(s => s.length > 0);
    
    if (split.length === 0) {
      alert('A grade level must have at least one section.');
      return;
    }
    onUpdateSections(id, split);
    setEditingGradeId(null);
  };

  return (
    <div id="grade_section_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="flex justify-between items-center border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5.5 h-5.5 text-blue-700" /> Grade Levels & Sections Setup
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Define grade scopes and sections (e.g., A, B, C) to partition students and scores cleanly.
          </p>
        </div>
        <button
          id="btn_add_grade_level"
          onClick={handleOpenAdd}
          className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-md shadow-blue-700/10 flex items-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Grade Level
        </button>
      </div>

      {/* Grid of registered Grade Levels */}
      <div id="grade_cards_grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {grades.map(g => (
          <div id={`grade_card_${g.id}`} key={g.id} className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition">
            
            {/* Card Header */}
            <div className="bg-slate-50/80 px-4 py-3 border-b border-slate-100 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-600"></div>
                <h3 className="font-bold text-slate-800 text-sm">{g.name}</h3>
              </div>
              <button
                onClick={() => {
                  if (confirm(`Are you sure you want to delete ${g.name} and all its sections? This action is irreversible.`)) {
                    onDeleteGrade(g.id);
                  }
                }}
                className="p-1 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition"
                title="Delete Grade Level"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Card Body */}
            <div className="p-4 flex-1 space-y-3.5">
              <div>
                <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider block">Class Sections ({g.sections.length})</span>
                
                {editingGradeId === g.id ? (
                  <div className="mt-2 space-y-2">
                    <input
                      type="text"
                      value={editingSectionsText}
                      onChange={(e) => setEditingSectionsText(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded py-1 px-2 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        onClick={() => setEditingGradeId(null)}
                        className="px-2 py-0.5 border border-slate-200 text-[10px] font-semibold text-slate-500 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleSaveEditSections(g.id)}
                        className="px-2 py-0.5 bg-blue-700 text-white text-[10px] font-semibold rounded hover:bg-blue-800 cursor-pointer"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {g.sections.map(sec => (
                      <span key={sec} className="px-2.5 py-0.5 bg-blue-50 border border-blue-100 text-blue-700 rounded-md font-mono text-[11px] font-bold">
                        Section {sec}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Card Footer */}
            {editingGradeId !== g.id && (
              <div className="px-4 py-2 bg-slate-50/30 border-t border-slate-50 text-right">
                <button
                  onClick={() => handleStartEditSections(g)}
                  className="text-[11px] text-blue-600 hover:underline font-semibold"
                >
                  Edit Sections
                </button>
              </div>
            )}

          </div>
        ))}

        {grades.length === 0 && (
          <div className="col-span-full bg-slate-50 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 font-mono text-xs">
            No grade levels created yet. Click "Add Grade Level" to start.
          </div>
        )}
      </div>

      {/* Slide-in Modal Overlay for Add Grade Level */}
      {showModal && (
        <div id="add_grade_modal" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-md overflow-hidden relative">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white px-5 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-blue-400" /> Create Grade Level
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-white/70 hover:text-white hover:bg-white/10 p-1 rounded-lg transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleCreateGrade} className="p-5 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 border border-red-100 text-red-700 text-xs rounded-lg">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Grade Level Name
                </label>
                <input
                  type="text"
                  value={gradeName}
                  onChange={(e) => setGradeName(e.target.value)}
                  placeholder="Grade 7"
                  className="w-full text-sm border border-slate-200 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-2">
                  Section Entry Mode
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEntryMethod('count')}
                    className={`flex-1 py-2 px-3 text-xs font-semibold border rounded-lg transition text-center cursor-pointer ${entryMethod === 'count' ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    Count Generation
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryMethod('manual')}
                    className={`flex-1 py-2 px-3 text-xs font-semibold border rounded-lg transition text-center cursor-pointer ${entryMethod === 'manual' ? 'bg-blue-50 border-blue-500 text-blue-700' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    Custom Manual Entry
                  </button>
                </div>
              </div>

              {entryMethod === 'count' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Number of Sections (Creates A, B, C...)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="26"
                    value={sectionCount}
                    onChange={(e) => setSectionCount(parseInt(e.target.value, 10) || 1)}
                    className="w-full text-sm border border-slate-200 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Previews: {Array.from({ length: Math.min(26, sectionCount) }).map((_, idx) => String.fromCharCode(65 + idx)).join(', ')}
                  </span>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">
                    Custom Sections (separated by commas)
                  </label>
                  <input
                    type="text"
                    value={manualSections}
                    onChange={(e) => setManualSections(e.target.value)}
                    placeholder="A, C, D, F"
                    className="w-full text-sm border border-slate-200 rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block flex items-center gap-1">
                    <HelpCircle className="w-3 h-3 text-slate-400 shrink-0" /> Useful for skipping sections (e.g. A, C, D, F)
                  </span>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="w-1/2 border border-slate-200 hover:bg-slate-50 text-slate-700 py-2 rounded-lg font-semibold text-xs transition cursor-pointer text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 bg-blue-700 hover:bg-blue-800 text-white py-2 rounded-lg font-semibold text-xs transition shadow-md shadow-blue-700/10 cursor-pointer"
                >
                  Save Grade Level
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
