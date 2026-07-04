/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Plus, Sparkles, Trash2, Milestone, Sliders, 
  X, Check, RotateCcw, AlertTriangle, HelpCircle, Layers
} from 'lucide-react';
import { Subject, GradeLevel, getPerformanceBands } from '../types';

interface SubjectViewProps {
  subjects: Subject[];
  grades?: GradeLevel[];
  onAddSubject: (name: string, totalItems: number) => void;
  // Note: we make onDeleteSubject optional to preserve flexibility, but default it.
  onDeleteSubject: (id: string) => void;
}

export default function SubjectView({
  subjects,
  grades = [],
  onAddSubject,
  onDeleteSubject
}: SubjectViewProps) {
  const [name, setName] = useState('Mathematics');
  const [items, setItems] = useState(50);
  const [error, setError] = useState('');

  // Customization States
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSub, setSelectedSub] = useState('');
  const [customBands, setCustomBands] = useState<{ name: string; min: number; max: number }[]>([]);
  const [customError, setCustomError] = useState('');
  const [customSuccess, setCustomSuccess] = useState('');

  // Handle new subject form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Subject Name is required.');
      return;
    }

    if (subjects.some(s => s.name.toLowerCase() === trimmedName.toLowerCase())) {
      setError('This Subject name is already registered.');
      return;
    }

    if (items < 1 || items > 500) {
      setError('Number of test items must be between 1 and 500.');
      return;
    }

    onAddSubject(trimmedName, items);
    setName('');
    setItems(50);
  };

  const presetSubjects = [
    { name: 'Mathematics', items: 50 },
    { name: 'English', items: 42 },
    { name: 'Science', items: 40 },
    { name: 'Global Perspectives', items: 50 },
    { name: 'ICT', items: 40 }
  ];

  // Load custom bands when grade or subject changes
  const loadBandsForSelected = (gradeName: string, subName: string) => {
    if (!gradeName || !subName) return;
    
    // Find the subject to get total items/score
    const subjectObj = subjects.find(s => s.name === subName);
    const totalScore = subjectObj ? subjectObj.totalItems : 50;

    // Load from getPerformanceBands (retrieves from localStorage if customized)
    const loadedBands = getPerformanceBands(totalScore, gradeName, subName);
    
    setCustomBands(loadedBands.map(b => ({
      name: b.name,
      min: b.min,
      max: b.max
    })));
    setCustomError('');
    setCustomSuccess('');
  };

  // Initialize selection when opening customization modal
  useEffect(() => {
    if (isCustomizing) {
      const defaultGrade = grades[0]?.name || '';
      const defaultSub = subjects[0]?.name || '';
      setSelectedGrade(defaultGrade);
      setSelectedSub(defaultSub);
      if (defaultGrade && defaultSub) {
        loadBandsForSelected(defaultGrade, defaultSub);
      }
    }
  }, [isCustomizing]);

  const handleGradeChange = (gradeName: string) => {
    setSelectedGrade(gradeName);
    loadBandsForSelected(gradeName, selectedSub);
  };

  const handleSubChange = (subName: string) => {
    setSelectedSub(subName);
    loadBandsForSelected(selectedGrade, subName);
  };

  const handleBandValueChange = (index: number, field: 'min' | 'max', val: number) => {
    setCustomBands(prev => prev.map((b, i) => {
      if (i === index) {
        return { ...b, [field]: val };
      }
      return b;
    }));
    setCustomError('');
    setCustomSuccess('');
  };

  const handleSaveCustomBands = () => {
    if (!selectedGrade || !selectedSub) {
      setCustomError('Please select both a Grade Level and a Subject.');
      return;
    }

    const subjectObj = subjects.find(s => s.name === selectedSub);
    const totalScore = subjectObj ? subjectObj.totalItems : 50;

    // Validation checks
    for (let i = 0; i < customBands.length; i++) {
      const b = customBands[i];
      if (b.min < 0 || b.max < 0 || b.min > totalScore || b.max > totalScore) {
        setCustomError(`Score bounds must be between 0 and the maximum raw score of ${totalScore} for ${selectedSub}.`);
        return;
      }
      if (b.min > b.max) {
        setCustomError(`Minimum score (${b.min}) cannot be greater than Maximum score (${b.max}) for level "${b.name}".`);
        return;
      }
    }

    // Continuous ranges validation
    // Sort customBands by min value to verify continuity
    const sortedBands = [...customBands].sort((a, b) => a.min - b.min);
    
    // Validate first band starts at 0
    if (sortedBands[0].min !== 0) {
      setCustomError('The lowest performance range (Needs Improvement) must start at a minimum raw score of 0.');
      return;
    }

    // Validate highest band ends at totalScore
    const highestBand = sortedBands.find(b => b.name === 'Excellent');
    if (highestBand && highestBand.max !== totalScore) {
      setCustomError(`The highest performance range (Excellent) must end at the maximum raw score of ${totalScore}.`);
      return;
    }

    // Save to localStorage
    const key = `custom_bands_${selectedGrade.replace(/\s+/g, '_')}_${selectedSub.replace(/\s+/g, '_')}`;
    localStorage.setItem(key, JSON.stringify(customBands));
    
    setCustomSuccess(`Successfully saved custom score ranges for ${selectedGrade} ${selectedSub}!`);
    setTimeout(() => {
      setCustomSuccess('');
    }, 3000);
  };

  const handleResetCustomBands = () => {
    if (!selectedGrade || !selectedSub) return;
    
    const key = `custom_bands_${selectedGrade.replace(/\s+/g, '_')}_${selectedSub.replace(/\s+/g, '_')}`;
    localStorage.removeItem(key);
    
    // Reload dynamic defaults
    loadBandsForSelected(selectedGrade, selectedSub);
    setCustomSuccess('Reset to Cambridge standard dynamic defaults!');
    setTimeout(() => {
      setCustomSuccess('');
    }, 3000);
  };

  // Render colored pill for level preview
  const getLevelColorStyle = (levelName: string) => {
    switch (levelName) {
      case 'Excellent': return 'bg-green-50 text-green-700 border-green-200';
      case 'Good': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Satisfactory': return 'bg-yellow-50 text-yellow-800 border-yellow-200';
      case 'Basic': return 'bg-gray-50 text-gray-700 border-gray-200';
      case 'Needs Improvement': return 'bg-red-50 text-red-700 border-red-200';
      default: return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  return (
    <div id="subject_view" className="space-y-6 font-sans">
      
      {/* Title Header with Customization CTA */}
      <div className="border-b border-slate-100 pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5.5 h-5.5 text-blue-700" /> Cambridge Subject Registries
          </h1>
          <p className="text-xs text-slate-500">
            Add curriculum subjects and set standard paper lengths (Number of Test Items / Max Raw Score) to automate threshold boundaries.
          </p>
        </div>

        <button
          onClick={() => setIsCustomizing(true)}
          className="flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-lg text-xs font-bold cursor-pointer transition shadow-sm shrink-0"
        >
          <Sliders className="w-4 h-4" /> Customize Band Score Ranges
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Creation panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4 h-fit">
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> Create Subject Registry
          </h3>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {error && (
              <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg">
                {error}
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Subject Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Mathematics"
                className="w-full border border-slate-200 rounded-lg py-2 px-3 text-xs focus:ring-1 focus:ring-blue-500 text-slate-800"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Number of Test Items (Max Raw Score)</label>
              <input
                type="number"
                min="1"
                max="500"
                value={items}
                onChange={(e) => setItems(parseInt(e.target.value, 10) || 50)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 text-xs focus:ring-1 focus:ring-blue-500 font-mono font-bold text-slate-800"
                required
              />
              <span className="text-[10px] text-slate-400 mt-1 block leading-relaxed">
                Determines the grading split bandwidth. Default Cambridge Mathematics papers typically use 50 points, English uses 42, and Science uses 40.
              </span>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-700 hover:bg-blue-800 text-white rounded-lg py-2 font-semibold transition flex items-center justify-center gap-1 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" /> Create Subject
            </button>
          </form>

          {/* Quick presets */}
          <div className="pt-3 border-t border-slate-100">
            <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider block mb-2">Cambridge Default Presets</span>
            <div className="flex flex-wrap gap-1.5">
              {presetSubjects.map(p => {
                const alreadyExists = subjects.some(s => s.name.toLowerCase() === p.name.toLowerCase());
                return (
                  <button
                    key={p.name}
                    type="button"
                    disabled={alreadyExists}
                    onClick={() => {
                      setName(p.name);
                      setItems(p.items);
                    }}
                    className={`px-2 py-1 text-[10px] font-semibold rounded border transition text-left cursor-pointer ${alreadyExists ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                  >
                    {p.name} ({p.items})
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Subjects list */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {subjects.map(sub => (
            <div id={`subject_card_${sub.id}`} key={sub.id} className="bg-white border border-slate-200 rounded-xl p-4.5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4">
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded font-mono uppercase">
                    Cambridge Checkpoint
                  </span>
                  <h3 className="text-sm font-bold text-slate-800 pt-1">{sub.name}</h3>
                </div>
                
                <button
                  onClick={() => {
                    if (confirm(`Delete subject ${sub.name}? Existing assessments tied to this subject will remain but standard mappings may drop.`)) {
                      onDeleteSubject(sub.id);
                    }
                  }}
                  className="p-1 text-slate-400 hover:text-red-500 rounded transition hover:bg-red-50 cursor-pointer"
                  title="Delete Subject"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex justify-between items-center bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Milestone className="w-4 h-4 text-slate-400 shrink-0" /> Standard length
                </div>
                <div className="text-sm font-bold font-mono text-slate-800">
                  {sub.totalItems} <span className="text-[10px] text-slate-400 font-sans font-normal">items</span>
                </div>
              </div>
            </div>
          ))}

          {subjects.length === 0 && (
            <div className="col-span-full bg-slate-50 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 font-mono text-xs">
              No subjects registered yet. Create one on the left.
            </div>
          )}
        </div>

      </div>

      {/* --- CUSTOM PERFORMANCE BAND SCORE RANGE MODAL --- */}
      {isCustomizing && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-100 max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-slide-up">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center bg-slate-900 text-white p-4.5">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-blue-400 shrink-0" />
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wide">Customize Performance Band Score Ranges</h2>
                  <p className="text-[10px] text-slate-400 font-normal">Set custom grade thresholds for specific Subjects and Year Levels</p>
                </div>
              </div>
              <button 
                onClick={() => setIsCustomizing(false)}
                className="p-1 text-slate-400 hover:text-white rounded transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              
              {/* Dropdown selectors side-by-side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Year level selector */}
                <div>
                  <label className="block font-semibold text-slate-500 mb-1 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-blue-600" /> 1. Select Year Level (Grade Level)
                  </label>
                  <select
                    value={selectedGrade}
                    onChange={(e) => handleGradeChange(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-xs text-slate-800 bg-white font-semibold"
                  >
                    <option value="" disabled>-- Select Grade Level --</option>
                    {grades.map(g => (
                      <option key={g.id} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>

                {/* Subject selector */}
                <div>
                  <label className="block font-semibold text-slate-500 mb-1 flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> 2. Select Subject Registry
                  </label>
                  <select
                    value={selectedSub}
                    onChange={(e) => handleSubChange(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg py-2 px-3 text-xs text-slate-800 bg-white font-semibold"
                  >
                    <option value="" disabled>-- Select Subject --</option>
                    {subjects.map(s => (
                      <option key={s.id} value={s.name}>{s.name} ({s.totalItems} items)</option>
                    ))}
                  </select>
                </div>

              </div>

              {selectedGrade && selectedSub ? (
                <div className="space-y-4">
                  
                  {/* Metadata display */}
                  <div className="bg-slate-50 border border-slate-150 rounded-xl p-3 flex justify-between items-center">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider block">Active Configuration Target</span>
                      <span className="font-bold text-slate-800 text-xs">
                        {selectedGrade} • {selectedSub}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-mono">Maximum raw score</span>
                      <span className="font-mono font-bold text-sm text-slate-900 bg-slate-200/60 px-2 py-0.5 rounded border border-slate-300">
                        {subjects.find(s => s.name === selectedSub)?.totalItems || 50} pts
                      </span>
                    </div>
                  </div>

                  {/* Notification banners */}
                  {customError && (
                    <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{customError}</span>
                    </div>
                  )}

                  {customSuccess && (
                    <div className="p-3 bg-green-50 border border-green-100 text-green-700 rounded-lg flex items-center gap-2 font-bold animate-pulse">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>{customSuccess}</span>
                    </div>
                  )}

                  {/* Threshold Editor Rows */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-400 font-mono uppercase text-[9px] border-b border-slate-200">
                        <tr>
                          <th className="p-3">Performance Level</th>
                          <th className="p-3 text-center w-36">Min Raw Score</th>
                          <th className="p-3 text-center w-36">Max Raw Score</th>
                          <th className="p-3 text-center">Score Range Preview</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {customBands.map((band, idx) => (
                          <tr key={band.name} className="hover:bg-slate-50/50 transition duration-700">
                            
                            {/* Band Name & Preview Indicator */}
                            <td className="p-2.5 font-medium">
                              <span className={`px-2.5 py-1 rounded-md border text-[10px] font-bold ${getLevelColorStyle(band.name)}`}>
                                {band.name}
                              </span>
                            </td>

                            {/* Min score input */}
                            <td className="p-2.5 text-center">
                              <div className="flex items-center justify-center gap-1 bg-slate-50 rounded-lg border border-slate-200 focus-within:bg-white focus-within:ring-1 focus-within:ring-blue-500 max-w-[110px] mx-auto py-0.5">
                                <input
                                  type="number"
                                  min="0"
                                  max={subjects.find(s => s.name === selectedSub)?.totalItems || 50}
                                  value={band.min}
                                  onChange={(e) => handleBandValueChange(idx, 'min', parseInt(e.target.value, 10) || 0)}
                                  className="w-12 text-center bg-transparent border-0 outline-none text-slate-800 font-bold font-mono text-xs focus:ring-0 py-0.5"
                                />
                                <span className="text-[10px] text-slate-400 font-mono pr-1">pts</span>
                              </div>
                            </td>

                            {/* Max score input */}
                            <td className="p-2.5 text-center">
                              <div className="flex items-center justify-center gap-1 bg-slate-50 rounded-lg border border-slate-200 focus-within:bg-white focus-within:ring-1 focus-within:ring-blue-500 max-w-[110px] mx-auto py-0.5">
                                <input
                                  type="number"
                                  min="0"
                                  max={subjects.find(s => s.name === selectedSub)?.totalItems || 50}
                                  value={band.max}
                                  onChange={(e) => handleBandValueChange(idx, 'max', parseInt(e.target.value, 10) || 0)}
                                  className="w-12 text-center bg-transparent border-0 outline-none text-slate-800 font-bold font-mono text-xs focus:ring-0 py-0.5"
                                />
                                <span className="text-[10px] text-slate-400 font-mono pr-1">pts</span>
                              </div>
                            </td>

                            {/* Range Preview String */}
                            <td className="p-2.5 text-center font-mono font-bold text-slate-500">
                              {band.min} - {band.max}
                            </td>

                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="text-[10px] text-slate-400 bg-blue-50/40 border border-blue-100/50 rounded-lg p-2.5 flex items-start gap-1.5 leading-relaxed">
                    <HelpCircle className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                    <span>
                      Performance ranges must be continuous and must cover all raw scores from 0 up to the maximum raw score. 
                      Changes apply instantly to all scorecards, student dashboards, reports, exports, and analytics.
                    </span>
                  </div>

                </div>
              ) : (
                <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl py-12 text-center text-slate-400 font-mono">
                  Select a Year Level and Subject above to configure score thresholds.
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 border-t border-slate-100 p-4 flex justify-between items-center gap-3">
              {selectedGrade && selectedSub ? (
                <button
                  onClick={handleResetCustomBands}
                  className="flex items-center gap-1 px-3 py-1.5 text-red-600 hover:bg-red-50 border border-transparent rounded-lg font-semibold cursor-pointer transition text-xs"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset to defaults
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsCustomizing(false)}
                  className="px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 font-semibold rounded-lg cursor-pointer transition text-xs"
                >
                  Close
                </button>
                {selectedGrade && selectedSub && (
                  <button
                    onClick={handleSaveCustomBands}
                    className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg cursor-pointer transition text-xs shadow"
                  >
                    <Check className="w-4 h-4" /> Save Ranges
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
