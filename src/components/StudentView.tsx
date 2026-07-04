/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  Users, Plus, Upload, Download, Search, Edit2, Trash2, 
  UserPlus, FileCheck2, AlertTriangle, AlertCircle, RefreshCw 
} from 'lucide-react';
import { Student, GradeLevel, Subject, evaluateScore } from '../types';

interface StudentViewProps {
  students: Student[];
  grades: GradeLevel[];
  subjects: Subject[];
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onAddMultipleStudents: (students: Omit<Student, 'id'>[]) => {
    imported: number;
    duplicates: number;
    errors: string[];
  };
  onUpdateStudent: (id: string, updated: Partial<Student>) => void;
  onDeleteStudent: (id: string) => void;
}

export default function StudentView({
  students,
  grades,
  subjects = [],
  onAddStudent,
  onAddMultipleStudents,
  onUpdateStudent,
  onDeleteStudent
}: StudentViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGradeFilter, setSelectedGradeFilter] = useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('');
  const [importResults, setImportResults] = useState<{
    imported: number;
    duplicates: number;
    errors: string[];
  } | null>(null);

  // Manual Add Form States
  const [showForm, setShowForm] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  
  const [classNum, setClassNum] = useState('16');
  const [stuNum, setStuNum] = useState('');
  const [nickname, setNickname] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('Male');
  const [dob, setDob] = useState('2013-05-15');
  const [nationality, setNationality] = useState('British');
  const [status, setStatus] = useState('Active');
  const [gradeLevel, setGradeLevel] = useState(grades[0]?.name || '');
  const [section, setSection] = useState(grades[0]?.sections[0] || '');
  const [manualSubjectScores, setManualSubjectScores] = useState<Record<string, string>>({});

  // CSV Importer States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showImportArea, setShowImportArea] = useState(false);
  const [previewStudents, setPreviewStudents] = useState<Omit<Student, 'id'>[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Update sections when grade changes in manual form
  const handleGradeChange = (val: string) => {
    setGradeLevel(val);
    const selectedG = grades.find(g => g.name === val);
    if (selectedG && selectedG.sections.length > 0) {
      setSection(selectedG.sections[0]);
    } else {
      setSection('');
    }
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName || !lastName || !stuNum) {
      alert('Student Number, First Name, and Last Name are required.');
      return;
    }

    const parsedSubjectScores: Record<string, number> = {};
    Object.entries(manualSubjectScores).forEach(([subName, scoreVal]) => {
      const scoreStr = String(scoreVal || '');
      if (scoreStr.trim() !== '') {
        const val = parseFloat(scoreStr);
        if (!isNaN(val)) {
          parsedSubjectScores[subName] = val;
        }
      }
    });

    const payload = {
      classNumber: classNum.padStart(2, '0'),
      studentNumber: stuNum.trim().toUpperCase(),
      nickname: nickname.trim() || firstName,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      gender,
      dob,
      nationality: nationality.trim(),
      status,
      gradeLevel,
      section,
      subjectScores: Object.keys(parsedSubjectScores).length > 0 ? parsedSubjectScores : undefined
    };

    if (editingStudentId) {
      onUpdateStudent(editingStudentId, payload);
      setEditingStudentId(null);
    } else {
      // Check duplicate student number
      if (students.some(s => s.studentNumber === payload.studentNumber)) {
        alert('A student with this Student Number already exists in the database.');
        return;
      }
      onAddStudent(payload);
    }

    // Reset Form
    setShowForm(false);
    setStuNum('');
    setNickname('');
    setFirstName('');
    setLastName('');
    setManualSubjectScores({});
  };

  const handleEditClick = (s: Student) => {
    setEditingStudentId(s.id);
    setClassNum(s.classNumber);
    setStuNum(s.studentNumber);
    setNickname(s.nickname);
    setFirstName(s.firstName);
    setLastName(s.lastName);
    setGender(s.gender);
    setDob(s.dob);
    setNationality(s.nationality);
    setStatus(s.status);
    setGradeLevel(s.gradeLevel);
    setSection(s.section);
    
    const initialScores: Record<string, string> = {};
    if (s.subjectScores) {
      Object.entries(s.subjectScores).forEach(([subName, score]) => {
        initialScores[subName] = String(score);
      });
    }
    setManualSubjectScores(initialScores);
    setShowForm(true);
  };

  // Option 2: Excel / CSV template downloader
  const handleDownloadTemplate = () => {
    const headers = [
      'Class Number',
      'Student Number',
      'Nickname',
      'First Name',
      'Last Name',
      'Gender',
      'Grade Level',
      'Section',
      'Status',
      ...subjects.map(s => s.name)
    ];
    const sampleRow = [
      '16',
      'STU-2025-016',
      'Penny',
      'Penelope',
      'Hofstadter',
      'Female',
      'Grade 7',
      'B',
      'Active',
      ...subjects.map(s => String(Math.floor(s.totalItems * 0.88)))
    ];
    const sampleRow2 = [
      '17',
      'STU-2025-017',
      'Quincy',
      'Quincy',
      'Adams',
      'Male',
      'Grade 7',
      'B',
      'Active',
      ...subjects.map(s => String(Math.floor(s.totalItems * 0.62)))
    ];

    const csvContent = [
      headers.join(','),
      sampleRow.join(','),
      sampleRow2.join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'checkpoint_student_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Option 2: Importer file upload handling
  const parseCSVFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text) return;

      const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length <= 1) {
        setImportErrors(['CSV file appears to be empty or contains headers only.']);
        return;
      }

      // Check headers
      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      // Allow lenient headers check (must contain at least student number, first name, last name, grade level, section)
      const hasReq = headers.includes('student number') && headers.includes('first name') && headers.includes('last name') && headers.includes('grade level') && headers.includes('section');
      if (!hasReq) {
        setImportErrors(['CSV structure invalid. Please ensure headers match: Class Number, Student Number, Nickname, First Name, Last Name, Gender, Grade Level, Section, Status.']);
        return;
      }

      const colIdx = {
        classNum: headers.indexOf('class number'),
        stuNum: headers.indexOf('student number'),
        nickname: headers.indexOf('nickname'),
        firstName: headers.indexOf('first name'),
        lastName: headers.indexOf('last name'),
        gender: headers.indexOf('gender'),
        gradeLevel: headers.indexOf('grade level'),
        section: headers.indexOf('section'),
        status: headers.indexOf('status')
      };

      // Detect any matching subject columns dynamically (case-insensitive & supports "math"/"mathematics" mapping)
      const subjectCols: { subjectName: string; index: number }[] = [];
      subjects.forEach(sub => {
        const subNameLower = sub.name.toLowerCase();
        let idx = headers.indexOf(subNameLower);
        if (idx === -1) {
          if (subNameLower === 'mathematics') {
            idx = headers.indexOf('math');
          } else if (subNameLower === 'math') {
            idx = headers.indexOf('mathematics');
          }
        }
        if (idx !== -1) {
          subjectCols.push({
            subjectName: sub.name,
            index: idx
          });
        }
      });

      const parsedList: Omit<Student, 'id'>[] = [];
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        // Simple comma split (lenient)
        const row = lines[i].split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
        
        if (row.length < 5) continue; // skip blank rows

        const sNum = row[colIdx.stuNum];
        const fName = row[colIdx.firstName];
        const lName = row[colIdx.lastName];
        const gL = row[colIdx.gradeLevel];
        const sec = row[colIdx.section];

        if (!sNum || !fName || !lName || !gL || !sec) {
          errors.push(`Row ${i + 1}: Missing critical attributes (Student Number, Names, Grade, or Section).`);
          continue;
        }

        // Validate Grade and Section presence
        const validGrade = grades.find(g => g.name.toLowerCase() === gL.toLowerCase());
        if (!validGrade) {
          errors.push(`Row ${i + 1}: Grade Level "${gL}" is not registered in Settings.`);
          continue;
        }
        
        const validSection = validGrade.sections.some(s => s.toLowerCase() === sec.toLowerCase());
        if (!validSection) {
          errors.push(`Row ${i + 1}: Section "${sec}" is not configured for ${validGrade.name}.`);
          continue;
        }

        // Parse subject scores dynamically from CSV row
        const subjectScores: Record<string, number> = {};
        subjectCols.forEach(col => {
          const valStr = row[col.index];
          if (valStr !== undefined && valStr !== '') {
            const num = parseFloat(valStr);
            if (!isNaN(num)) {
              subjectScores[col.subjectName] = num;
            }
          }
        });

        parsedList.push({
          classNumber: (row[colIdx.classNum] || String(i)).padStart(2, '0'),
          studentNumber: sNum.toUpperCase(),
          nickname: row[colIdx.nickname] || fName,
          firstName: fName,
          lastName: lName,
          gender: row[colIdx.gender] || 'Male',
          dob: '2013-06-15', // fallback
          nationality: 'British', // fallback
          status: row[colIdx.status] || 'Active',
          gradeLevel: validGrade.name,
          section: sec.toUpperCase(),
          subjectScores: Object.keys(subjectScores).length > 0 ? subjectScores : undefined
        });
      }

      setPreviewStudents(parsedList);
      setImportErrors(errors);
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      parseCSVFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      parseCSVFile(e.target.files[0]);
    }
  };

  const handleConfirmImport = () => {
    if (previewStudents.length === 0) return;
    const res = onAddMultipleStudents(previewStudents);
    setImportResults(res);
    setPreviewStudents([]);
    setShowImportArea(false);
    // Auto clear results after 8s
    setTimeout(() => {
      setImportResults(null);
    }, 8000);
  };

  // Instant filters
  const filteredStudents = students.filter(s => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      s.firstName.toLowerCase().includes(query) ||
      s.lastName.toLowerCase().includes(query) ||
      s.studentNumber.toLowerCase().includes(query) ||
      s.nickname.toLowerCase().includes(query);
    
    const matchesGrade = selectedGradeFilter ? s.gradeLevel === selectedGradeFilter : true;
    const matchesSection = selectedSectionFilter ? s.section === selectedSectionFilter : true;

    return matchesSearch && matchesGrade && matchesSection;
  });

  return (
    <div id="student_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5.5 h-5.5 text-blue-700" /> Student Profile Management
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Build student directories, download import formats, and manage pupil credentials.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setShowImportArea(!showImportArea);
              setShowForm(false);
              setImportResults(null);
            }}
            className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Import Excel/CSV List
          </button>
          <button
            id="btn_add_student_manual"
            onClick={() => {
              setShowForm(!showForm);
              setEditingStudentId(null);
              setShowImportArea(false);
            }}
            className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-md shadow-blue-700/10 transition flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" /> Add Student Manually
          </button>
        </div>
      </div>

      {/* Import Area (Option 2) */}
      {showImportArea && (
        <div id="import_drop_zone" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Upload className="w-4 h-4 text-slate-500" /> Excel/CSV Student Importer
            </h3>
            <button
              onClick={handleDownloadTemplate}
              className="text-xs text-blue-700 hover:underline font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Download Excel Template
            </button>
          </div>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${isDragging ? 'border-blue-600 bg-blue-50' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/50'}`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv"
              className="hidden"
            />
            <Upload className="w-10 h-10 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">Drag & Drop student template here or click to browse</p>
            <p className="text-[10px] text-slate-400 mt-1">Accepts comma-separated .csv templates</p>
          </div>

          {importErrors.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs space-y-1.5">
              <p className="font-bold flex items-center gap-1">
                <AlertTriangle className="w-4 h-4 shrink-0" /> Errors found in CSV structure:
              </p>
              <ul className="list-disc list-inside space-y-0.5">
                {importErrors.slice(0, 4).map((err, i) => <li key={i}>{err}</li>)}
                {importErrors.length > 4 && <li>...and {importErrors.length - 4} more validation issues.</li>}
              </ul>
            </div>
          )}

          {previewStudents.length > 0 && (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-600 font-semibold">
                  Preview Before Import ({previewStudents.length} Students Ready)
                </span>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded text-xs font-bold shadow transition cursor-pointer"
                >
                  Confirm Import Registries
                </button>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 sticky top-0 text-slate-400 font-mono uppercase text-[9px]">
                    <tr className="border-b border-slate-200">
                      <th className="p-2">Class No.</th>
                      <th className="p-2">Student Number</th>
                      <th className="p-2">First Name</th>
                      <th className="p-2">Last Name</th>
                      <th className="p-2">Grade Level</th>
                      <th className="p-2">Section</th>
                      {subjects.map(sub => (
                        <th key={sub.id} className="p-2 text-center">{sub.name}</th>
                      ))}
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewStudents.map((s, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2 font-mono">{s.classNumber}</td>
                        <td className="p-2 font-mono font-bold text-slate-800">{s.studentNumber}</td>
                        <td className="p-2">{s.firstName}</td>
                        <td className="p-2">{s.lastName}</td>
                        <td className="p-2">{s.gradeLevel}</td>
                        <td className="p-2 font-mono font-bold">{s.section}</td>
                        {subjects.map(sub => {
                          const score = s.subjectScores?.[sub.name];
                          if (score !== undefined) {
                            const evalResult = evaluateScore(score, sub.totalItems, s.gradeLevel, sub.name);
                            let badgeStyle = 'bg-slate-100 text-slate-700';
                            if (evalResult.band === 'Excellent') badgeStyle = 'bg-green-50 text-green-700 border border-green-100';
                            else if (evalResult.band === 'Good') badgeStyle = 'bg-blue-50 text-blue-700 border border-blue-100';
                            else if (evalResult.band === 'Satisfactory') badgeStyle = 'bg-yellow-50 text-yellow-800 border border-yellow-100';
                            else if (evalResult.band === 'Basic') badgeStyle = 'bg-gray-100 text-gray-700 border border-gray-200';
                            else if (evalResult.band === 'Needs Improvement') badgeStyle = 'bg-red-50 text-red-700 border border-red-100';

                            return (
                              <td key={sub.id} className="p-2 text-center whitespace-nowrap">
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className="font-mono font-bold text-slate-800">{score} <span className="text-[8px] text-slate-400 font-normal">/ {sub.totalItems}</span></span>
                                  <span className={`px-1 py-0.2 rounded text-[7px] font-bold ${badgeStyle}`}>
                                    {evalResult.band}
                                  </span>
                                </div>
                              </td>
                            );
                          }
                          return (
                            <td key={sub.id} className="p-2 text-center text-slate-300 font-mono italic">
                              -
                            </td>
                          );
                        })}
                        <td className="p-2">
                          <span className="bg-emerald-50 text-emerald-700 rounded px-1.5 py-0.5 text-[9px] font-bold">
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Entry Form */}
      {showForm && (
        <div id="student_manual_form" className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2">
            {editingStudentId ? 'Modify Student Profile' : 'Register New Student Profile'}
          </h3>

          <form onSubmit={handleSaveStudent} className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Class Number</label>
              <input
                type="text"
                value={classNum}
                onChange={(e) => setClassNum(e.target.value)}
                placeholder="16"
                className="w-full border border-slate-200 rounded-lg p-2 focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Student Number</label>
              <input
                type="text"
                value={stuNum}
                onChange={(e) => setStuNum(e.target.value)}
                placeholder="STU-2025-016"
                className="w-full border border-slate-200 rounded-lg p-2 focus:ring-1 focus:ring-blue-500 uppercase"
                required
                disabled={!!editingStudentId}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Nickname</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Penny"
                className="w-full border border-slate-200 rounded-lg p-2 focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">First Name</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Penelope"
                className="w-full border border-slate-200 rounded-lg p-2 focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Hofstadter"
                className="w-full border border-slate-200 rounded-lg p-2 focus:ring-1 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Date of Birth</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Nationality</label>
              <input
                type="text"
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                placeholder="British"
                className="w-full border border-slate-200 rounded-lg p-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Grade Level Association</label>
              <select
                value={gradeLevel}
                onChange={(e) => handleGradeChange(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 bg-white"
              >
                {grades.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Class Section</label>
              <select
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 bg-white"
              >
                {grades.find(g => g.name === gradeLevel)?.sections.map(sec => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full border border-slate-200 rounded-lg p-2 bg-white"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            
            {subjects.length > 0 && (
              <div className="md:col-span-4 border-t border-slate-100 pt-3 mt-1">
                <span className="block font-semibold text-slate-700 mb-2 font-mono uppercase tracking-wider text-[10px]">
                  Subject Raw Scores (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {subjects.map(sub => (
                    <div key={sub.id}>
                      <label className="block font-semibold text-slate-500 mb-1">
                        {sub.name} (Max {sub.totalItems} pts)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={sub.totalItems}
                        value={manualSubjectScores[sub.name] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setManualSubjectScores(prev => ({
                            ...prev,
                            [sub.name]: val
                          }));
                        }}
                        placeholder={`e.g. ${Math.floor(sub.totalItems * 0.8)}`}
                        className="w-full border border-slate-200 rounded-lg p-2 focus:ring-1 focus:ring-blue-500 font-mono font-bold"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="md:col-span-4 flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg font-semibold cursor-pointer hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-semibold shadow shadow-blue-700/15 cursor-pointer"
              >
                {editingStudentId ? 'Update Student Profile' : 'Save Student Registry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Success Import indicator */}
      {importResults && (
        <div id="import_summary_indicator" className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl text-xs space-y-2 text-emerald-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <FileCheck2 className="w-5 h-5 text-emerald-600" />
            <span>Imported Successfully</span>
          </div>
          <div className="grid grid-cols-3 gap-2 py-1 text-center font-mono bg-white/50 rounded-lg border border-emerald-100">
            <div>
              <span className="text-[10px] text-slate-400 block font-sans">Total Imported</span>
              <span className="text-base font-bold text-emerald-700">{importResults.imported}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-sans">Duplicate Skipped</span>
              <span className="text-base font-bold text-amber-700">{importResults.duplicates}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-sans">Unresolved Rows</span>
              <span className="text-base font-bold text-red-700">{importResults.errors.length}</span>
            </div>
          </div>
          {importResults.errors.length > 0 && (
            <div className="mt-2 text-red-700 bg-red-50 p-2.5 rounded-lg text-[11px]">
              <p className="font-bold flex items-center gap-1 mb-1">
                <AlertCircle className="w-3.5 h-3.5" /> Skip logs:
              </p>
              <ul className="list-disc list-inside">
                {importResults.errors.slice(0, 3).map((err, i) => <li key={i}>{err}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Filtering Actions */}
      <div id="student_filters" className="bg-white border border-slate-100 p-4 rounded-xl shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
            <Search className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="Search nickname, ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white text-slate-700"
          />
        </div>

        <div>
          <select
            value={selectedGradeFilter}
            onChange={(e) => {
              setSelectedGradeFilter(e.target.value);
              setSelectedSectionFilter('');
            }}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-2.5 text-xs text-slate-600 focus:outline-none focus:bg-white"
          >
            <option value="">All Grade Levels</option>
            {grades.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
          </select>
        </div>

        <div>
          <select
            value={selectedSectionFilter}
            onChange={(e) => setSelectedSectionFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-2.5 text-xs text-slate-600 focus:outline-none focus:bg-white"
            disabled={!selectedGradeFilter}
          >
            <option value="">All Sections</option>
            {grades.find(g => g.name === selectedGradeFilter)?.sections.map(sec => (
              <option key={sec} value={sec}>Section {sec}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end text-[10px] text-slate-400 font-mono">
          Showing {filteredStudents.length} of {students.length} students
        </div>
      </div>

      {/* Directory Table */}
      <div id="student_table_container" className="bg-white border border-slate-200/60 rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-400 font-mono uppercase text-[10px]">
              <tr>
                <th className="p-3">No.</th>
                <th className="p-3">Student Number</th>
                <th className="p-3">Nickname</th>
                <th className="p-3">Full Student Name</th>
                <th className="p-3">Gender</th>
                <th className="p-3">Grade / Section</th>
                {subjects.map(sub => (
                  <th key={sub.id} className="p-3 text-center">{sub.name}</th>
                ))}
                <th className="p-3">Nationality</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((s, idx) => (
                <tr key={s.id} className="hover:bg-slate-50/50 transition">
                  <td className="p-3 font-mono text-slate-500">{s.classNumber}</td>
                  <td className="p-3 font-mono font-bold text-slate-700">{s.studentNumber}</td>
                  <td className="p-3 font-semibold text-slate-800">{s.nickname}</td>
                  <td className="p-3">{s.lastName}, {s.firstName}</td>
                  <td className="p-3">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${s.gender === 'Female' ? 'bg-pink-50 text-pink-700 border border-pink-100' : 'bg-blue-50 text-blue-700 border border-blue-100'}`}>
                      {s.gender}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-medium font-mono">
                      {s.gradeLevel} - {s.section}
                    </span>
                  </td>
                  {subjects.map(sub => {
                    const score = s.subjectScores?.[sub.name];
                    if (score !== undefined) {
                      const evalResult = evaluateScore(score, sub.totalItems, s.gradeLevel, sub.name);
                      let badgeStyle = 'bg-slate-100 text-slate-700';
                      if (evalResult.band === 'Excellent') badgeStyle = 'bg-green-50 text-green-700 border border-green-100';
                      else if (evalResult.band === 'Good') badgeStyle = 'bg-blue-50 text-blue-700 border border-blue-100';
                      else if (evalResult.band === 'Satisfactory') badgeStyle = 'bg-yellow-50 text-yellow-800 border border-yellow-100';
                      else if (evalResult.band === 'Basic') badgeStyle = 'bg-gray-100 text-gray-700 border border-gray-200';
                      else if (evalResult.band === 'Needs Improvement') badgeStyle = 'bg-red-50 text-red-700 border border-red-100';

                      return (
                        <td key={sub.id} className="p-3 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="font-mono font-bold text-slate-800">{score} <span className="text-[9px] text-slate-400 font-normal">/ {sub.totalItems}</span></span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${badgeStyle}`}>
                              {evalResult.band}
                            </span>
                          </div>
                        </td>
                      );
                    }
                    return (
                      <td key={sub.id} className="p-3 text-center text-slate-300 font-mono italic">
                        -
                      </td>
                    );
                  })}
                  <td className="p-3 text-slate-500">{s.nationality}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${s.status === 'Active' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-gray-50 text-gray-400 border border-gray-100'}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-1 whitespace-nowrap">
                    <button
                      onClick={() => handleEditClick(s)}
                      className="p-1 text-slate-400 hover:text-blue-600 rounded hover:bg-blue-50 transition inline-flex items-center cursor-pointer"
                      title="Edit Profile"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Are you sure you want to delete ${s.firstName} ${s.lastName}?`)) {
                          onDeleteStudent(s.id);
                        }
                      }}
                      className="p-1 text-slate-400 hover:text-red-500 rounded hover:bg-red-50 transition inline-flex items-center cursor-pointer"
                      title="Delete Student"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={9 + subjects.length} className="p-8 text-center text-slate-400 font-mono">
                    No students match the current directory filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
