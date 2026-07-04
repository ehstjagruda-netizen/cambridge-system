/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AcademicYear, GradeLevel, Student, Subject, Assessment, Score, SchoolSettings, evaluateScore } from './types';

export const DEFAULT_ACADEMIC_YEARS: AcademicYear[] = [
  { id: 'ay-2025', name: '2025-2026', isActive: true },
  { id: 'ay-2026', name: '2026-2027', isActive: false },
];

export const DEFAULT_GRADE_LEVELS: GradeLevel[] = [
  { id: 'g-7', name: 'Grade 7', sections: ['A', 'B', 'C'] },
  { id: 'g-8', name: 'Grade 8', sections: ['A', 'B'] },
  { id: 'g-9', name: 'Grade 9', sections: ['A'] },
  { id: 'g-10', name: 'Grade 10', sections: ['A', 'B'] },
];

export const DEFAULT_SUBJECTS: Subject[] = [
  { id: 'sub-math', name: 'Mathematics', totalItems: 50 },
  { id: 'sub-eng', name: 'English', totalItems: 42 },
  { id: 'sub-sci', name: 'Science', totalItems: 40 },
  { id: 'sub-gp', name: 'Global Perspectives', totalItems: 50 },
  { id: 'sub-ict', name: 'ICT', totalItems: 40 },
];

