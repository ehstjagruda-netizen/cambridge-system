/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, LayoutDashboard, CalendarRange, Layers, 
  Users, BookOpen, BookOpenCheck, BarChart3, FileSpreadsheet, 
  Settings, HelpCircle, LogOut, Menu, X, Globe, MapPin, Sparkles, UserCheck
} from 'lucide-react';

// Import Views
import LoginView from './components/LoginView';
import DashboardView from './components/DashboardView';
import AcademicYearView from './components/AcademicYearView';
import GradeSectionView from './components/GradeSectionView';
import StudentView from './components/StudentView';
import SubjectView from './components/SubjectView';
import AssessmentView from './components/AssessmentView';
import ScoreEntryView from './components/ScoreEntryView';
import AnalyticsView from './components/AnalyticsView';
import ReportsView from './components/ReportsView';
import SettingsView from './components/SettingsView';
import HelpView from './components/HelpView';

// Import Types & Mock registries
import { 
  AcademicYear, GradeLevel, Student, Subject, Assessment, Score, SchoolSettings, evaluateScore 
} from './types';
import { 
  DEFAULT_ACADEMIC_YEARS, DEFAULT_GRADE_LEVELS, DEFAULT_SUBJECTS, 
  DEFAULT_STUDENTS, DEFAULT_ASSESSMENTS, DEFAULT_SETTINGS, initializeDefaultScores 
} from './demoData';

