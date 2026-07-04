/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { 
  GraduationCap, Layers, Users, BookOpen, FileSpreadsheet, 
  Percent, ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, Calendar, BookOpenCheck
} from 'lucide-react';
import { AcademicYear, GradeLevel, Student, Subject, Assessment, Score, SchoolSettings, calculateStatistics } from '../types';

interface DashboardViewProps {
  years: AcademicYear[];
  grades: GradeLevel[];
  students: Student[];
  subjects: Subject[];
  assessments: Assessment[];
  scores: Score[];
  settings: SchoolSettings;
  onNavigate: (view: string) => void;
  onSelectAssessment: (id: string) => void;
}

export default function DashboardView({
  years,
  grades,
  students,
  subjects,
  assessments,
  scores,
  settings,
  onNavigate,
  onSelectAssessment
}: DashboardViewProps) {
  const [hoveredPieIndex, setHoveredPieIndex] = useState<number | null>(null);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  // Active Year calculations
  const activeYear = years.find(y => y.isActive) || years[0];
  const activeYearAssessments = assessments.filter(a => a.academicYearId === activeYear?.id);
  
  // Calculate aggregate metrics
  const totalGrades = grades.length;
  const totalSections = grades.reduce((acc, g) => acc + g.sections.length, 0);
  const totalStudents = students.filter(s => s.status === 'Active').length;
  const totalSubjects = subjects.length;
  const totalAssessments = activeYearAssessments.length;

  // Compute stats across ALL scores in active year
  const activeAssessmentIds = activeYearAssessments.map(a => a.id);
  const activeScores = scores.filter(s => activeAssessmentIds.includes(s.assessmentId));
  
  const allPercentages = activeScores.map(s => s.percentage);
  const avgScorePercent = allPercentages.length > 0 
    ? parseFloat((allPercentages.reduce((acc, p) => acc + p, 0) / allPercentages.length).toFixed(1)) 
    : 0;
  const maxScorePercent = allPercentages.length > 0 ? Math.max(...allPercentages) : 0;
  const minScorePercent = allPercentages.length > 0 ? Math.min(...allPercentages) : 0;

  // 1. Overall Performance Distribution for Pie Chart
  const distribution = {
    Excellent: 0,
    Good: 0,
    Satisfactory: 0,
    Basic: 0,
    'Needs Improvement': 0
  };
  activeScores.forEach(s => {
    if (s.band in distribution) {
      distribution[s.band]++;
    }
  });

  const totalScoredCount = activeScores.length || 1;
  const pieData = [
    { name: 'Excellent', count: distribution.Excellent, color: settings.colors.excellent, textClass: 'text-green-600' },
    { name: 'Good', count: distribution.Good, color: settings.colors.good, textClass: 'text-blue-600' },
    { name: 'Satisfactory', count: distribution.Satisfactory, color: settings.colors.satisfactory, textClass: 'text-yellow-600' },
    { name: 'Basic', count: distribution.Basic, color: settings.colors.basic, textClass: 'text-gray-500' },
    { name: 'Needs Improvement', count: distribution['Needs Improvement'], color: settings.colors.needsImprovement, textClass: 'text-red-600' }
  ].filter(d => d.count > 0);

  // 2. Subject comparison
  const subjectAverages = subjects.map(sub => {
    const subAssIds = activeYearAssessments.filter(a => a.subjectId === sub.id).map(a => a.id);
    const subScores = scores.filter(s => subAssIds.includes(s.assessmentId));
    const subAvg = subScores.length > 0
      ? parseFloat((subScores.reduce((acc, s) => acc + s.percentage, 0) / subScores.length).toFixed(1))
      : 0;
    return { name: sub.name, average: subAvg, count: subScores.length };
  }).filter(s => s.count > 0);

  // 3. Grade Level averages
  const gradeAverages = grades.map(g => {
    const gAssIds = activeYearAssessments.filter(a => a.gradeLevel === g.name).map(a => a.id);
    const gScores = scores.filter(s => gAssIds.includes(s.assessmentId));
    const gAvg = gScores.length > 0
      ? parseFloat((gScores.reduce((acc, s) => acc + s.percentage, 0) / gScores.length).toFixed(1))
      : 0;
    return { name: g.name, average: gAvg, count: gScores.length };
  }).filter(g => g.count > 0);

  // 4. Trend over time (recent 5 assessments)
  const recentAssessmentsForTrend = [...activeYearAssessments]
    .sort((a, b) => new Date(a.dateCreated).getTime() - new Date(b.dateCreated).getTime())
    .slice(-5)
    .map(ass => {
      const assScores = scores.filter(s => s.assessmentId === ass.id);
      const avg = assScores.length > 0
        ? parseFloat((assScores.reduce((acc, s) => acc + s.percentage, 0) / assScores.length).toFixed(1))
        : 0;
      const sub = subjects.find(s => s.id === ass.subjectId)?.name || 'Subject';
      return { 
        name: ass.name, 
        average: avg, 
        subject: sub,
        date: new Date(ass.dateCreated).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      };
    });

  // KPI card configuration
  const kpis = [
    { id: 'kpi_grade_levels', title: 'Grade Levels', value: totalGrades, desc: 'Registered Grades', icon: GraduationCap, color: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
    { id: 'kpi_sections', title: 'Active Sections', value: totalSections, desc: 'Class Sections', icon: Layers, color: 'bg-sky-50 text-sky-700 border-sky-100' },
    { id: 'kpi_students', title: 'Active Students', value: totalStudents, desc: 'Enrolled & Verified', icon: Users, color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
    { id: 'kpi_subjects', title: 'Checkpoint Subjects', value: totalSubjects, desc: 'Cambridge Subjects', icon: BookOpen, color: 'bg-amber-50 text-amber-700 border-amber-100' },
    { id: 'kpi_assessments', title: 'Total Assessments', value: totalAssessments, desc: `In AY ${activeYear?.name || 'Active'}`, icon: BookOpenCheck, color: 'bg-violet-50 text-violet-700 border-violet-100' },
    { id: 'kpi_average_score', title: 'Average Score', value: `${avgScorePercent}%`, desc: 'Checkpoint Percentage', icon: Percent, color: 'bg-blue-50 text-blue-700 border-blue-100' },
    { id: 'kpi_highest_score', title: 'Highest Score', value: `${maxScorePercent}%`, desc: 'Top Performer Mark', icon: ArrowUpRight, color: 'bg-green-50 text-green-700 border-green-100' },
    { id: 'kpi_lowest_score', title: 'Lowest Score', value: `${minScorePercent}%`, desc: 'Performance Floor', icon: ArrowDownRight, color: 'bg-rose-50 text-rose-700 border-rose-100' }
  ];

  // Helper for generating SVG pie chart paths
  let accumulatedAngle = 0;
  const radius = 60;
  const cx = 100;
  const cy = 100;

  return (
    <div id="dashboard_view" className="space-y-6 font-sans">
      
      {/* Top Welcome Panel */}
      <div id="dashboard_welcome" className="bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 p-6 rounded-2xl text-white shadow-lg border border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-blue-500/20 text-blue-300 text-[10px] font-mono px-2.5 py-0.5 rounded-full border border-blue-500/30 uppercase tracking-widest font-bold">
              Institutional Portal
            </span>
            <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-mono px-2.5 py-0.5 rounded-full border border-emerald-500/30 uppercase tracking-widest font-bold">
              Active AY: {activeYear?.name || 'None'}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome Back, {settings.teacherName}!</h1>
          <p className="text-sm text-slate-300 max-w-xl mt-1">
            Analyze pupil marks, generate diagnostics, and export official reports aligned with the Cambridge Checkpoint grading thresholds.
          </p>
        </div>
        <div className="flex gap-3 shrink-0">
          <button 
            id="dash_btn_assessments"
            onClick={() => onNavigate('Assessments')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-md shadow-blue-600/20 transition-all cursor-pointer"
          >
            Manage Assessments
          </button>
          <button 
            id="dash_btn_reports"
            onClick={() => onNavigate('Reports')}
            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 border border-slate-600 text-white rounded-lg text-xs font-semibold shadow-md transition-all cursor-pointer"
          >
            Generate Report Card
          </button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div id="dashboard_kpis_grid" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(k => {
          const Icon = k.icon;
          return (
            <div id={k.id} key={k.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-center justify-between hover:shadow-md transition duration-200">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-tight block">{k.title}</span>
                <span className="text-2xl font-black text-slate-900 tracking-tight block">{k.value}</span>
                <span className="text-[10px] text-slate-500 font-medium block">{k.desc}</span>
              </div>
              <div className={`p-3 rounded-xl border shrink-0 ${k.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts section */}
      <div id="dashboard_charts_grid" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* 1. Overall Performance distribution Pie Chart */}
        <div id="chart_overall_perf" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Overall Checkpoint Band Distribution</h3>
              <p className="text-[10px] text-slate-400">Relative distribution across all assessments</p>
            </div>
            <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-mono">Live</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-2">
            {pieData.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-xs text-slate-400 font-mono">
                No active assessment marks logged yet.
              </div>
            ) : (
              <>
                {/* Custom SVG Pie Chart with interactive labels */}
                <div className="relative w-40 h-40 shrink-0">
                  <svg viewBox="0 0 200 200" className="w-full h-full transform -rotate-90">
                    {pieData.map((d, index) => {
                      const percentageVal = d.count / totalScoredCount;
                      const angle = percentageVal * 360;
                      
                      // Calculate coordinates
                      const x1 = cx + radius * Math.cos((accumulatedAngle * Math.PI) / 180);
                      const y1 = cy + radius * Math.sin((accumulatedAngle * Math.PI) / 180);
                      
                      accumulatedAngle += angle;
                      
                      const x2 = cx + radius * Math.cos((accumulatedAngle * Math.PI) / 180);
                      const y2 = cy + radius * Math.sin((accumulatedAngle * Math.PI) / 180);
                      
                      const largeArcFlag = angle > 180 ? 1 : 0;
                      
                      const pathData = `
                        M ${cx} ${cy}
                        L ${x1} ${y1}
                        A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}
                        Z
                      `;

                      const isHovered = hoveredPieIndex === index;
                      
                      return (
                        <path
                          key={d.name}
                          d={pathData}
                          fill={d.color}
                          opacity={hoveredPieIndex !== null ? (isHovered ? 1 : 0.6) : 0.9}
                          className="transition-all duration-200 cursor-pointer stroke-white stroke-2"
                          onMouseEnter={() => setHoveredPieIndex(index)}
                          onMouseLeave={() => setHoveredPieIndex(null)}
                        />
                      );
                    })}
                    {/* Inner hole for donut style */}
                    <circle cx="100" cy="100" r="30" fill="#ffffff" />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-lg font-bold text-slate-800">{activeScores.length}</span>
                    <span className="text-[9px] text-slate-400 font-medium uppercase tracking-wider">Scores</span>
                  </div>
                </div>

                {/* Legend list */}
                <div className="flex-1 space-y-2 w-full">
                  {pieData.map((d, index) => {
                    const pct = ((d.count / totalScoredCount) * 100).toFixed(1);
                    return (
                      <div 
                        key={d.name} 
                        className={`flex items-center justify-between p-2 rounded-lg text-xs transition-colors duration-150 cursor-pointer ${hoveredPieIndex === index ? 'bg-slate-50 font-medium' : ''}`}
                        onMouseEnter={() => setHoveredPieIndex(index)}
                        onMouseLeave={() => setHoveredPieIndex(null)}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }}></span>
                          <span className="text-slate-700">{d.name}</span>
                        </div>
                        <div className="text-right font-mono text-slate-500">
                          <span className="text-slate-800 font-bold mr-1">{d.count}</span>
                          <span className="text-[10px]">({pct}%)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 2. Subject Comparison Chart */}
        <div id="chart_subj_comp" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Subject Comparison (Average Marks)</h3>
              <p className="text-[10px] text-slate-400">Mean percentage scored in each subject</p>
            </div>
            <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-mono">Benchmark</span>
          </div>

          <div className="h-44 flex flex-col justify-end pt-4 relative">
            {subjectAverages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">
                No assessments scored yet to construct comparison.
              </div>
            ) : (
              <div className="flex items-end justify-around h-full px-4 border-b border-slate-200">
                {subjectAverages.map((sub, index) => {
                  const barHeightPercent = Math.max(8, sub.average); // minimal visible height
                  const isHovered = hoveredBarIndex === index;
                  return (
                    <div key={sub.name} className="flex flex-col items-center w-12 group relative">
                      {/* Tooltip on hover */}
                      <div className={`absolute top-[-30px] bg-slate-800 text-white text-[10px] font-mono py-1 px-2 rounded shadow-lg pointer-events-none transition-opacity duration-150 z-20 whitespace-nowrap ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
                        {sub.average}% Avg
                      </div>

                      <div 
                        className="w-8 bg-blue-600 hover:bg-blue-700 rounded-t-md transition-all duration-200 relative cursor-pointer"
                        style={{ 
                          height: `${barHeightPercent}%`,
                          backgroundColor: isHovered ? '#1d4ed8' : '#3b82f6'
                        }}
                        onMouseEnter={() => setHoveredBarIndex(index)}
                        onMouseLeave={() => setHoveredBarIndex(null)}
                      >
                        <div className="absolute top-1 left-0 right-0 text-[9px] font-bold text-white text-center">
                          {Math.round(sub.average)}%
                        </div>
                      </div>
                      <span className="text-[9px] text-slate-500 font-semibold text-center mt-2 truncate w-14 block" title={sub.name}>
                        {sub.name.split(' ')[0]}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* 3. Grade Level Comparison (Horizontal Bars) */}
        <div id="chart_grade_comp" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Grade Level Performance Check</h3>
              <p className="text-[10px] text-slate-400">Mean percentage score comparison per Grade Level</p>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">Section Aggregate</span>
          </div>

          <div className="space-y-3.5 pt-2">
            {gradeAverages.length === 0 ? (
              <div className="h-40 flex items-center justify-center text-xs text-slate-400 font-mono">
                Grade levels have no score data.
              </div>
            ) : (
              gradeAverages.map(g => (
                <div key={g.name} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">{g.name}</span>
                    <span className="font-mono text-slate-500 font-bold">{g.average}%</span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                      style={{ width: `${g.average}%` }}
                    ></div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* 4. Performance Trend line graph */}
        <div id="chart_perf_trend" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Chronological Performance Trend</h3>
              <p className="text-[10px] text-slate-400">Mean scores of recent 5 assessments</p>
            </div>
            <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-mono">Sequential</span>
          </div>

          <div className="h-40 pt-2 relative">
            {recentAssessmentsForTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 font-mono">
                No multi-assessment sequence records found.
              </div>
            ) : (
              <div className="w-full h-full flex flex-col justify-between">
                {/* SVG Line path */}
                <div className="flex-1 relative">
                  <svg viewBox="0 0 300 100" className="w-full h-full overflow-visible">
                    {/* Grid Lines */}
                    <line x1="0" y1="20" x2="300" y2="20" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="50" x2="300" y2="50" stroke="#f1f5f9" strokeWidth="1" />
                    <line x1="0" y1="80" x2="300" y2="80" stroke="#f1f5f9" strokeWidth="1" />
                    
                    {/* Dynamic coordinates for up to 5 points */}
                    {(() => {
                      const points = recentAssessmentsForTrend.map((t, idx) => {
                        const step = recentAssessmentsForTrend.length > 1 ? 300 / (recentAssessmentsForTrend.length - 1) : 300;
                        const x = idx * step;
                        // Score percentage mapped to 100 max height: top-left is 0,0, so: y = 100 - average
                        // Let's constrain height to 15-85 to fit beautifully
                        const y = 90 - (t.average / 100) * 80;
                        return { x, y, ...t };
                      });

                      // Construct cubic bezier path or simple line
                      let pathD = '';
                      points.forEach((p, idx) => {
                        if (idx === 0) pathD += `M ${p.x} ${p.y}`;
                        else pathD += ` L ${p.x} ${p.y}`;
                      });

                      return (
                        <>
                          {/* Smooth Line */}
                          <path 
                            d={pathD} 
                            fill="none" 
                            stroke="#0284c7" 
                            strokeWidth="2.5" 
                            className="transition-all duration-300" 
                          />
                          
                          {/* Point Markers */}
                          {points.map((p, idx) => (
                            <g key={idx} className="group cursor-pointer">
                              <circle 
                                cx={p.x} 
                                cy={p.y} 
                                r="4" 
                                fill="#ffffff" 
                                stroke="#0284c7" 
                                strokeWidth="2.5"
                                className="hover:r-6 transition-all"
                              />
                              <text 
                                x={p.x} 
                                y={p.y - 10} 
                                textAnchor="middle" 
                                className="text-[8px] font-bold font-mono fill-slate-700"
                              >
                                {p.average}%
                              </text>
                            </g>
                          ))}
                        </>
                      );
                    })()}
                  </svg>
                </div>

                {/* X Axis labels */}
                <div className="flex justify-between border-t border-slate-100 pt-2 px-1">
                  {recentAssessmentsForTrend.map((t, idx) => (
                    <div key={idx} className="text-center w-12">
                      <span className="text-[8px] font-bold text-slate-800 block truncate" title={t.name}>
                        {t.name}
                      </span>
                      <span className="text-[8px] text-slate-400 font-mono block">
                        {t.date}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Recent Activity Table & Log */}
      <div id="dashboard_activities" className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Recent Assessments Log */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm xl:col-span-2 space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent Assessments Log</h3>
              <p className="text-[10px] text-slate-400">Manage scores and edit logs directly</p>
            </div>
            <button 
              onClick={() => onNavigate('Assessments')}
              className="text-xs text-blue-600 hover:underline font-semibold"
            >
              View All
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-mono uppercase text-[10px]">
                  <th className="pb-2">Assessment Name</th>
                  <th className="pb-2">Subject</th>
                  <th className="pb-2">Grade / Section</th>
                  <th className="pb-2 text-center">Max Score</th>
                  <th className="pb-2 text-center">Date</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {activeYearAssessments.slice(-4).reverse().map(ass => {
                  const subName = subjects.find(s => s.id === ass.subjectId)?.name || 'Unknown';
                  return (
                    <tr key={ass.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 font-semibold text-slate-800">{ass.name}</td>
                      <td className="py-2.5 text-slate-600">{subName}</td>
                      <td className="py-2.5">
                        <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-medium font-mono">
                          {ass.gradeLevel} - {ass.section}
                        </span>
                      </td>
                      <td className="py-2.5 text-center font-mono font-bold text-slate-700">{ass.totalScore}</td>
                      <td className="py-2.5 text-center font-mono text-slate-500">{ass.dateCreated}</td>
                      <td className="py-2.5 text-right">
                        <button 
                          onClick={() => onSelectAssessment(ass.id)}
                          className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-[10px] font-bold cursor-pointer"
                        >
                          Enter Scores
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {activeYearAssessments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-4 text-center text-slate-400 font-mono">
                      No assessments recorded in this academic year.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Exports Log */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Recent Exports & Logs</h3>
              <p className="text-[10px] text-slate-400">Institutional transaction ledger</p>
            </div>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-start gap-3 text-xs">
              <div className="p-1.5 bg-emerald-50 rounded-lg border border-emerald-100 text-emerald-600 shrink-0 mt-0.5">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 flex-1">
                <p className="font-semibold text-slate-800">Mathematics PT1 Exported</p>
                <p className="text-[10px] text-slate-400">Excel format generated for Principal's Desk</p>
                <span className="text-[9px] text-slate-400 font-mono flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" /> Just now • Verified
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 text-xs">
              <div className="p-1.5 bg-sky-50 rounded-lg border border-sky-100 text-sky-600 shrink-0 mt-0.5">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 flex-1">
                <p className="font-semibold text-slate-800">15 Student Profiles Synced</p>
                <p className="text-[10px] text-slate-400">Grade 7 Section A directory initialized</p>
                <span className="text-[9px] text-slate-400 font-mono flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" /> 2 hours ago • Local DB
                </span>
              </div>
            </div>

            <div className="flex items-start gap-3 text-xs">
              <div className="p-1.5 bg-amber-50 rounded-lg border border-amber-100 text-amber-600 shrink-0 mt-0.5">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="space-y-0.5 flex-1">
                <p className="font-semibold text-slate-800">Academic Year 2025-2026 Set</p>
                <p className="text-[10px] text-slate-400">Configured as the institutional baseline</p>
                <span className="text-[9px] text-slate-400 font-mono flex items-center gap-1">
                  <Clock className="w-2.5 h-2.5" /> Today at 08:30 • {settings.teacherName}
                </span>
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
}
