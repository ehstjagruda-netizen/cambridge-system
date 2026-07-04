/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  BarChart3, Medal, AlertOctagon, Printer, Search, 
  Layers, ChevronRight, HelpCircle, Trophy, HelpCircle as HelpIcon 
} from 'lucide-react';
import { 
  Assessment, Student, Subject, Score, AcademicYear, 
  evaluateScore, getPerformanceBands, calculateStatistics, AssessmentStats 
} from '../types';

interface AnalyticsViewProps {
  assessments: Assessment[];
  students: Student[];
  subjects: Subject[];
  scores: Score[];
  years: AcademicYear[];
}

export default function AnalyticsView({
  assessments,
  students,
  subjects,
  scores,
  years
}: AnalyticsViewProps) {
  const activeYear = years.find(y => y.isActive) || years[0];
  const activeYearAssessments = assessments.filter(a => a.academicYearId === activeYear?.id);
  
  // Selection filtering states
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(activeYearAssessments[0]?.id || '');
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  const activeAssessment = assessments.find(a => a.id === selectedAssessmentId);
  const activeSubject = activeAssessment ? subjects.find(s => s.id === activeAssessment.subjectId) : null;

  // Filter scores for selected assessment
  const activeScores = scores.filter(s => s.assessmentId === selectedAssessmentId);
  const activeScoreStudents = activeScores.map(sc => {
    const student = students.find(s => s.id === sc.studentId);
    return {
      scoreObj: sc,
      studentObj: student
    };
  }).filter(item => item.studentObj !== undefined);

  // Statistics
  const rawScoresList = activeScores.map(s => s.rawScore);
  const totalMaxScore = activeAssessment ? activeAssessment.totalScore : 50;
  const statistics = calculateStatistics(rawScoresList, totalMaxScore);
  const bands = getPerformanceBands(totalMaxScore);

  // 1. Top Performers (Top 10)
  const topPerformers = [...activeScoreStudents]
    .sort((a, b) => b.scoreObj.rawScore - a.scoreObj.rawScore)
    .slice(0, 10)
    .map((item, idx) => ({
      rank: idx + 1,
      name: `${item.studentObj!.firstName} ${item.studentObj!.lastName}`,
      score: item.scoreObj.rawScore,
      percentage: item.scoreObj.percentage,
      section: item.studentObj!.section,
      band: item.scoreObj.band
    }));

  // 2. Students Needing Intervention (Basic & Needs Improvement)
  const interventionStudents = activeScoreStudents
    .filter(item => item.scoreObj.band === 'Needs Improvement' || item.scoreObj.band === 'Basic')
    .sort((a, b) => a.scoreObj.rawScore - b.scoreObj.rawScore)
    .map(item => ({
      name: `${item.studentObj!.firstName} ${item.studentObj!.lastName}`,
      studentNumber: item.studentObj!.studentNumber,
      score: item.scoreObj.rawScore,
      percentage: item.scoreObj.percentage,
      band: item.scoreObj.band,
      section: item.studentObj!.section
    }));

  // Trigger browser printing of intervention list
  const handlePrintInterventions = () => {
    const printContent = document.getElementById('printable_intervention_area')?.innerHTML;
    const originalContent = document.body.innerHTML;
    if (printContent) {
      const win = window.open('', '', 'height=600,width=800');
      win?.document.write(`
        <html>
          <head>
            <title>Intervention List - ${activeAssessment?.name}</title>
            <style>
              body { font-family: sans-serif; padding: 20px; color: #334155; }
              h1 { font-size: 18px; font-weight: bold; margin-bottom: 5px; }
              table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 12px; }
              th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
              th { background-color: #f8fafc; font-weight: bold; }
              .band-badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; }
              .band-red { background-color: #fef2f2; color: #991b1b; border: 1px solid #fee2e2; }
              .band-gray { background-color: #f8fafc; color: #334155; border: 1px solid #e2e8f0; }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `);
      win?.document.close();
      win?.print();
    }
  };

  return (
    <div id="analytics_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5.5 h-5.5 text-blue-700" /> Assessment Analytics Suite
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review detailed live statistics, visual distributions, top performer lists, and generate intervention rosters.
          </p>
        </div>

        {/* Assessment selector dropdown */}
        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-semibold text-slate-500 font-sans whitespace-nowrap">Assessment Target:</label>
          <select
            value={selectedAssessmentId}
            onChange={(e) => setSelectedAssessmentId(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg py-1.5 px-3 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-sm"
          >
            {activeYearAssessments.map(a => (
              <option key={a.id} value={a.id}>{a.name} ({a.gradeLevel} - {a.section})</option>
            ))}
          </select>
        </div>
      </div>

      {activeAssessment ? (
        <>
          {/* Cohort Stats Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm">
              <span className="text-[10px] text-slate-400 block font-medium uppercase">Cohort Mean (Average)</span>
              <span className="text-xl font-bold text-slate-800 font-mono tracking-tight block mt-1">{statistics.mean}</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">{statistics.averagePercentage}% average mark</span>
            </div>
            <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm">
              <span className="text-[10px] text-slate-400 block font-medium uppercase">Cohort Median</span>
              <span className="text-xl font-bold text-slate-800 font-mono tracking-tight block mt-1">{statistics.median}</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Central boundary marker</span>
            </div>
            <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm">
              <span className="text-[10px] text-slate-400 block font-medium uppercase">Cohort Mode</span>
              <span className="text-xl font-bold text-slate-800 font-mono tracking-tight block mt-1">
                {statistics.mode.slice(0, 2).join(', ')}
                {statistics.mode.length > 2 ? '...' : ''}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Most common raw score</span>
            </div>
            <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm">
              <span className="text-[10px] text-slate-400 block font-medium uppercase">Standard Deviation</span>
              <span className="text-xl font-bold text-slate-800 font-mono tracking-tight block mt-1">{statistics.stdDev}</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Spread of marks variance</span>
            </div>
            <div className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm col-span-2 lg:col-span-1">
              <span className="text-[10px] text-slate-400 block font-medium uppercase">Assessment Range</span>
              <span className="text-xl font-bold text-slate-800 font-mono tracking-tight block mt-1">{statistics.range}</span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Max score gap: {statistics.highest} to {statistics.lowest}</span>
            </div>
          </div>

          {/* SVG Visualizations Grid (Bar & Pie Charts) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* SVG Bar Chart: Performance Distribution */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-semibold text-slate-900 border-b border-slate-100 pb-2 uppercase tracking-wider">
                Performance Band Distribution
              </h3>

              <div className="h-44 flex flex-col justify-end pt-4 relative">
                {rawScoresList.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">No score records logged.</div>
                ) : (
                  <div className="flex items-end justify-around h-full px-4 border-b border-slate-200">
                    {bands.map((b, index) => {
                      const count = statistics.distribution[b.name] || 0;
                      // Max percentage out of 1
                      const maxDistributionCount = Math.max(...Object.values(statistics.distribution), 1);
                      const barHeightPercent = (count / maxDistributionCount) * 80 + 5; // offset for 0
                      const isHovered = hoveredBarIndex === index;
                      
                      return (
                        <div key={b.name} className="flex flex-col items-center w-14 relative group">
                          {/* Tooltip on hover */}
                          <div className={`absolute top-[-30px] bg-slate-800 text-white text-[9px] font-mono py-1 px-2 rounded shadow-lg pointer-events-none transition-opacity duration-150 z-20 whitespace-nowrap ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
                            {count} Pupils ({b.min}-{b.max})
                          </div>

                          <div
                            className="w-10 rounded-t-md transition-all duration-200 relative cursor-pointer"
                            style={{ 
                              height: `${barHeightPercent}%`,
                              backgroundColor: b.color,
                              opacity: isHovered ? 1 : 0.85
                            }}
                            onMouseEnter={() => setHoveredBarIndex(index)}
                            onMouseLeave={() => setHoveredBarIndex(null)}
                          >
                            <div className="absolute top-1 left-0 right-0 text-[10px] font-bold text-white text-center">
                              {count}
                            </div>
                          </div>
                          <span className="text-[8px] text-slate-500 font-semibold text-center mt-2 w-16 block truncate" title={b.name}>
                            {b.name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* SVG Pie Chart: Achievement Levels */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-semibold text-slate-900 border-b border-slate-100 pb-2 uppercase tracking-wider">
                Cohort Achievement Share
              </h3>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-2">
                {rawScoresList.length === 0 ? (
                  <div className="h-40 flex items-center justify-center text-xs text-slate-400 font-mono">No score records logged.</div>
                ) : (
                  <>
                    <div className="relative w-36 h-36 shrink-0">
                      <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
                        {(() => {
                          let angleAccumulator = 0;
                          return bands.map(b => {
                            const count = statistics.distribution[b.name] || 0;
                            if (count === 0) return null;
                            const percentageVal = count / rawScoresList.length;
                            const angle = percentageVal * 360;
                            
                            const x1 = 100 + 60 * Math.cos((angleAccumulator * Math.PI) / 180);
                            const y1 = 100 + 60 * Math.sin((angleAccumulator * Math.PI) / 180);
                            
                            angleAccumulator += angle;
                            
                            const x2 = 100 + 60 * Math.cos((angleAccumulator * Math.PI) / 180);
                            const y2 = 100 + 60 * Math.sin((angleAccumulator * Math.PI) / 180);
                            
                            const largeArc = angle > 180 ? 1 : 0;
                            return (
                              <path
                                key={b.name}
                                d={`M 100 100 L ${x1} ${y1} A 60 60 0 ${largeArc} 1 ${x2} ${y2} Z`}
                                fill={b.color}
                                opacity="0.9"
                                className="stroke-white stroke-2 hover:opacity-100 transition duration-150 cursor-pointer"
                              />
                            );
                          });
                        })()}
                        <circle cx="100" cy="100" r="25" fill="#ffffff" />
                      </svg>
                    </div>

                    <div className="flex-1 space-y-2 w-full text-xs">
                      {bands.slice().reverse().map(b => {
                        const count = statistics.distribution[b.name] || 0;
                        const pct = rawScoresList.length > 0 ? ((count / rawScoresList.length) * 100).toFixed(1) : '0.0';
                        return (
                          <div key={b.name} className="flex items-center justify-between p-1 hover:bg-slate-50 rounded">
                            <div className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: b.color }}></span>
                              <span className="text-slate-700 font-medium">{b.name}</span>
                            </div>
                            <span className="font-mono text-slate-500 font-bold">{count} ({pct}%)</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

          </div>

          {/* Leaders & Interventions Layout (Leaderboards + printable intervention panels) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            
            {/* Top Performers (Trophy list) */}
            <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500" /> Top 10 High Performers
                </h3>
                <span className="text-[10px] bg-blue-50 border border-blue-100 rounded px-2 text-blue-700 font-bold font-mono">
                  Excellent &amp; Good Bands
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-mono uppercase text-[9px] pb-2">
                      <th className="pb-2 text-center w-10">Rank</th>
                      <th className="pb-2">Student Name</th>
                      <th className="pb-2 text-center">Raw Score</th>
                      <th className="pb-2 text-center">Percentage</th>
                      <th className="pb-2 text-center">Section</th>
                      <th className="pb-2 text-right">Performance Band</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {topPerformers.map(t => {
                      const matchedBand = bands.find(b => b.name === t.band);
                      return (
                        <tr key={t.rank} className="hover:bg-slate-50/50 transition">
                          <td className="py-2.5 text-center font-mono font-bold text-slate-800">
                            {t.rank === 1 ? '🥇' : t.rank === 2 ? '🥈' : t.rank === 3 ? '🥉' : `#${t.rank}`}
                          </td>
                          <td className="py-2.5 font-semibold text-slate-800">{t.name}</td>
                          <td className="py-2.5 text-center font-mono font-bold text-slate-700">{t.score}</td>
                          <td className="py-2.5 text-center font-mono font-semibold text-slate-500">{t.percentage}%</td>
                          <td className="py-2.5 text-center font-mono font-bold">{t.section}</td>
                          <td className="py-2.5 text-right">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${matchedBand?.bgClass || 'bg-slate-50 text-slate-400'}`}>
                              {t.band}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {topPerformers.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-slate-400 font-mono">No performer logs available.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Students needing Intervention (Basic & Needs Improvement) */}
            <div id="printable_intervention_area" className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2 no-print">
                <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <AlertOctagon className="w-4 h-4 text-red-500 animate-pulse" /> Pupils Needing Intervention
                </h3>
                <button
                  onClick={handlePrintInterventions}
                  disabled={interventionStudents.length === 0}
                  className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 rounded text-[10px] font-bold border border-red-100 flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Intervention List
                </button>
              </div>

              {/* Header block when printing */}
              <div className="print-only hidden">
                <h1>Cambridge Checkpoint Assessment - Targeted Pupil Intervention List</h1>
                <p style={{ fontSize: '11px', color: '#64748b' }}>
                  <strong>Assessment Schema:</strong> {activeAssessment.name} &bull; 
                  <strong>Grade:</strong> {activeAssessment.gradeLevel} Section {activeAssessment.section} &bull;
                  <strong>Maximum Marks:</strong> {activeAssessment.totalScore}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-mono uppercase text-[9px] pb-2">
                      <th className="pb-2">Student Number</th>
                      <th className="pb-2">Student Name</th>
                      <th className="pb-2 text-center">Score</th>
                      <th className="pb-2 text-center">Percentage</th>
                      <th className="pb-2 text-center">Section</th>
                      <th className="pb-2 text-right">Assessment Band</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {interventionStudents.map(i => {
                      const matchedBand = bands.find(b => b.name === i.band);
                      return (
                        <tr key={i.studentNumber} className="hover:bg-slate-50/50 transition">
                          <td className="py-2.5 font-mono text-slate-500">{i.studentNumber}</td>
                          <td className="py-2.5 font-semibold text-slate-800">{i.name}</td>
                          <td className="py-2.5 text-center font-mono font-bold text-red-700">{i.score}</td>
                          <td className="py-2.5 text-center font-mono font-semibold text-slate-500">{i.percentage}%</td>
                          <td className="py-2.5 text-center font-mono font-bold">{i.section}</td>
                          <td className="py-2.5 text-right">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${matchedBand?.bgClass || 'bg-slate-50 text-slate-400'}`}>
                              {i.band}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {interventionStudents.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400 font-mono">
                          🎉 Outstanding cohort! No students currently fall under the "Basic" or "Needs Improvement" thresholds.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        </>
      ) : (
        <div className="bg-slate-50 rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400 font-mono text-xs">
          No assessments logged yet. Set up a scheme and scores to begin.
        </div>
      )}

    </div>
  );
}