export default function App() {
  // Authentication states
  const [currentUser, setCurrentUser] = useState<{ email: string } | null>(null);

  // Platform database states
  const [years, setYears] = useState<AcademicYear[]>(DEFAULT_ACADEMIC_YEARS);
  const [grades, setGrades] = useState<GradeLevel[]>(DEFAULT_GRADE_LEVELS);
  const [students, setStudents] = useState<Student[]>(DEFAULT_STUDENTS);
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [assessments, setAssessments] = useState<Assessment[]>(DEFAULT_ASSESSMENTS);
  const [scores, setScores] = useState<Score[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>(DEFAULT_SETTINGS);

  // Navigation controller
  const [currentView, setCurrentView] = useState<string>('dashboard');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Load default score metrics on startup
  useEffect(() => {
    setScores(initializeDefaultScores());
  }, []);

  // Sync state modifications: ACADEMIC YEARS
  const handleAddYear = (name: string) => {
    const newY: AcademicYear = {
      id: `ay-${Date.now()}`,
      name,
      isActive: years.length === 0 ? true : false
    };
    setYears([...years, newY]);
  };

  const handleSetActiveYear = (id: string) => {
    setYears(prev => prev.map(y => ({
      ...y,
      isActive: y.id === id
    })));
  };

  const handleDeleteYear = (id: string) => {
    setYears(prev => prev.filter(y => y.id !== id));
  };

  // Sync state modifications: GRADE LEVELS
  const handleAddGrade = (name: string, sections: string[]) => {
    const newG: GradeLevel = {
      id: `g-${Date.now()}`,
      name,
      sections
    };
    setGrades([...grades, newG]);
  };

  const handleUpdateSections = (id: string, sections: string[]) => {
    setGrades(prev => prev.map(g => g.id === id ? { ...g, sections } : g));
  };

  const handleDeleteGrade = (id: string) => {
    setGrades(prev => prev.filter(g => g.id !== id));
  };

  // Sync state modifications: STUDENTS
  const handleAddStudent = (newS: Omit<Student, 'id'>) => {
    let studentNumber = newS.studentNumber;
    if (!studentNumber) {
      const serial = students.length + 1;
      const currentYearStr = new Date().getFullYear();
      studentNumber = `STU-${currentYearStr}-${serial.toString().padStart(3, '0')}`;
    }
    
    const student: Student = {
      ...newS,
      id: `st-${Date.now()}`,
      studentNumber
    };
    setStudents([...students, student]);
  };

  const handleAddMultipleStudents = (newStudents: Omit<Student, 'id'>[]) => {
    const errors: string[] = [];
    let imported = 0;
    let duplicates = 0;

    const existingNumbers = new Set(students.map(s => s.studentNumber));
    const added: Student[] = [];

    newStudents.forEach((s, idx) => {
      let studentNumber = s.studentNumber;
      if (!studentNumber) {
        const serial = students.length + added.length + 1;
        const currentYearStr = new Date().getFullYear();
        studentNumber = `STU-${currentYearStr}-${serial.toString().padStart(3, '0')}`;
      }

      if (existingNumbers.has(studentNumber)) {
        duplicates++;
      } else {
        added.push({
          ...s,
          id: `st-imported-${Date.now()}-${idx}`,
          studentNumber
        });
        existingNumbers.add(studentNumber);
        imported++;
      }
    });

    if (added.length > 0) {
      setStudents(prev => [...prev, ...added]);
    }

    return {
      imported,
      duplicates,
      errors
    };
  };

  const handleUpdateStudent = (id: string, updated: Partial<Student>) => {
    setStudents(prev => prev.map(s => s.id === id ? { ...s, ...updated } : s));
  };

  const handleDeleteStudent = (id: string) => {
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  // Sync state modifications: SUBJECTS
  const handleAddSubject = (name: string, totalItems: number) => {
    const newSub: Subject = {
      id: `sub-${Date.now()}`,
      name,
      totalItems
    };
    setSubjects([...subjects, newSub]);
  };

  const handleDeleteSubject = (id: string) => {
    setSubjects(prev => prev.filter(s => s.id !== id));
  };

  // Sync state modifications: ASSESSMENTS
  const handleAddAssessment = (ass: Omit<Assessment, 'id' | 'dateCreated'>) => {
    const newAss: Assessment = {
      ...ass,
      id: `as-${Date.now()}`,
      dateCreated: new Date().toISOString().split('T')[0]
    };
    setAssessments([...assessments, newAss]);
  };

  const handleDeleteAssessment = (id: string) => {
    setAssessments(prev => prev.filter(a => a.id !== id));
    setScores(prev => prev.filter(s => s.assessmentId !== id));
  };

  // Sync state modifications: SCORE SPREADSHEETS (Auto save to React State)
  const handleSaveScores = (assessmentId: string, updatedScores: { studentId: string, rawScore: number }[]) => {
    const assessment = assessments.find(a => a.id === assessmentId);
    if (!assessment) return;

    // Create a working map of the updated items
    const updatedMap = new Map(updatedScores.map(x => [x.studentId, x.rawScore]));

    setScores(prev => {
      // 1. Keep all scores that do NOT belong to this assessment
      const filtered = prev.filter(s => s.assessmentId !== assessmentId);

      // 2. Add or map scores for current students in this assessment
      const newItems = updatedScores.map(sc => {
        const evalVal = evaluateScore(sc.rawScore, assessment.totalScore);
        return {
          id: `sc-${assessmentId}-${sc.studentId}`,
          assessmentId,
          studentId: sc.studentId,
          rawScore: sc.rawScore,
          percentage: evalVal.percentage,
          band: evalVal.band,
          remarks: evalVal.remarks
        };
      });

      return [...filtered, ...newItems];
    });
  };

  // Sidebar navigation menu options
  const navItems = [
    { id: 'dashboard', label: 'Dashboard Control', icon: LayoutDashboard },
    { id: 'academicYear', label: 'Academic Years', icon: CalendarRange },
    { id: 'gradeLevels', label: 'Grade & Sections', icon: Layers },
    { id: 'students', label: 'Students Master', icon: Users },
    { id: 'subjects', label: 'Subject Registries', icon: BookOpen },
    { id: 'assessments', label: 'Assessment Setup', icon: BookOpenCheck },
    { id: 'analytics', label: 'Analytics Suite', icon: BarChart3 },
    { id: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet },
    { id: 'settings', label: 'School Settings', icon: Settings },
    { id: 'help', label: 'Platform Help', icon: HelpCircle },
  ];

  // Render sub views
  const renderMainView = () => {
    switch (currentView) {
      case 'dashboard':
        return (
          <DashboardView 
            years={years}
            grades={grades}
            students={students}
            subjects={subjects}
            assessments={assessments}
            scores={scores}
            settings={settings}
            onNavigate={(view) => {
              const map: Record<string, string> = {
                'Assessments': 'assessments',
                'Reports': 'reports'
              };
              setCurrentView(map[view] || 'dashboard');
            }}
            onSelectAssessment={(assId) => {
              setSelectedAssessmentId(assId);
              setCurrentView('scoreEntry');
            }}
          />
        );
      case 'academicYear':
        return (
          <AcademicYearView 
            years={years} 
            onAddYear={handleAddYear} 
            onSetActiveYear={handleSetActiveYear} 
            onDeleteYear={handleDeleteYear} 
          />
        );
      case 'gradeLevels':
        return (
          <GradeSectionView 
            grades={grades} 
            onAddGrade={handleAddGrade} 
            onDeleteGrade={handleDeleteGrade} 
            onUpdateSections={handleUpdateSections}
          />
        );
      case 'students':
        return (
          <StudentView 
            students={students} 
            grades={grades} 
            subjects={subjects}
            onAddStudent={handleAddStudent} 
            onAddMultipleStudents={handleAddMultipleStudents}
            onUpdateStudent={handleUpdateStudent} 
            onDeleteStudent={handleDeleteStudent} 
          />
        );
      case 'subjects':
        return (
          <SubjectView 
            subjects={subjects} 
            grades={grades}
            onAddSubject={handleAddSubject} 
            onDeleteSubject={handleDeleteSubject} 
          />
        );
      case 'assessments':
        return (
          <AssessmentView 
            assessments={assessments} 
            years={years} 
            grades={grades} 
            subjects={subjects} 
            onAddAssessment={handleAddAssessment} 
            onDeleteAssessment={handleDeleteAssessment} 
            onSelectAssessment={(id) => {
              setSelectedAssessmentId(id);
              setCurrentView('scoreEntry');
            }}
          />
        );
      case 'scoreEntry':
        return (
          <ScoreEntryView 
            assessmentId={selectedAssessmentId} 
            assessments={assessments} 
            students={students} 
            subjects={subjects} 
            scores={scores} 
            years={years}
            onSaveScores={handleSaveScores} 
            onBack={() => setCurrentView('assessments')} 
          />
        );
      case 'analytics':
        return (
          <AnalyticsView 
            assessments={assessments} 
            students={students} 
            subjects={subjects} 
            scores={scores} 
            years={years} 
          />
        );
      case 'reports':
        return (
          <ReportsView 
            years={years} 
            grades={grades} 
            students={students} 
            subjects={subjects} 
            assessments={assessments} 
            scores={scores} 
            settings={settings} 
          />
        );
      case 'settings':
        return (
          <SettingsView 
            settings={settings} 
            years={years} 
            onUpdateSettings={setSettings} 
          />
        );
      case 'help':
        return <HelpView />;
      default:
        return <div className="text-center py-12 text-xs font-mono text-slate-400">Section placeholder</div>;
    }
  };

  // Redirect to Login if authenticated context is null
  if (!currentUser) {
    return <LoginView onLogin={(email) => setCurrentUser({ email })} />;
  }

  return (
    <div id="main_layout_wrapper" className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans overflow-x-hidden antialiased text-slate-700">
      
      {/* Mobile Header Bar */}
      <header className="md:hidden bg-slate-900 text-white p-4 flex justify-between items-center z-40 sticky top-0 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="text-xl shrink-0">{settings.schoolLogo}</span>
          <span className="text-sm font-bold tracking-tight truncate max-w-[170px]">
            {settings.schoolName}
          </span>
        </div>
        <button 
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1 hover:bg-slate-800 rounded transition cursor-pointer"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Persistence Sidebar Menu Nav */}
      <aside 
        id="navigation_sidebar" 
        className={`fixed inset-y-0 left-0 bg-slate-900 text-slate-300 w-64 md:w-60 lg:w-64 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 transition-transform duration-200 z-50 md:sticky md:h-screen flex flex-col justify-between border-r border-slate-800`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Institution Header Identity */}
          <div className="p-6 bg-slate-950 flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-500 rounded-md flex items-center justify-center font-bold text-white text-lg shrink-0 shadow-sm shadow-blue-500/20">
              {settings.schoolLogo || 'C'}
            </div>
            <div className="leading-none overflow-hidden">
              <span className="block text-xs font-bold text-blue-400 uppercase tracking-widest truncate">{settings.schoolName}</span>
              <span className="block text-sm font-semibold text-white mt-0.5">Assessment Portal</span>
            </div>
          </div>

          {/* Navigation link list */}
          <nav className="p-4 space-y-1">
            <div className="text-slate-500 text-[10px] uppercase font-bold tracking-wider mb-2 px-3">Main Menu</div>
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentView === item.id || (item.id === 'assessments' && currentView === 'scoreEntry');
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentView(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2.5 cursor-pointer ${
                    isActive 
                      ? 'bg-blue-600/10 text-blue-400 border-l-4 border-blue-500 font-bold shadow-sm shadow-blue-500/5' 
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5 shrink-0 opacity-80" /> {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User context footer and logout */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/20">
          <div className="flex items-center justify-between p-2 rounded-lg bg-slate-850 border border-slate-800/60">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center text-white font-bold font-sans text-xs shrink-0">
                {settings.teacherName.charAt(0)}
              </div>
              <div className="space-y-0.5 overflow-hidden">
                <span className="text-xs font-semibold text-white block truncate">{settings.teacherName}</span>
                <span className="text-[10px] text-slate-500 italic block truncate">{currentUser.email}</span>
              </div>
            </div>

            <button
              onClick={() => setCurrentUser(null)}
              className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded transition cursor-pointer"
              title="Logout Instructor Session"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Panel Frame */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top identity bar (visible on desktop) */}
        <header className="hidden md:flex bg-white border-b border-slate-200/60 h-14 px-6 items-center justify-between z-30 shrink-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Globe className="w-4 h-4 text-slate-300" /> 
            <span>Cambridge Checkpoint Information System</span>
            <span className="text-slate-300">&bull;</span>
            <MapPin className="w-4 h-4 text-slate-300" />
            <span className="truncate max-w-[300px]">{settings.schoolAddress}</span>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400 font-mono">Academic Term:</span>
            <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded font-bold font-mono">
              {years.find(y => y.isActive)?.name || 'N/A'}
            </span>
          </div>
        </header>

        {/* Dynamic page area with micro-shadowing card frame */}
        <div className="p-4 md:p-6 lg:p-8 flex-1 overflow-y-auto max-w-7xl w-full mx-auto">
          {['dashboard', 'analytics', 'reports'].includes(currentView) ? (
            renderMainView()
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm">
              {renderMainView()}
            </div>
          )}
        </div>
      </main>

    </div>
  );
}