export const DEFAULT_STUDENTS: Student[] = [
  { id: 'st-01', classNumber: '01', studentNumber: 'STU-2025-001', nickname: 'Alex', firstName: 'Alexander', lastName: 'Wright', gender: 'Male', dob: '2013-04-12', nationality: 'British', status: 'Active', gradeLevel: 'Grade 7', section: 'A', subjectScores: { 'Mathematics': 48, 'English': 38, 'Science': 35 } },
  { id: 'st-02', classNumber: '02', studentNumber: 'STU-2025-002', nickname: 'Bella', firstName: 'Belinda', lastName: 'Chen', gender: 'Female', dob: '2013-08-22', nationality: 'Singaporean', status: 'Active', gradeLevel: 'Grade 7', section: 'A', subjectScores: { 'Mathematics': 42, 'English': 40, 'Science': 37 } },
  { id: 'st-03', classNumber: '03', studentNumber: 'STU-2025-003', nickname: 'Charlie', firstName: 'Charles', lastName: 'Davis', gender: 'Male', dob: '2013-11-05', nationality: 'Australian', status: 'Active', gradeLevel: 'Grade 7', section: 'A', subjectScores: { 'Mathematics': 32, 'English': 30, 'Science': 28 } },
  { id: 'st-04', classNumber: '04', studentNumber: 'STU-2025-004', nickname: 'Diana', firstName: 'Diana', lastName: 'Prince', gender: 'Female', dob: '2013-01-30', nationality: 'American', status: 'Active', gradeLevel: 'Grade 7', section: 'A', subjectScores: { 'Mathematics': 25, 'English': 22, 'Science': 24 } },
  { id: 'st-05', classNumber: '05', studentNumber: 'STU-2025-005', nickname: 'Ethan', firstName: 'Ethan', lastName: 'Hunt', gender: 'Male', dob: '2013-05-18', nationality: 'Canadian', status: 'Active', gradeLevel: 'Grade 7', section: 'A', subjectScores: { 'Mathematics': 15, 'English': 18, 'Science': 12 } },
  { id: 'st-06', classNumber: '06', studentNumber: 'STU-2025-006', nickname: 'Fiona', firstName: 'Fiona', lastName: 'Gallagher', gender: 'Female', dob: '2013-09-14', nationality: 'Irish', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-07', classNumber: '07', studentNumber: 'STU-2025-007', nickname: 'Gabe', firstName: 'Gabriel', lastName: 'Silva', gender: 'Male', dob: '2013-02-27', nationality: 'Brazilian', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-08', classNumber: '08', studentNumber: 'STU-2025-008', nickname: 'Hannah', firstName: 'Hannah', lastName: 'Abbott', gender: 'Female', dob: '2013-07-09', nationality: 'British', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-09', classNumber: '09', studentNumber: 'STU-2025-009', nickname: 'Ian', firstName: 'Ian', lastName: 'Malcolm', gender: 'Male', dob: '2013-10-15', nationality: 'New Zealander', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-10', classNumber: '10', studentNumber: 'STU-2025-010', nickname: 'Julia', firstName: 'Julia', lastName: 'Roberts', gender: 'Female', dob: '2013-03-03', nationality: 'American', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-11', classNumber: '11', studentNumber: 'STU-2025-011', nickname: 'Kevin', firstName: 'Kevin', lastName: 'Hart', gender: 'Male', dob: '2013-06-21', nationality: 'South African', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-12', classNumber: '12', studentNumber: 'STU-2025-012', nickname: 'Lily', firstName: 'Lily', lastName: 'Evans', gender: 'Female', dob: '2013-12-01', nationality: 'British', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-13', classNumber: '13', studentNumber: 'STU-2025-013', nickname: 'Manny', firstName: 'Manuel', lastName: 'Delgado', gender: 'Male', dob: '2013-04-29', nationality: 'Colombian', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-14', classNumber: '14', studentNumber: 'STU-2025-014', nickname: 'Nina', firstName: 'Nina', lastName: 'Simone', gender: 'Female', dob: '2013-08-08', nationality: 'French', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  { id: 'st-15', classNumber: '15', studentNumber: 'STU-2025-015', nickname: 'Oliver', firstName: 'Oliver', lastName: 'Twist', gender: 'Male', dob: '2013-11-19', nationality: 'British', status: 'Active', gradeLevel: 'Grade 7', section: 'A' },
  
  // Grade 7 Section B
  { id: 'st-16', classNumber: '01', studentNumber: 'STU-2025-016', nickname: 'Penny', firstName: 'Penelope', lastName: 'Hofstadter', gender: 'Female', dob: '2013-02-12', nationality: 'American', status: 'Active', gradeLevel: 'Grade 7', section: 'B' },
  { id: 'st-17', classNumber: '02', studentNumber: 'STU-2025-017', nickname: 'Quincy', firstName: 'Quincy', lastName: 'Adams', gender: 'Male', dob: '2013-05-05', nationality: 'American', status: 'Active', gradeLevel: 'Grade 7', section: 'B' },
  { id: 'st-18', classNumber: '03', studentNumber: 'STU-2025-018', nickname: 'Ruby', firstName: 'Ruby', lastName: 'Rose', gender: 'Female', dob: '2013-10-10', nationality: 'Australian', status: 'Active', gradeLevel: 'Grade 7', section: 'B' },
  
  // Grade 8 Section A
  { id: 'st-19', classNumber: '01', studentNumber: 'STU-2025-019', nickname: 'Sam', firstName: 'Samuel', lastName: 'Winchester', gender: 'Male', dob: '2012-01-24', nationality: 'American', status: 'Active', gradeLevel: 'Grade 8', section: 'A' },
  { id: 'st-20', classNumber: '02', studentNumber: 'STU-2025-020', nickname: 'Tina', firstName: 'Tina', lastName: 'Turner', gender: 'Female', dob: '2012-11-26', nationality: 'Swiss', status: 'Active', gradeLevel: 'Grade 8', section: 'A' }
];

export const DEFAULT_ASSESSMENTS: Assessment[] = [
  {
    id: 'as-math-pt1',
    academicYearId: 'ay-2025',
    gradeLevel: 'Grade 7',
    section: 'A',
    subjectId: 'sub-math',
    name: 'Checkpoint Practice Test 1',
    totalScore: 50,
    dateCreated: '2026-02-15'
  },
  {
    id: 'as-math-mid',
    academicYearId: 'ay-2025',
    gradeLevel: 'Grade 7',
    section: 'A',
    subjectId: 'sub-math',
    name: 'Midterm Mock Examination',
    totalScore: 50,
    dateCreated: '2026-03-20'
  },
  {
    id: 'as-eng-sim',
    academicYearId: 'ay-2025',
    gradeLevel: 'Grade 7',
    section: 'A',
    subjectId: 'sub-eng',
    name: 'Checkpoint Simulation',
    totalScore: 42,
    dateCreated: '2026-04-10'
  },
  {
    id: 'as-sci-fin',
    academicYearId: 'ay-2025',
    gradeLevel: 'Grade 7',
    section: 'A',
    subjectId: 'sub-sci',
    name: 'Science Final Examination',
    totalScore: 40,
    dateCreated: '2026-06-18'
  }
];

export const DEFAULT_SCORES: Score[] = [];

// Helper to auto-populate scores for our default assessments using realistic distributions
const rawMathPT1 = [45, 41, 38, 35, 32, 28, 24, 21, 18, 15, 12, 8, 5, 43, 30]; // for st-01 to st-15
const rawMathMid = [46, 42, 39, 36, 30, 27, 23, 19, 15, 12, 10, 6, 4, 45, 29];
const rawEngSim  = [39, 35, 34, 31, 28, 24, 22, 19, 16, 13, 11, 7, 4, 38, 26]; // 42 score max
const rawSciFin  = [36, 33, 31, 29, 27, 22, 20, 18, 14, 11, 9, 6, 3, 35, 24]; // 40 score max

// Generate standard scores
export function initializeDefaultScores() {
  const scores: Score[] = [];
  const g7aStudents = DEFAULT_STUDENTS.filter(s => s.gradeLevel === 'Grade 7' && s.section === 'A');
  
  g7aStudents.forEach((student, index) => {
    // 1. Math Practice Test 1
    const s1 = rawMathPT1[index] !== undefined ? rawMathPT1[index] : 25;
    const eval1 = evaluateScore(s1, 50);
    scores.push({
      id: `sc-math-pt1-${student.id}`,
      assessmentId: 'as-math-pt1',
      studentId: student.id,
      rawScore: s1,
      percentage: eval1.percentage,
      band: eval1.band,
      remarks: eval1.remarks
    });

    // 2. Math Midterm
    const s2 = rawMathMid[index] !== undefined ? rawMathMid[index] : 24;
    const eval2 = evaluateScore(s2, 50);
    scores.push({
      id: `sc-math-mid-${student.id}`,
      assessmentId: 'as-math-mid',
      studentId: student.id,
      rawScore: s2,
      percentage: eval2.percentage,
      band: eval2.band,
      remarks: eval2.remarks
    });

    // 3. English Simulation
    const s3 = rawEngSim[index] !== undefined ? rawEngSim[index] : 20;
    const eval3 = evaluateScore(s3, 42);
    scores.push({
      id: `sc-eng-sim-${student.id}`,
      assessmentId: 'as-eng-sim',
      studentId: student.id,
      rawScore: s3,
      percentage: eval3.percentage,
      band: eval3.band,
      remarks: eval3.remarks
    });

    // 4. Science Final
    const s4 = rawSciFin[index] !== undefined ? rawSciFin[index] : 18;
    const eval4 = evaluateScore(s4, 40);
    scores.push({
      id: `sc-sci-fin-${student.id}`,
      assessmentId: 'as-sci-fin',
      studentId: student.id,
      rawScore: s4,
      percentage: eval4.percentage,
      band: eval4.band,
      remarks: eval4.remarks
    });
  });

  return scores;
}

export const DEFAULT_SETTINGS: SchoolSettings = {
  schoolName: 'Cambridge International Academy',
  schoolLogo: '🎓',
  schoolAddress: '100 University Ave, Cambridge, United Kingdom',
  teacherName: 'Dr. Sarah Jenkins',
  colors: {
    excellent: '#22c55e',
    good: '#3b82f6',
    satisfactory: '#eab308',
    basic: '#6b7280',
    needsImprovement: '#ef4444'
  }
};
