/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BookOpenCheck, Plus, AlertCircle, Trash2, CalendarRange, Eye } from 'lucide-react';
import { AcademicYear, GradeLevel, Subject, Assessment } from '../types';

interface AssessmentViewProps {
  assessments: Assessment[];
  years: AcademicYear[];
  grades: GradeLevel[];
  subjects: Subject[];
  onAddAssessment: (assessment: Omit<Assessment, 'id' | 'dateCreated'>) => void;
  onDeleteAssessment: (id: string) => void;
  onSelectAssessment: (id: string) => void;
}

export default function AssessmentView({
  assessments,
  years,
  grades,
  subjects,
  onAddAssessment,
  onDeleteAssessment,
  onSelectAssessment
}: AssessmentViewProps) {
  const activeYear = years.find(y => y.isActive) || years[0];
  
  const [academicYearId, setAcademicYearId] = useState(activeYear?.id || '');
  const [gradeLevel, setGradeLevel] = useState(grades[0]?.name || '');
  const [section, setSection] = useState(grades[0]?.sections[0] || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [assessmentName, setAssessmentName] = useState('Checkpoint Practice Test 1');
  const [totalScore, setTotalScore] = useState(50);
  const [error, setError] = useState('');

  // Auto update sections and default scores when selections change
  const handleGradeChange = (gVal: string) => {
    setGradeLevel(gVal);
    const selectedG = grades.find(g => g.name === gVal);
    if (selectedG && selectedG.sections.length > 0) {
      setSection(selectedG.sections[0]);
    } else {
      setSection('');
    }
  };

  const handleSubjectChange = (subId: string) => {
    setSubjectId(subId);
    const selectedSub = subjects.find(s => s.id === subId);
    if (selectedSub) {
      setTotalScore(selectedSub.totalItems);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = assessmentName.trim();
    if (!trimmedName) {
      setError('Please enter a descriptive assessment name.');
      return;
    }

    if (!academicYearId || !gradeLevel || !section || !subjectId) {
      setError('All selections are required to define the assessment scope.');
      return;
    }

    if (totalScore < 1 || totalScore > 500) {
      setError('Total score bounds must be between 1 and 500.');
      return;
    }

    onAddAssessment({
      academicYearId,
      gradeLevel,
      section,
      subjectId,
      name: trimmedName,
      totalScore
    });

    setAssessmentName('Checkpoint Practice Test 1');
  };

  return (
    <div id="assessment_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="border-b border-slate-100 pb-4">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <BookOpenCheck className="w-5.5 h-5.5 text-blue-700" /> Assessment Planning & Setup
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Plan academic checkpoints, link them to classes, subjects, and determine maximum available marks.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Assessment Setup Form */}
        <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4 h-fit">
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-700" /> Create Assessment Scheme
          </h3>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {error && (
              <div className="p-3 bg-red-50 border border-red-100 text-red-700 rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Academic Year</label>
              <select
                value={academicYearId}
                onChange={(e) => setAcademicYearId(e.target.value)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 bg-white"
              >
                {years.map(y => (
                  <option key={y.id} value={y.id}>
                    {y.name} {y.isActive ? '(Active)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Grade Level</label>
              <select
                value={gradeLevel}
                onChange={(e) => handleGradeChange(e.target.value)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 bg-white"
              >
                {grades.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 bg-white"
              >
                {grades.find(g => g.name === gradeLevel)?.sections.map(sec => (
                  <option key={sec} value={sec}>Section {sec}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Associated Subject</label>
              <select
                value={subjectId}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 bg-white"
              >
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Assessment Title</label>
              <input
                type="text"
                value={assessmentName}
                onChange={(e) => setAssessmentName(e.target.value)}
                placeholder="Checkpoint Practice Test 1"
                className="w-full border border-slate-200 rounded-lg py-2 px-3 text-xs focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">Total Available Score (Override allowed)</label>
              <input
                type="number"
                min="1"
                max="500"
                value={totalScore}
                onChange={(e) => setTotalScore(parseInt(e.target.value, 10) || 1)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 text-xs font-mono font-bold text-slate-800"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full bg-blue-700 hover:bg-blue-800 text-white rounded-lg py-2 font-semibold transition flex items-center justify-center gap-1 cursor-pointer shadow-md shadow-blue-700/10"
            >
              <Plus className="w-4 h-4" /> Save Assessment
            </button>
          </form>
        </div>

        {/* Assessment schemes list */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-800">Active Academic Checkpoints</h3>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-mono uppercase text-[10px] pb-2">
                    <th className="pb-2">Assessment Scheme</th>
                    <th className="pb-2">Subject Context</th>
                    <th className="pb-2">Target Grade</th>
                    <th className="pb-2 text-center">Max Score</th>
                    <th className="pb-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {assessments.filter(a => a.academicYearId === activeYear?.id).map(ass => {
                    const sub = subjects.find(s => s.id === ass.subjectId);
                    return (
                      <tr id={`assessment_row_${ass.id}`} key={ass.id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 font-semibold text-slate-800">
                          <span className="block text-slate-800">{ass.name}</span>
                          <span className="text-[10px] text-slate-400 font-mono">ID: {ass.id}</span>
                        </td>
                        <td className="py-3 text-slate-600">{sub ? sub.name : 'Curriculum Subject'}</td>
                        <td className="py-3">
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-medium font-mono">
                            {ass.gradeLevel} - {ass.section}
                          </span>
                        </td>
                        <td className="py-3 text-center font-mono font-bold text-slate-700">{ass.totalScore}</td>
                        <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => onSelectAssessment(ass.id)}
                            className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 transition"
                          >
                            <Eye className="w-3.5 h-3.5" /> Enter Scores
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete ${ass.name}? All entered scores for this assessment will be deleted.`)) {
                                onDeleteAssessment(ass.id);
                              }
                            }}
                            className="p-1 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition inline-flex items-center cursor-pointer"
                            title="Delete Assessment"
                          >
                            <Trash2 className="w-3.5. h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {assessments.filter(a => a.academicYearId === activeYear?.id).length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400 font-mono">
                        No assessments recorded for current active Academic Year: {activeYear?.name || 'None'}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
