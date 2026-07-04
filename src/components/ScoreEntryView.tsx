/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, ArrowLeft, Save, Sparkles, CheckCircle2, 
  HelpCircle, TrendingUp, AlertCircle, RefreshCw, ChevronRight
} from 'lucide-react';
import { 
  Assessment, Student, Subject, Score, AcademicYear, 
  evaluateScore, getPerformanceBands, calculateStatistics, AssessmentStats 
} from '../types';

interface ScoreEntryViewProps {
  assessmentId: string;
  assessments: Assessment[];
  students: Student[];
  subjects: Subject[];
  scores: Score[];
  years: AcademicYear[];
  onSaveScores: (assessmentId: string, updatedScores: { studentId: string, rawScore: number }[]) => void;
  onBack: () => void;
}

export default function ScoreEntryView({
  assessmentId,
  assessments,
  students,
  subjects,
  scores,
  years,
  onSaveScores,
  onBack
}: ScoreEntryViewProps) {
  const assessment = assessments.find(a => a.id === assessmentId);
  if (!assessment) {
    return (
      <div className="p-6 text-center text-red-500 font-mono text-xs">
        Assessment schema with ID {assessmentId} could not be resolved.
      </div>
    );
  }

  const subject = subjects.find(s => s.id === assessment.subjectId);
  const activeYear = years.find(y => y.id === assessment.academicYearId);
  
  // Filter students matching this assessment's Grade Level and Section
  const classStudents = students.filter(s => 
    s.gradeLevel === assessment.gradeLevel && 
    s.section === assessment.section &&
    s.status === 'Active'
  ).sort((a, b) => parseInt(a.classNumber, 10) - parseInt(b.classNumber, 10));

  // Local state for raw scores: key is studentId, value is rawScore
  const [localScores, setLocalScores] = useState<Record<string, number>>({});
  const [activeCell, setActiveCell] = useState<string | null>(null);
  const [saveIndicator, setSaveIndicator] = useState(false);

  // Initialize scores
  useEffect(() => {
    const scoreMap: Record<string, number> = {};
    classStudents.forEach(student => {
      const existing = scores.find(sc => sc.assessmentId === assessmentId && sc.studentId === student.id);
      scoreMap[student.id] = existing ? existing.rawScore : 0;
    });
    setLocalScores(scoreMap);
  }, [assessmentId, scores]);

  // Handle score edit
  const handleScoreChange = (studentId: string, value: string) => {
    let num = parseInt(value, 10);
    if (isNaN(num)) num = 0;
    if (num < 0) num = 0;
    if (num > assessment.totalScore) num = assessment.totalScore;

    setLocalScores(prev => ({
      ...prev,
      [studentId]: num
    }));
  };

  // Keyboard navigation for spreadsheet (Enter goes down, arrows navigate)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number, studentId: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      // Go to next student input
      const nextStudent = classStudents[index + 1];
      if (nextStudent) {
        const nextInput = document.getElementById(`input_score_${nextStudent.id}`);
        nextInput?.focus();
        (nextInput as HTMLInputElement)?.select();
      } else {
        // Blur
        (e.target as HTMLInputElement).blur();
      }
    }
  };

  // Immediate save local state changes to global state
  const triggerAutoSave = () => {
    const payload = classStudents.map(student => ({
      studentId: student.id,
      rawScore: localScores[student.id] || 0
    }));
    onSaveScores(assessmentId, payload);
    setSaveIndicator(true);
    setTimeout(() => setSaveIndicator(false), 1200);
  };

  // Compute stats and structures on the fly
  const scoreList = classStudents.map(s => localScores[s.id] || 0);
  const statistics: AssessmentStats = calculateStatistics(scoreList, assessment.totalScore, assessment.gradeLevel, subject?.name);
  const bands = getPerformanceBands(assessment.totalScore, assessment.gradeLevel, subject?.name);

  // Auto categorize students into bands
  const categorizedStudents = {
    Excellent: [] as { name: string, score: number }[],
    Good: [] as { name: string, score: number }[],
    Satisfactory: [] as { name: string, score: number }[],
    Basic: [] as { name: string, score: number }[],
    'Needs Improvement': [] as { name: string, score: number }[]
  };

  classStudents.forEach(student => {
    const raw = localScores[student.id] || 0;
    const evaluated = evaluateScore(raw, assessment.totalScore, assessment.gradeLevel, subject?.name);
    categorizedStudents[evaluated.band].push({
      name: `${student.firstName} ${student.lastName}`,
      score: raw
    });
  });

  return (
    <div id="score_entry_view" className="space-y-6 font-sans">
      
      {/* Title Breadcrumbs & Saved State Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-3">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="text-xs text-slate-500 hover:text-blue-700 flex items-center gap-1 font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Assessments
          </button>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5.5 h-5.5 text-emerald-600" /> Spreadsheet Entry: {assessment.name}
          </h1>
          <p className="text-xs text-slate-500">
            {subject?.name} • {assessment.gradeLevel} - {assessment.section} • AY: {activeYear?.name || 'Active'} • Max raw score: <strong>{assessment.totalScore}</strong>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {saveIndicator && (
            <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full px-2.5 py-1 font-bold animate-pulse flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Auto-saved to State
            </span>
          )}
          <button
            onClick={triggerAutoSave}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" /> Save Scorecard
          </button>
        </div>
      </div>

      {/* Spreadsheet & Sidebar stats column layout */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Microsoft Excel-style inline spreadsheet */}
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex justify-between items-center text-xs">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> MS Excel Spreadsheet Layout
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              Use Enter or Arrow Down to jump rows
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/80 sticky top-0 text-slate-400 font-mono uppercase text-[9px] border-b border-slate-200">
                <tr>
                  <th className="p-2.5 border-r border-slate-100 text-center w-12">No.</th>
                  <th className="p-2.5 border-r border-slate-100 w-32">Student ID</th>
                  <th className="p-2.5 border-r border-slate-100 w-28">Nickname</th>
                  <th className="p-2.5 border-r border-slate-100">Full Student Name</th>
                  <th className="p-2.5 border-r border-slate-100 text-center w-28 bg-emerald-50/40 text-emerald-800 font-bold">Raw Score (Max {assessment.totalScore})</th>
                  <th className="p-2.5 border-r border-slate-100 text-center w-20">Percent</th>
                  <th className="p-2.5 border-r border-slate-100 w-32">Band Rating</th>
                  <th className="p-2.5">Feedback Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-sans">
                {classStudents.map((student, idx) => {
                  const raw = localScores[student.id] !== undefined ? localScores[student.id] : 0;
                  const evaluated = evaluateScore(raw, assessment.totalScore, assessment.gradeLevel, subject?.name);
                  const isCellFocused = activeCell === student.id;

                  // Find color code matching evaluated band
                  const matchedBand = bands.find(b => b.name === evaluated.band);

                  return (
                    <tr 
                      id={`student_row_${student.id}`}
                      key={student.id} 
                      className={`hover:bg-slate-50/50 transition duration-100 ${isCellFocused ? 'bg-blue-50/35' : ''}`}
                    >
                      {/* No. */}
                      <td className="p-2 text-center font-mono text-slate-400 border-r border-slate-100 bg-slate-50/30">
                        {student.classNumber}
                      </td>

                      {/* Student ID */}
                      <td className="p-2 font-mono text-slate-500 border-r border-slate-100">
                        {student.studentNumber}
                      </td>

                      {/* Nickname */}
                      <td className="p-2 font-semibold text-slate-700 border-r border-slate-100">
                        {student.nickname}
                      </td>

                      {/* Full Name */}
                      <td className="p-2 text-slate-600 border-r border-slate-100 whitespace-nowrap">
                        {student.lastName}, {student.firstName}
                      </td>

                      {/* RAW SCORE INPUT (Excel edit cell) */}
                      <td className={`p-1.5 border-r border-slate-100 text-center font-mono bg-emerald-50/10 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500`}>
                        <input
                          id={`input_score_${student.id}`}
                          type="number"
                          min="0"
                          max={assessment.totalScore}
                          value={localScores[student.id] !== undefined ? localScores[student.id] : ''}
                          onChange={(e) => handleScoreChange(student.id, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, idx, student.id)}
                          onFocus={() => setActiveCell(student.id)}
                          onBlur={() => {
                            setActiveCell(null);
                            triggerAutoSave(); // Auto save on blur
                          }}
                          className="w-full text-center bg-transparent border-0 outline-none text-slate-800 font-bold font-mono py-0.5 text-xs focus:ring-0"
                        />
                      </td>

                      {/* Percentage (Auto calculated) */}
                      <td className="p-2 text-center font-mono font-bold text-slate-600 border-r border-slate-100 bg-slate-50/10">
                        {evaluated.percentage}%
                      </td>

                      {/* Band Rating (Auto color coded) */}
                      <td className="p-2 border-r border-slate-100">
                        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold border ${matchedBand?.bgClass || 'bg-slate-50 text-slate-500'}`}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: matchedBand?.color }}></span>
                          {evaluated.band}
                        </span>
                      </td>

                      {/* Remarks */}
                      <td className="p-2 text-slate-400 text-[11px] truncate max-w-[200px]" title={evaluated.remarks}>
                        {evaluated.remarks}
                      </td>

                    </tr>
                  );
                })}
                {classStudents.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400 font-mono">
                      No active students found in Grade {assessment.gradeLevel} Section {assessment.section}. Please add students first in Student Setup.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sidebar Summary & Live Analytics */}
        <div className="space-y-6">
          
          {/* Performance Summary Cards (Satisfies "PERFORMANCE SUMMARY: Excellent, Good, Satisfactory...") */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              Performance Band Summaries
            </h3>

            <div className="space-y-2.5">
              {bands.slice().reverse().map(b => {
                const plist = categorizedStudents[b.name] || [];
                return (
                  <div key={b.name} className={`p-3 rounded-xl border flex flex-col justify-between ${b.bgClass}`}>
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-xs">{b.name}</span>
                      <span className="text-[10px] bg-white/60 border border-current/20 rounded px-1.5 py-0.2 font-bold font-mono">
                        {b.min}-{b.max} marks
                      </span>
                    </div>
                    
                    <div className="flex justify-between items-end mt-2">
                      {/* Pupil list previews */}
                      <div className="text-[10px] text-slate-600/80 max-w-[170px] truncate leading-tight font-medium">
                        {plist.length > 0 
                          ? plist.map(p => `${p.name.split(' ')[0]} (${p.score})`).join(', ') 
                          : 'No pupil registered here.'}
                      </div>
                      <div className="text-right font-mono text-xs shrink-0 pl-1">
                        <span className="text-base font-bold">{plist.length}</span> pupil
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Stats Summary */}
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-3.5">
            <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              Cohort Statistics Index
            </h3>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Highest score</span>
                <span className="text-base font-bold font-mono text-slate-800">{statistics.highest}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Lowest score</span>
                <span className="text-base font-bold font-mono text-slate-800">{statistics.lowest}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Mean (Average)</span>
                <span className="text-base font-bold font-mono text-slate-800">{statistics.mean}</span>
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-medium">Standard Dev.</span>
                <span className="text-base font-bold font-mono text-slate-800">{statistics.stdDev}</span>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-slate-500 font-medium">Checkpoint Pass Mark (&ge; Satisfactory)</span>
                <span className="font-bold font-mono text-slate-700">&ge; {bands.find(b => b.name === 'Satisfactory')?.min || 21} pts</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${statistics.passingPercentage}%` }}
                ></div>
              </div>
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>Passing: {statistics.passingPercentage}%</span>
                <span>Failure: {statistics.failurePercentage}%</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
