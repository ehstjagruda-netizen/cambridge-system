/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { 
  FileSpreadsheet, FileDown, Printer, Users, User, 
  BookOpen, Layers, Award, Sparkles, CheckCircle2, ChevronRight, AlertCircle 
} from 'lucide-react';
import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Assessment, Student, GradeLevel, Subject, Score, AcademicYear, SchoolSettings, 
  getPerformanceBands, evaluateScore, calculateStatistics 
} from '../types';

interface ReportsViewProps {
  years: AcademicYear[];
  grades: GradeLevel[];
  students: Student[];
  subjects: Subject[];
  assessments: Assessment[];
  scores: Score[];
  settings: SchoolSettings;
}

export default function ReportsView({
  years,
  grades,
  students,
  subjects,
  assessments,
  scores,
  settings
}: ReportsViewProps) {
  const activeYear = years.find(y => y.isActive) || years[0];
  const activeYearAssessments = assessments.filter(a => a.academicYearId === activeYear?.id);

  // States for target generation
  const [reportType, setReportType] = useState<'individual' | 'section' | 'subject' | 'summary' | 'consolidated' | 'master'>('individual');
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(activeYearAssessments[0]?.id || '');
  const [selectedGradeConsolidated, setSelectedGradeConsolidated] = useState(grades[0]?.name || '');
  const [selectedSectionConsolidated, setSelectedSectionConsolidated] = useState(grades[0]?.sections[0] || '');
  
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');

  // Selected details
  const currentStudent = students.find(s => s.id === selectedStudentId);
  const currentAssessment = assessments.find(a => a.id === selectedAssessmentId);
  const currentSubject = currentAssessment ? subjects.find(s => s.id === currentAssessment.subjectId) : null;

  // 1. Data calculation for INDIVIDUAL student report
  const studentScoresList = scores.filter(sc => sc.studentId === selectedStudentId);
  const studentReportsData = studentScoresList.map(sc => {
    const ass = assessments.find(a => a.id === sc.assessmentId);
    const sub = ass ? subjects.find(s => s.id === ass.subjectId) : null;
    return {
      scoreObj: sc,
      assessmentName: ass?.name || 'Practice Checkpoint',
      subjectName: sub?.name || 'Core Curriculum',
      maxScore: ass?.totalScore || 50
    };
  });

  // 2. Data calculation for SECTION report
  const activeAssessmentScores = scores.filter(s => s.assessmentId === selectedAssessmentId);
  const sectionReportStudents = activeAssessmentScores.map(sc => {
    const student = students.find(s => s.id === sc.studentId);
    return {
      scoreObj: sc,
      studentObj: student
    };
  }).filter(item => item.studentObj !== undefined)
    .sort((a, b) => parseInt(a.studentObj!.classNumber, 10) - parseInt(b.studentObj!.classNumber, 10));

  const stats = calculateStatistics(
    activeAssessmentScores.map(s => s.rawScore), 
    currentAssessment?.totalScore || 50,
    currentAssessment?.gradeLevel,
    currentSubject?.name
  );

  const bands = getPerformanceBands(currentAssessment?.totalScore || 50, currentAssessment?.gradeLevel, currentSubject?.name);

  // Consolidated students filter
  const consolidatedStudents = students.filter(s => 
    s.gradeLevel === selectedGradeConsolidated && 
    s.section === selectedSectionConsolidated
  ).sort((a, b) => parseInt(a.classNumber, 10) - parseInt(b.classNumber, 10));

  // Generalized Multi-subject score resolver
  const getStudentSubjectScoreForGradeSection = (student: Student, subject: Subject, gradeName: string, sectionName: string) => {
    // Find assessments for this grade, section, and subject
    const subjectAssessments = assessments.filter(a => 
      a.gradeLevel === gradeName && 
      a.section === sectionName && 
      a.subjectId === subject.id
    );
    
    if (subjectAssessments.length > 0) {
      // Find the score for this student in any of these assessments
      const assessmentIds = subjectAssessments.map(a => a.id);
      const studentScores = scores.filter(sc => 
        sc.studentId === student.id && 
        assessmentIds.includes(sc.assessmentId)
      );
      
      if (studentScores.length > 0) {
        const totalRaw = studentScores.reduce((sum, sc) => sum + sc.rawScore, 0);
        const avgRaw = Math.round((totalRaw / studentScores.length) * 10) / 10;
        const totalScoreMax = subjectAssessments[0]?.totalScore || subject.totalItems;
        return {
          rawScore: avgRaw,
          totalScore: totalScoreMax,
          percentage: Math.round((avgRaw / totalScoreMax) * 100)
        };
      }
    }
    
    // Fallback to student's manual subjectScores if available
    const manualScore = student.subjectScores?.[subject.name];
    if (manualScore !== undefined) {
      return {
        rawScore: manualScore,
        totalScore: subject.totalItems,
        percentage: Math.round((manualScore / subject.totalItems) * 100)
      };
    }
    
    return null;
  };

  // Multi-subject score resolver for current section selection
  const getStudentSubjectScore = (student: Student, subject: Subject) => {
    return getStudentSubjectScoreForGradeSection(student, subject, selectedGradeConsolidated, selectedSectionConsolidated);
  };

  const getSubjectAnalysisData = (gradeName: string, sectionName: string, subject: Subject) => {
    const secStudents = students.filter(s => s.gradeLevel === gradeName && s.section === sectionName);
    
    const bands = {
      'Excellent': { count: 0, percent: 0, students: [] as string[] },
      'Good': { count: 0, percent: 0, students: [] as string[] },
      'Satisfactory': { count: 0, percent: 0, students: [] as string[] },
      'Basic': { count: 0, percent: 0, students: [] as string[] },
      'Needs Improvement': { count: 0, percent: 0, students: [] as string[] }
    };
    
    let scoredTotal = 0;
    
    secStudents.forEach(s => {
      const scoreInfo = getStudentSubjectScoreForGradeSection(s, subject, gradeName, sectionName);
      if (scoreInfo) {
        scoredTotal++;
        const pct = scoreInfo.percentage;
        const fullName = `${s.lastName}, ${s.firstName}`;
        
        if (pct >= 85) {
          bands['Excellent'].count++;
          bands['Excellent'].students.push(fullName);
        } else if (pct >= 70) {
          bands['Good'].count++;
          bands['Good'].students.push(fullName);
        } else if (pct >= 55) {
          bands['Satisfactory'].count++;
          bands['Satisfactory'].students.push(fullName);
        } else if (pct >= 40) {
          bands['Basic'].count++;
          bands['Basic'].students.push(fullName);
        } else {
          bands['Needs Improvement'].count++;
          bands['Needs Improvement'].students.push(fullName);
        }
      }
    });
    
    if (scoredTotal > 0) {
      Object.keys(bands).forEach(key => {
        const b = bands[key as keyof typeof bands];
        b.percent = Math.round((b.count / scoredTotal) * 100);
      });
    }
    
    return {
      bands,
      scoredTotal
    };
  };

  // MASTER MULTI-GRADE MULTI-SUBJECT EXCEL EXPORTER
  const handleExportMasterToExcel = async () => {
    setIsExportingExcel(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const navyColor = '1B365D';
      const borderThin: Partial<ExcelJS.Border> = { style: 'thin' as ExcelJS.BorderStyle, color: { argb: 'E2E8F0' } };
      const borderDouble: Partial<ExcelJS.Border> = { style: 'double' as ExcelJS.BorderStyle, color: { argb: 'CBD5E1' } };

      // SHEET 1: Master Student Matrix (All students in the school)
      const matrixSheet = workbook.addWorksheet('Master Cohort Matrix');
      matrixSheet.pageSetup.orientation = 'landscape';
      matrixSheet.pageSetup.fitToPage = true;

      // Header row
      matrixSheet.mergeCells('A1:O1');
      const row1 = matrixSheet.getCell('A1');
      row1.value = `${settings.schoolName.toUpperCase()} - MASTER GRADEBOOK`;
      row1.font = { name: 'Inter', size: 16, bold: true, color: { argb: 'FFFFFF' } };
      row1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navyColor } };
      row1.alignment = { vertical: 'middle', horizontal: 'center' };
      matrixSheet.getRow(1).height = 40;

      matrixSheet.mergeCells('A2:O2');
      const row2 = matrixSheet.getCell('A2');
      row2.value = `SCHOOL-WIDE MULTI-SUBJECT ACADEMIC LEDGER`;
      row2.font = { name: 'Inter', size: 11, bold: true, color: { argb: 'E2E8F0' } };
      row2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
      row2.alignment = { vertical: 'middle', horizontal: 'center' };
      matrixSheet.getRow(2).height = 25;

      // Metadata
      const metadata = [
        ['Lead Instructor:', settings.teacherName, '', 'Academic Year:', activeYear?.name],
        ['School Name:', settings.schoolName, '', 'Total Students:', `${students.length} Pupils`],
        ['Export Format:', 'Multi-Grade Master Ledger', '', 'Date Generated:', new Date().toLocaleDateString('en-US')]
      ];

      metadata.forEach((m, idx) => {
        const rowIdx = idx + 4;
        matrixSheet.getRow(rowIdx).height = 20;
        
        matrixSheet.getCell(`A${rowIdx}`).value = m[0];
        matrixSheet.getCell(`A${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        matrixSheet.getCell(`B${rowIdx}`).value = m[1];
        matrixSheet.getCell(`B${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '1E293B' } };
        
        matrixSheet.getCell(`D${rowIdx}`).value = m[2] ? '' : m[3];
        if (m[3]) {
          matrixSheet.getCell(`D${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
          matrixSheet.getCell(`E${rowIdx}`).value = m[4];
          matrixSheet.getCell(`E${rowIdx}`).font = { name: 'Inter', size: 10, color: { argb: '1E293B' } };
        }
      });

      matrixSheet.getRow(7).height = 10;

      // Headers for the giant table
      const masterHeaders = [
        'Grade', 'Section', 'Class No.', 'Student Number', 'Student Name', 'Gender'
      ];
      subjects.forEach(sub => {
        masterHeaders.push(`${sub.name} (Max ${sub.totalItems})`);
      });
      masterHeaders.push('Overall Average', 'Performance Band');

      const headerRow = matrixSheet.getRow(8);
      headerRow.height = 25;
      masterHeaders.forEach((val, colIdx) => {
        const cell = headerRow.getCell(colIdx + 1);
        cell.value = val;
        cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E293B' } };
        cell.border = { bottom: borderDouble, top: borderThin, left: borderThin, right: borderThin };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      matrixSheet.views = [{ state: 'frozen', xSplit: 5, ySplit: 8, activeCell: 'F9' }];

      // Sort all students by grade, section, and class number
      const sortedAllStudents = [...students].sort((a, b) => {
        const gradeComp = a.gradeLevel.localeCompare(b.gradeLevel);
        if (gradeComp !== 0) return gradeComp;
        const secComp = a.section.localeCompare(b.section);
        if (secComp !== 0) return secComp;
        return parseInt(a.classNumber, 10) - parseInt(b.classNumber, 10);
      });

      sortedAllStudents.forEach((student, sIdx) => {
        const rowIdx = sIdx + 9;
        const row = matrixSheet.getRow(rowIdx);
        row.height = 22;

        const rowValues: any[] = [
          student.gradeLevel,
          student.section,
          student.classNumber,
          student.studentNumber,
          `${student.lastName}, ${student.firstName}`,
          student.gender
        ];

        let totalPct = 0;
        let scoredCount = 0;

        subjects.forEach(sub => {
          const scoreInfo = getStudentSubjectScoreForGradeSection(student, sub, student.gradeLevel, student.section);
          if (scoreInfo) {
            totalPct += scoreInfo.percentage;
            scoredCount++;
            rowValues.push(`${scoreInfo.rawScore} pts (${scoreInfo.percentage}%)`);
          } else {
            rowValues.push('-');
          }
        });

        const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
        if (finalAvg !== null) {
          rowValues.push(`${finalAvg}%`);
          
          let finalBand = 'Basic';
          if (finalAvg >= 85) finalBand = 'Excellent';
          else if (finalAvg >= 70) finalBand = 'Good';
          else if (finalAvg >= 55) finalBand = 'Satisfactory';
          else if (finalAvg >= 40) finalBand = 'Basic';
          else finalBand = 'Needs Improvement';
          
          rowValues.push(finalBand);
        } else {
          rowValues.push('-');
          rowValues.push('-');
        }

        rowValues.forEach((val, colIdx) => {
          const cell = row.getCell(colIdx + 1);
          cell.value = val;
          cell.font = { name: 'Inter', size: 10, color: { argb: '334155' } };
          cell.border = { bottom: borderThin, top: borderThin, left: borderThin, right: borderThin };
          
          if (sIdx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
          }

          cell.alignment = { 
            vertical: 'middle', 
            horizontal: colIdx >= 5 ? 'center' : 'left' 
          };

          // Subject score coloring
          if (colIdx >= 6 && colIdx < 6 + subjects.length && val !== '-') {
            const pctMatch = val.match(/\((\d+)%\)/);
            if (pctMatch) {
              const pct = parseInt(pctMatch[1], 10);
              cell.font = { name: 'Inter', size: 9, bold: true };
              if (pct >= 85) cell.font.color = { argb: '15803D' };
              else if (pct >= 70) cell.font.color = { argb: '1D4ED8' };
              else if (pct >= 55) cell.font.color = { argb: 'A16207' };
              else if (pct >= 40) cell.font.color = { argb: '475569' };
              else cell.font.color = { argb: 'B91C1C' };
            }
          }

          // Average coloring
          if (colIdx === 6 + subjects.length) {
            cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: '1D4ED8' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
          }

          // Performance Band coloring
          if (colIdx === 7 + subjects.length) {
            cell.font = { name: 'Inter', size: 9, bold: true };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
            if (val === 'Excellent') cell.font.color = { argb: '15803D' };
            else if (val === 'Good') cell.font.color = { argb: '1D4ED8' };
            else if (val === 'Satisfactory') cell.font.color = { argb: 'A16207' };
            else if (val === 'Basic') cell.font.color = { argb: '475569' };
            else if (val === 'Needs Improvement') cell.font.color = { argb: 'B91C1C' };
          }
        });
      });

      matrixSheet.columns.forEach((column) => {
        let maxLen = 10;
        column.eachCell?.({ includeEmpty: true }, (cell) => {
          const valStr = cell.value ? cell.value.toString() : '';
          if (valStr.length > maxLen) {
            maxLen = Math.min(25, valStr.length);
          }
        });
        column.width = maxLen + 3;
      });

      // DYNAMIC INDIVIDUAL SHEETS FOR EACH GRADE + SECTION COMBO
      grades.forEach(grade => {
        grade.sections.forEach(secName => {
          const secStudents = students.filter(s => s.gradeLevel === grade.name && s.section === secName)
            .sort((a, b) => parseInt(a.classNumber, 10) - parseInt(b.classNumber, 10));

          if (secStudents.length === 0) return;

          const sheetName = `${grade.name.replace('Grade ', 'G')}-${secName}`;
          const sheet = workbook.addWorksheet(sheetName.substring(0, 31)); // limit 31 chars
          
          sheet.pageSetup.orientation = 'landscape';
          sheet.pageSetup.fitToPage = true;

          // Headers
          sheet.mergeCells('A1:L1');
          const sRow1 = sheet.getCell('A1');
          sRow1.value = `${settings.schoolName.toUpperCase()} - CONSOLIDATED LEDGER`;
          sRow1.font = { name: 'Inter', size: 14, bold: true, color: { argb: 'FFFFFF' } };
          sRow1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
          sRow1.alignment = { vertical: 'middle', horizontal: 'center' };
          sheet.getRow(1).height = 35;

          // Metadata block
          sheet.getCell('A3').value = 'Grade Level:';
          sheet.getCell('A3').font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
          sheet.getCell('B3').value = grade.name;
          sheet.getCell('B3').font = { name: 'Inter', size: 10, bold: true };

          sheet.getCell('D3').value = 'Section Placement:';
          sheet.getCell('D3').font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
          sheet.getCell('E3').value = secName;
          sheet.getCell('E3').font = { name: 'Inter', size: 10, bold: true };

          sheet.getCell('G3').value = 'Cohort Size:';
          sheet.getCell('G3').font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
          sheet.getCell('H3').value = `${secStudents.length} Students`;
          sheet.getCell('H3').font = { name: 'Inter', size: 10, bold: true };

          sheet.getRow(3).height = 20;
          sheet.getRow(4).height = 10;

          // Header Row
          const secHeaders = ['No.', 'Student Number', 'Student Name', 'Gender'];
          subjects.forEach(sub => {
            secHeaders.push(`${sub.name} (${sub.totalItems})`);
          });
          secHeaders.push('Average Pct', 'Band');

          const sHeaderRow = sheet.getRow(5);
          sHeaderRow.height = 25;
          secHeaders.forEach((val, colIdx) => {
            const cell = sHeaderRow.getCell(colIdx + 1);
            cell.value = val;
            cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: 'FFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navyColor } };
            cell.border = { bottom: borderDouble, top: borderThin, left: borderThin, right: borderThin };
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
          });

          // Records
          secStudents.forEach((student, sIdx) => {
            const rowIdx = sIdx + 6;
            const sRow = sheet.getRow(rowIdx);
            sRow.height = 20;

            const rowVals: any[] = [
              student.classNumber,
              student.studentNumber,
              `${student.lastName}, ${student.firstName}`,
              student.gender
            ];

            let totalPct = 0;
            let scoredCount = 0;

            subjects.forEach(sub => {
              const scoreInfo = getStudentSubjectScoreForGradeSection(student, sub, grade.name, secName);
              if (scoreInfo) {
                totalPct += scoreInfo.percentage;
                scoredCount++;
                rowVals.push(`${scoreInfo.rawScore} (${scoreInfo.percentage}%)`);
              } else {
                rowVals.push('-');
              }
            });

            const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
            if (finalAvg !== null) {
              rowVals.push(`${finalAvg}%`);
              
              let finalBand = 'Basic';
              if (finalAvg >= 85) finalBand = 'Excellent';
              else if (finalAvg >= 70) finalBand = 'Good';
              else if (finalAvg >= 55) finalBand = 'Satisfactory';
              else if (finalAvg >= 40) finalBand = 'Basic';
              else finalBand = 'Needs Improvement';
              
              rowVals.push(finalBand);
            } else {
              rowVals.push('-');
              rowVals.push('-');
            }

            rowVals.forEach((val, colIdx) => {
              const cell = sRow.getCell(colIdx + 1);
              cell.value = val;
              cell.font = { name: 'Inter', size: 10, color: { argb: '334155' } };
              cell.border = { bottom: borderThin, top: borderThin, left: borderThin, right: borderThin };
              
              if (sIdx % 2 === 1) {
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
              }

              cell.alignment = { 
                vertical: 'middle', 
                horizontal: colIdx >= 3 ? 'center' : 'left' 
              };

              if (colIdx >= 4 && colIdx < 4 + subjects.length && val !== '-') {
                const pctMatch = val.match(/\((\d+)%\)/);
                if (pctMatch) {
                  const pct = parseInt(pctMatch[1], 10);
                  cell.font = { name: 'Inter', size: 9, bold: true };
                  if (pct >= 85) cell.font.color = { argb: '15803D' };
                  else if (pct >= 70) cell.font.color = { argb: '1D4ED8' };
                  else if (pct >= 55) cell.font.color = { argb: 'A16207' };
                  else if (pct >= 40) cell.font.color = { argb: '475569' };
                  else cell.font.color = { argb: 'B91C1C' };
                }
              }

              if (colIdx === 4 + subjects.length) {
                cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: '1D4ED8' } };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
              }
              if (colIdx === 5 + subjects.length) {
                cell.font = { name: 'Inter', size: 9, bold: true };
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
                if (val === 'Excellent') cell.font.color = { argb: '15803D' };
                else if (val === 'Good') cell.font.color = { argb: '1D4ED8' };
                else if (val === 'Satisfactory') cell.font.color = { argb: 'A16207' };
                else if (val === 'Basic') cell.font.color = { argb: '475569' };
                else if (val === 'Needs Improvement') cell.font.color = { argb: 'B91C1C' };
              }
            });
          });

          sheet.columns.forEach((column) => {
            let maxLen = 10;
            column.eachCell?.({ includeEmpty: true }, (cell) => {
              const valStr = cell.value ? cell.value.toString() : '';
              if (valStr.length > maxLen) {
                maxLen = Math.min(25, valStr.length);
              }
            });
            column.width = maxLen + 3;
          });

          // APPEND ACHIEVEMENT BAND DISTRIBUTION & STUDENT DIRECTORY BY SUBJECT
          let startRow = 5 + secStudents.length + 3;
          
          sheet.mergeCells(`A${startRow}:L${startRow}`);
          const analysisHeader = sheet.getCell(`A${startRow}`);
          analysisHeader.value = `ACHIEVEMENT BAND DISTRIBUTION & STUDENT DIRECTORIES BY SUBJECT`;
          analysisHeader.font = { name: 'Inter', size: 11, bold: true, color: { argb: 'FFFFFF' } };
          analysisHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
          analysisHeader.alignment = { vertical: 'middle', horizontal: 'center' };
          sheet.getRow(startRow).height = 25;
          
          startRow += 2;
          
          subjects.forEach(sub => {
            const analysis = getSubjectAnalysisData(grade.name, secName, sub);
            
            sheet.mergeCells(`A${startRow}:L${startRow}`);
            const subTitle = sheet.getCell(`A${startRow}`);
            subTitle.value = `${sub.name.toUpperCase()} (Total Items: ${sub.totalItems})`;
            subTitle.font = { name: 'Inter', size: 10, bold: true, color: { argb: '1E293B' } };
            subTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
            subTitle.alignment = { vertical: 'middle', horizontal: 'left' };
            sheet.getRow(startRow).height = 20;
            
            startRow += 2;
            
            sheet.getCell(`A${startRow}`).value = 'Achievement Band';
            sheet.getCell(`A${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
            sheet.getCell(`B${startRow}`).value = 'Count';
            sheet.getCell(`B${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
            sheet.getCell(`C${startRow}`).value = 'Percent';
            sheet.getCell(`C${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
            sheet.getCell(`D${startRow}`).value = 'Distribution Bar Chart (█ = 5%)';
            sheet.getCell(`D${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
            sheet.getCell(`E${startRow}`).value = 'Student Directory (Students in this band)';
            sheet.getCell(`E${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
            
            sheet.getRow(startRow).height = 18;
            startRow++;
            
            const bandsKeys = ['Excellent', 'Good', 'Satisfactory', 'Basic', 'Needs Improvement'];
            bandsKeys.forEach(band => {
              const data = analysis.bands[band as keyof typeof analysis.bands];
              const numBlocks = Math.round(data.percent / 5);
              const barString = '█'.repeat(numBlocks);
              
              sheet.getCell(`A${startRow}`).value = band;
              sheet.getCell(`A${startRow}`).font = { name: 'Inter', size: 9, bold: true };
              
              sheet.getCell(`B${startRow}`).value = data.count;
              sheet.getCell(`B${startRow}`).font = { name: 'Inter', size: 9 };
              
              sheet.getCell(`C${startRow}`).value = `${data.percent}%`;
              sheet.getCell(`C${startRow}`).font = { name: 'Inter', size: 9, italic: true };
              
              sheet.getCell(`D${startRow}`).value = barString || '-';
              sheet.getCell(`D${startRow}`).font = { name: 'Inter', size: 9, bold: true };
              
              if (band === 'Excellent') sheet.getCell(`D${startRow}`).font.color = { argb: '16A34A' };
              else if (band === 'Good') sheet.getCell(`D${startRow}`).font.color = { argb: '2563EB' };
              else if (band === 'Satisfactory') sheet.getCell(`D${startRow}`).font.color = { argb: 'CA8A04' };
              else if (band === 'Basic') sheet.getCell(`D${startRow}`).font.color = { argb: '475569' };
              else if (band === 'Needs Improvement') sheet.getCell(`D${startRow}`).font.color = { argb: 'DC2626' };
              
              sheet.getCell(`E${startRow}`).value = data.students.length > 0 ? data.students.join(', ') : 'None';
              sheet.getCell(`E${startRow}`).font = { name: 'Inter', size: 9, color: { argb: '334155' } };
              
              ['A', 'B', 'C', 'D', 'E'].forEach(col => {
                sheet.getCell(`${col}${startRow}`).border = { bottom: borderThin, top: borderThin, left: borderThin, right: borderThin };
              });
              
              sheet.getRow(startRow).height = 18;
              startRow++;
            });
            
            startRow += 2;
          });
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Master_School_Academic_Ledger_${activeYear?.name.replace(/\s+/g, '_')}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setAlertMessage('Master School-Wide Academic Ledger downloaded successfully!');
      setTimeout(() => setAlertMessage(''), 4000);
    } catch (err: any) {
      console.error(err);
      setAlertMessage(`Master Excel Export failed: ${err.message}`);
    } finally {
      setIsExportingExcel(false);
    }
  };

  // MASTER MULTI-GRADE MULTI-SUBJECT PDF EXPORTER
  const handleExportMasterToPdf = () => {
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF('landscape', 'pt', 'a4');
      let pageCount = 0;

      // COVER PAGE
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(27, 54, 93);
      doc.text(settings.schoolName, 40, 150);

      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42);
      doc.text(`MASTER SCHOLASTIC VERIFICATION & DIAGNOSTIC LEDGER`, 40, 185);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(`Academic Year: ${activeYear?.name || 'Active term'}`, 40, 220);
      doc.text(`Lead Instructor: ${settings.teacherName}`, 40, 240);
      doc.text(`Total School Enrolment: ${students.length} Students`, 40, 260);
      doc.text(`Total Subjects Configured: ${subjects.length}`, 40, 280);
      doc.text(`Export Generation Date: ${new Date().toLocaleDateString('en-US')}`, 40, 300);

      // Simple Table of Contents or Overview of grades on cover
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`COHORT SUMMARIES`, 40, 340);

      let currentY = 365;
      grades.forEach(grade => {
        grade.sections.forEach(secName => {
          const secStudents = students.filter(s => s.gradeLevel === grade.name && s.section === secName);
          if (secStudents.length > 0) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9.5);
            doc.setTextColor(51, 65, 85);
            doc.text(`- ${grade.name} (${secName}):`, 50, currentY);
            doc.setFont('helvetica', 'bold');
            doc.text(`${secStudents.length} Students registered in Matrix`, 180, currentY);
            currentY += 18;
          }
        });
      });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text('CAMBRIDGE CHECKPOINT SUITE • CONFIDENTIAL SYSTEM BACKUP LEDGER', 40, 545);
      pageCount++;

      // NOW DYNAMICALLY ADD ONE PAGE PER GRADE & SECTION COMBO
      grades.forEach(grade => {
        grade.sections.forEach(secName => {
          const secStudents = students.filter(s => s.gradeLevel === grade.name && s.section === secName)
            .sort((a, b) => parseInt(a.classNumber, 10) - parseInt(b.classNumber, 10));

          if (secStudents.length === 0) return;

          doc.addPage();
          pageCount++;

          // HEADER
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(16);
          doc.setTextColor(27, 54, 93);
          doc.text(settings.schoolName, 40, 50);

          doc.setFontSize(11);
          doc.setTextColor(15, 23, 42);
          doc.text(`CONSOLIDATED MULTI-SUBJECT LEDGER MATRIX - ${grade.name.toUpperCase()} (SEC ${secName})`, 40, 72);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(100, 116, 139);
          doc.text(`Academic Year: ${activeYear?.name}`, 40, 95);
          doc.text(`Cohort Size: ${secStudents.length} Students`, 40, 110);
          doc.text(`Generated: ${new Date().toLocaleDateString()}`, 500, 95);
          doc.text(`Teacher: ${settings.teacherName}`, 500, 110);

          const headers = ['No.', 'Student Number', 'Student Name', 'Gen'];
          subjects.forEach(sub => {
            headers.push(sub.name);
          });
          headers.push('Avg %', 'Band');

          const tableRows = secStudents.map(student => {
            const row = [
              student.classNumber,
              student.studentNumber,
              `${student.lastName}, ${student.firstName}`,
              student.gender[0] || '-'
            ];

            let totalPct = 0;
            let scoredCount = 0;

            subjects.forEach(sub => {
              const scoreInfo = getStudentSubjectScoreForGradeSection(student, sub, grade.name, secName);
              if (scoreInfo) {
                totalPct += scoreInfo.percentage;
                scoredCount++;
                row.push(`${scoreInfo.rawScore}/${scoreInfo.totalScore}`);
              } else {
                row.push('-');
              }
            });

            const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
            if (finalAvg !== null) {
              row.push(`${finalAvg}%`);
              
              let finalBand = 'Basic';
              if (finalAvg >= 85) finalBand = 'Excellent';
              else if (finalAvg >= 70) finalBand = 'Good';
              else if (finalAvg >= 55) finalBand = 'Satisfactory';
              else if (finalAvg >= 40) finalBand = 'Basic';
              else finalBand = 'Needs Improvement';
              
              row.push(finalBand);
            } else {
              row.push('-');
              row.push('-');
            }

            return row;
          });

          const colStyles: any = {
            0: { cellWidth: 30, halign: 'center' },
            1: { cellWidth: 75 },
            2: { cellWidth: 110 },
            3: { cellWidth: 35, halign: 'center' }
          };

          const remainingWidth = 762 - 250;
          const numSubjectCols = subjects.length + 2;
          const standardColWidth = Math.floor(remainingWidth / numSubjectCols);

          for (let i = 4; i < 4 + subjects.length + 2; i++) {
            colStyles[i] = { cellWidth: standardColWidth, halign: 'center' };
          }

          autoTable(doc, {
            startY: 130,
            head: [headers],
            body: tableRows,
            theme: 'striped',
            headStyles: {
              fillColor: [27, 54, 93],
              textColor: [255, 255, 255],
              fontStyle: 'bold',
              fontSize: 8
            },
            bodyStyles: {
              fontSize: 7.5
            },
            columnStyles: colStyles
          });

          const finalY = (doc as any).lastAutoTable?.finalY || 500;
          doc.setDrawColor(241, 245, 249);
          doc.line(40, Math.min(530, finalY + 15), 802, Math.min(530, finalY + 15));

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(148, 163, 184);
          doc.text(`PAGE ${pageCount} • CONFIDENTIAL DIAGNOSTIC MASTER LEDGER`, 40, Math.min(545, finalY + 30));

          // APPEND PAGES FOR EACH SUBJECT'S ACHIEVEMENT BAND DISTRIBUTION & STUDENT DIRECTORIES
          subjects.forEach(sub => {
            doc.addPage();
            pageCount++;

            // HEADER
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(16);
            doc.setTextColor(27, 54, 93);
            doc.text(settings.schoolName, 40, 50);

            doc.setFontSize(11);
            doc.setTextColor(15, 23, 42);
            doc.text(`SUBJECT ACHIEVEMENT ANALYSIS & DIRECTORY - ${grade.name.toUpperCase()} (SEC ${secName})`, 40, 72);

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.5);
            doc.setTextColor(100, 116, 139);
            doc.text(`Subject: ${sub.name} (Max Score: ${sub.totalItems} pts)`, 40, 95);
            doc.text(`Academic Year: ${activeYear?.name}`, 40, 110);
            doc.text(`Generated: ${new Date().toLocaleDateString()}`, 500, 95);
            doc.text(`Teacher: ${settings.teacherName}`, 500, 110);

            // Draw a horizontal line separating header
            doc.setDrawColor(226, 232, 240);
            doc.setLineWidth(1);
            doc.line(40, 120, 802, 120);

            const analysis = getSubjectAnalysisData(grade.name, secName, sub);

            // LEFT COLUMN: Achievement Band Distribution (Bar Graph)
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.setTextColor(30, 41, 59);
            doc.text('ACHIEVEMENT BAND DISTRIBUTION (BAR GRAPH)', 40, 145);

            const bandsKeys = [
              { name: 'Excellent', color: [34, 197, 94] },
              { name: 'Good', color: [59, 130, 246] },
              { name: 'Satisfactory', color: [234, 179, 8] },
              { name: 'Basic', color: [100, 116, 139] },
              { name: 'Needs Improvement', color: [239, 68, 68] }
            ];

            let startY = 175;
            bandsKeys.forEach((bk) => {
              const bandData = analysis.bands[bk.name as keyof typeof analysis.bands];
              
              // Band Name
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(9);
              doc.setTextColor(71, 85, 105);
              doc.text(bk.name, 40, startY + 12);

              // Count & Percentage
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(8.5);
              doc.text(`${bandData.count} pupils (${bandData.percent}%)`, 130, startY + 12);

              // Draw Bar
              const barWidth = Math.max(2, bandData.percent * 2.2); // max 220 pt
              doc.setFillColor(bk.color[0], bk.color[1], bk.color[2]);
              doc.rect(230, startY, barWidth, 16, 'F');

              startY += 32;
            });

            // Draw Y-Axis line for graph
            doc.setDrawColor(148, 163, 184);
            doc.setLineWidth(1.5);
            doc.line(230, 160, 230, startY - 15);

            // RIGHT COLUMN: Student Directory by Achievement Levels
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(11);
            doc.setTextColor(30, 41, 59);
            doc.text('STUDENT DIRECTORY BY ACHIEVEMENT LEVELS', 480, 145);

            let dirY = 175;
            bandsKeys.forEach((bk) => {
              const bandData = analysis.bands[bk.name as keyof typeof analysis.bands];
              
              doc.setFillColor(248, 250, 252);
              doc.setDrawColor(226, 232, 240);
              doc.setLineWidth(1);
              // Draw card background
              doc.roundedRect(480, dirY - 10, 322, 25, 3, 3, 'FD');

              // Colored tag
              doc.setFillColor(bk.color[0], bk.color[1], bk.color[2]);
              doc.rect(480, dirY - 10, 6, 25, 'F');

              // Text
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(8.5);
              doc.setTextColor(27, 54, 93);
              doc.text(`${bk.name.toUpperCase()} (${bandData.count})`, 495, dirY + 6);

              // Student names list (with simple wrapping)
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(8);
              doc.setTextColor(51, 65, 85);
              
              const studentsText = bandData.students.length > 0 ? bandData.students.join(', ') : 'No students in this band';
              const splitText = doc.splitTextToSize(studentsText, 310);
              
              let textOffset = 20;
              splitText.forEach((line: string) => {
                doc.text(line, 495, dirY + textOffset);
                textOffset += 11;
              });

              dirY += textOffset + 10;
            });

            // Footer
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8.5);
            doc.setTextColor(148, 163, 184);
            doc.text(`PAGE ${pageCount} • SUBJECT SCHOLASTIC ANALYSIS • ${sub.name.toUpperCase()}`, 40, 545);
          });
        });
      });

      doc.save(`Master_School_Report_${activeYear?.name.replace(/\s+/g, '_')}.pdf`);
      setAlertMessage('Master Multi-Grade School PDF generated successfully!');
      setTimeout(() => setAlertMessage(''), 4000);
    } catch (e: any) {
      console.error(e);
      setAlertMessage(`PDF generation failed: ${e.message}`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Consolidated students filter

  const handleExportConsolidatedToExcel = async () => {
    setIsExportingExcel(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Consolidated Ledger');

      const navyColor = '1B365D';
      const borderThin: Partial<ExcelJS.Border> = { style: 'thin' as ExcelJS.BorderStyle, color: { argb: 'E2E8F0' } };
      const borderDouble: Partial<ExcelJS.Border> = { style: 'double' as ExcelJS.BorderStyle, color: { argb: 'CBD5E1' } };

      worksheet.pageSetup.orientation = 'landscape';
      worksheet.pageSetup.fitToPage = true;

      // Header row
      worksheet.mergeCells('A1:L1');
      const row1 = worksheet.getCell('A1');
      row1.value = settings.schoolName.toUpperCase();
      row1.font = { name: 'Inter', size: 16, bold: true, color: { argb: 'FFFFFF' } };
      row1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navyColor } };
      row1.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(1).height = 40;

      worksheet.mergeCells('A2:L2');
      const row2 = worksheet.getCell('A2');
      row2.value = `CONSOLIDATED MULTI-SUBJECT MARKBOOK MATRIX`;
      row2.font = { name: 'Inter', size: 11, bold: true, color: { argb: 'E2E8F0' } };
      row2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
      row2.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(2).height = 25;

      // Metadata block
      const metadata = [
        ['Grade Level:', selectedGradeConsolidated, '', 'Academic Year:', activeYear?.name],
        ['Section:', selectedSectionConsolidated, '', 'Total Cohort Size:', `${consolidatedStudents.length} Students`],
        ['Lead Instructor:', settings.teacherName, '', 'Date Generated:', new Date().toLocaleDateString('en-US')]
      ];

      metadata.forEach((m, idx) => {
        const rowIdx = idx + 4;
        worksheet.getRow(rowIdx).height = 20;
        
        worksheet.getCell(`A${rowIdx}`).value = m[0];
        worksheet.getCell(`A${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        worksheet.getCell(`B${rowIdx}`).value = m[1];
        worksheet.getCell(`B${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '1E293B' } };
        
        worksheet.getCell(`D${rowIdx}`).value = m[3];
        worksheet.getCell(`D${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        worksheet.getCell(`E${rowIdx}`).value = m[4];
        worksheet.getCell(`E${rowIdx}`).font = { name: 'Inter', size: 10, color: { argb: '1E293B' } };
      });

      worksheet.getRow(7).height = 10;

      // Headers
      const tableHeaders = [
        'Class No.', 'Student Number', 'Full Student Name', 'Gender'
      ];
      subjects.forEach(sub => {
        tableHeaders.push(`${sub.name} (Max ${sub.totalItems})`);
      });
      tableHeaders.push('Average Pct', 'Overall Band');

      const headerRow = worksheet.getRow(8);
      headerRow.height = 25;
      tableHeaders.forEach((val, colIdx) => {
        const cell = headerRow.getCell(colIdx + 1);
        cell.value = val;
        cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E293B' } };
        cell.border = { bottom: borderDouble, top: borderThin, left: borderThin, right: borderThin };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      // Frozen view split after column 3
      worksheet.views = [{ state: 'frozen', xSplit: 3, ySplit: 8, activeCell: 'D9' }];

      // Student rows
      consolidatedStudents.forEach((student, sIdx) => {
        const rowIdx = sIdx + 9;
        const row = worksheet.getRow(rowIdx);
        row.height = 22;

        const rowValues: any[] = [
          student.classNumber,
          student.studentNumber,
          `${student.lastName}, ${student.firstName}`,
          student.gender
        ];

        let totalPct = 0;
        let scoredCount = 0;

        subjects.forEach(sub => {
          const scoreInfo = getStudentSubjectScore(student, sub);
          if (scoreInfo) {
            totalPct += scoreInfo.percentage;
            scoredCount++;
            rowValues.push(`${scoreInfo.rawScore} pts (${scoreInfo.percentage}%)`);
          } else {
            rowValues.push('-');
          }
        });

        const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
        if (finalAvg !== null) {
          rowValues.push(`${finalAvg}%`);
          
          let finalBand = 'Basic';
          if (finalAvg >= 85) finalBand = 'Excellent';
          else if (finalAvg >= 70) finalBand = 'Good';
          else if (finalAvg >= 55) finalBand = 'Satisfactory';
          else if (finalAvg >= 40) finalBand = 'Basic';
          else finalBand = 'Needs Improvement';
          
          rowValues.push(finalBand);
        } else {
          rowValues.push('-');
          rowValues.push('-');
        }

        rowValues.forEach((val, colIdx) => {
          const cell = row.getCell(colIdx + 1);
          cell.value = val;
          cell.font = { name: 'Inter', size: 10, color: { argb: '334155' } };
          cell.border = { bottom: borderThin, top: borderThin, left: borderThin, right: borderThin };
          
          if (sIdx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
          }

          cell.alignment = { 
            vertical: 'middle', 
            horizontal: colIdx >= 3 ? 'center' : 'left' 
          };

          if (colIdx >= 4 && colIdx < 4 + subjects.length && val !== '-') {
            const pctMatch = val.match(/\((\d+)%\)/);
            if (pctMatch) {
              const pct = parseInt(pctMatch[1], 10);
              cell.font = { name: 'Inter', size: 9, bold: true };
              if (pct >= 85) cell.font.color = { argb: '15803D' };
              else if (pct >= 70) cell.font.color = { argb: '1D4ED8' };
              else if (pct >= 55) cell.font.color = { argb: 'A16207' };
              else if (pct >= 40) cell.font.color = { argb: '475569' };
              else cell.font.color = { argb: 'B91C1C' };
            }
          }

          if (colIdx === 4 + subjects.length) {
            cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: '1D4ED8' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
          }
          if (colIdx === 5 + subjects.length) {
            cell.font = { name: 'Inter', size: 9, bold: true };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'EFF6FF' } };
            if (val === 'Excellent') cell.font.color = { argb: '15803D' };
            else if (val === 'Good') cell.font.color = { argb: '1D4ED8' };
            else if (val === 'Satisfactory') cell.font.color = { argb: 'A16207' };
            else if (val === 'Basic') cell.font.color = { argb: '475569' };
            else if (val === 'Needs Improvement') cell.font.color = { argb: 'B91C1C' };
          }
        });
      });

      worksheet.columns.forEach((column) => {
        let maxLen = 12;
        column.eachCell?.({ includeEmpty: true }, (cell) => {
          const valStr = cell.value ? cell.value.toString() : '';
          if (valStr.length > maxLen) {
            maxLen = Math.min(30, valStr.length);
          }
        });
        column.width = maxLen + 3;
      });

      // APPEND ACHIEVEMENT BAND DISTRIBUTION & STUDENT DIRECTORY BY SUBJECT
      let startRow = 9 + consolidatedStudents.length + 3;
      
      worksheet.mergeCells(`A${startRow}:L${startRow}`);
      const analysisHeader = worksheet.getCell(`A${startRow}`);
      analysisHeader.value = `ACHIEVEMENT BAND DISTRIBUTION & STUDENT DIRECTORIES BY SUBJECT`;
      analysisHeader.font = { name: 'Inter', size: 11, bold: true, color: { argb: 'FFFFFF' } };
      analysisHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
      analysisHeader.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(startRow).height = 25;
      
      startRow += 2;
      
      subjects.forEach(sub => {
        const analysis = getSubjectAnalysisData(selectedGradeConsolidated, selectedSectionConsolidated, sub);
        
        worksheet.mergeCells(`A${startRow}:L${startRow}`);
        const subTitle = worksheet.getCell(`A${startRow}`);
        subTitle.value = `${sub.name.toUpperCase()} (Total Items: ${sub.totalItems})`;
        subTitle.font = { name: 'Inter', size: 10, bold: true, color: { argb: '1E293B' } };
        subTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
        subTitle.alignment = { vertical: 'middle', horizontal: 'left' };
        worksheet.getRow(startRow).height = 20;
        
        startRow += 2;
        
        worksheet.getCell(`A${startRow}`).value = 'Achievement Band';
        worksheet.getCell(`A${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
        worksheet.getCell(`B${startRow}`).value = 'Count';
        worksheet.getCell(`B${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
        worksheet.getCell(`C${startRow}`).value = 'Percent';
        worksheet.getCell(`C${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
        worksheet.getCell(`D${startRow}`).value = 'Distribution Bar Chart (█ = 5%)';
        worksheet.getCell(`D${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
        worksheet.getCell(`E${startRow}`).value = 'Student Directory (Students in this band)';
        worksheet.getCell(`E${startRow}`).font = { name: 'Inter', size: 9, bold: true, color: { argb: '475569' } };
        
        worksheet.getRow(startRow).height = 18;
        startRow++;
        
        const bandsKeys = ['Excellent', 'Good', 'Satisfactory', 'Basic', 'Needs Improvement'];
        bandsKeys.forEach(band => {
          const data = analysis.bands[band as keyof typeof analysis.bands];
          const numBlocks = Math.round(data.percent / 5);
          const barString = '█'.repeat(numBlocks);
          
          worksheet.getCell(`A${startRow}`).value = band;
          worksheet.getCell(`A${startRow}`).font = { name: 'Inter', size: 9, bold: true };
          
          worksheet.getCell(`B${startRow}`).value = data.count;
          worksheet.getCell(`B${startRow}`).font = { name: 'Inter', size: 9 };
          
          worksheet.getCell(`C${startRow}`).value = `${data.percent}%`;
          worksheet.getCell(`C${startRow}`).font = { name: 'Inter', size: 9, italic: true };
          
          worksheet.getCell(`D${startRow}`).value = barString || '-';
          worksheet.getCell(`D${startRow}`).font = { name: 'Inter', size: 9, bold: true };
          
          if (band === 'Excellent') worksheet.getCell(`D${startRow}`).font.color = { argb: '16A34A' };
          else if (band === 'Good') worksheet.getCell(`D${startRow}`).font.color = { argb: '2563EB' };
          else if (band === 'Satisfactory') worksheet.getCell(`D${startRow}`).font.color = { argb: 'CA8A04' };
          else if (band === 'Basic') worksheet.getCell(`D${startRow}`).font.color = { argb: '475569' };
          else if (band === 'Needs Improvement') worksheet.getCell(`D${startRow}`).font.color = { argb: 'DC2626' };
          
          worksheet.getCell(`E${startRow}`).value = data.students.length > 0 ? data.students.join(', ') : 'None';
          worksheet.getCell(`E${startRow}`).font = { name: 'Inter', size: 9, color: { argb: '334155' } };
          
          ['A', 'B', 'C', 'D', 'E'].forEach(col => {
            worksheet.getCell(`${col}${startRow}`).border = { bottom: borderThin, top: borderThin, left: borderThin, right: borderThin };
          });
          
          worksheet.getRow(startRow).height = 18;
          startRow++;
        });
        
        startRow += 2;
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Consolidated_Ledger_${selectedGradeConsolidated.replace(/\s+/g, '_')}_${selectedSectionConsolidated}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setAlertMessage('Consolidated Multi-Subject Markbook downloaded successfully!');
      setTimeout(() => setAlertMessage(''), 4000);
    } catch (err: any) {
      console.error(err);
      setAlertMessage(`Export failed: ${err.message}`);
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportConsolidatedToPdf = () => {
    setIsExportingPdf(true);
    try {
      const doc = new jsPDF('landscape', 'pt', 'a4');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(27, 54, 93);
      doc.text(settings.schoolName, 40, 50);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`CONSOLIDATED MULTI-SUBJECT LEDGER MATRIX`, 40, 72);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(`Grade Level: ${selectedGradeConsolidated}`, 40, 95);
      doc.text(`Section Placement: ${selectedSectionConsolidated}`, 40, 110);
      doc.text(`Academic Year: ${activeYear?.name}`, 40, 125);

      doc.text(`Lead Instructor: ${settings.teacherName}`, 500, 95);
      doc.text(`Total Cohort Size: ${consolidatedStudents.length} Students`, 500, 110);
      doc.text(`Date Generated: ${new Date().toLocaleDateString()}`, 500, 125);

      const headers = ['No.', 'Student Number', 'Student Name', 'Gen'];
      subjects.forEach(sub => {
        headers.push(sub.name);
      });
      headers.push('Avg %', 'Band');

      const tableRows = consolidatedStudents.map(student => {
        const row = [
          student.classNumber,
          student.studentNumber,
          `${student.lastName}, ${student.firstName}`,
          student.gender[0] || '-'
        ];

        let totalPct = 0;
        let scoredCount = 0;

        subjects.forEach(sub => {
          const scoreInfo = getStudentSubjectScore(student, sub);
          if (scoreInfo) {
            totalPct += scoreInfo.percentage;
            scoredCount++;
            row.push(`${scoreInfo.rawScore}/${scoreInfo.totalScore}`);
          } else {
            row.push('-');
          }
        });

        const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
        if (finalAvg !== null) {
          row.push(`${finalAvg}%`);
          
          let finalBand = 'Basic';
          if (finalAvg >= 85) finalBand = 'Excellent';
          else if (finalAvg >= 70) finalBand = 'Good';
          else if (finalAvg >= 55) finalBand = 'Satisfactory';
          else if (finalAvg >= 40) finalBand = 'Basic';
          else finalBand = 'Needs Improvement';
          
          row.push(finalBand);
        } else {
          row.push('-');
          row.push('-');
        }

        return row;
      });

      const colStyles: any = {
        0: { cellWidth: 30, halign: 'center' },
        1: { cellWidth: 75 },
        2: { cellWidth: 110 },
        3: { cellWidth: 35, halign: 'center' }
      };

      const remainingWidth = 762 - 250;
      const numSubjectCols = subjects.length + 2;
      const standardColWidth = Math.floor(remainingWidth / numSubjectCols);

      for (let i = 4; i < 4 + subjects.length + 2; i++) {
        colStyles[i] = { cellWidth: standardColWidth, halign: 'center' };
      }

      autoTable(doc, {
        startY: 145,
        head: [headers],
        body: tableRows,
        theme: 'striped',
        headStyles: {
          fillColor: [27, 54, 93],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8
        },
        bodyStyles: {
          fontSize: 7.5
        },
        columnStyles: colStyles
      });

      const finalY = (doc as any).lastAutoTable?.finalY || 500;
      doc.setDrawColor(241, 245, 249);
      doc.line(40, Math.min(530, finalY + 20), 802, Math.min(530, finalY + 20));

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text('CAMBRIDGE ASSESSMENT SUITE • CONSOLIDATED SCHOLASTIC VERIFICATION RECORD', 40, Math.min(545, finalY + 35));
      doc.text(`TEACHER IN CHARGE: ${settings.teacherName.toUpperCase()}`, 550, Math.min(545, finalY + 35));

      // APPEND PAGES FOR EACH SUBJECT'S ACHIEVEMENT BAND DISTRIBUTION & STUDENT DIRECTORIES
      subjects.forEach(sub => {
        doc.addPage();

        // HEADER
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.setTextColor(27, 54, 93);
        doc.text(settings.schoolName, 40, 50);

        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(`SUBJECT ACHIEVEMENT ANALYSIS & DIRECTORY - ${selectedGradeConsolidated.toUpperCase()} (SEC ${selectedSectionConsolidated})`, 40, 72);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`Subject: ${sub.name} (Max Score: ${sub.totalItems} pts)`, 40, 95);
        doc.text(`Academic Year: ${activeYear?.name}`, 40, 110);
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, 500, 95);
        doc.text(`Teacher: ${settings.teacherName}`, 500, 110);

        // Draw a horizontal line separating header
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(1);
        doc.line(40, 120, 802, 120);

        const analysis = getSubjectAnalysisData(selectedGradeConsolidated, selectedSectionConsolidated, sub);

        // LEFT COLUMN: Achievement Band Distribution (Bar Graph)
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(30, 41, 59);
        doc.text('ACHIEVEMENT BAND DISTRIBUTION (BAR GRAPH)', 40, 145);

        const bandsKeys = [
          { name: 'Excellent', color: [34, 197, 94] },
          { name: 'Good', color: [59, 130, 246] },
          { name: 'Satisfactory', color: [234, 179, 8] },
          { name: 'Basic', color: [100, 116, 139] },
          { name: 'Needs Improvement', color: [239, 68, 68] }
        ];

        let startY = 175;
        bandsKeys.forEach((bk) => {
          const bandData = analysis.bands[bk.name as keyof typeof analysis.bands];
          
          // Band Name
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(71, 85, 105);
          doc.text(bk.name, 40, startY + 12);

          // Count & Percentage
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.text(`${bandData.count} pupils (${bandData.percent}%)`, 130, startY + 12);

          // Draw Bar
          const barWidth = Math.max(2, bandData.percent * 2.2); // max 220 pt
          doc.setFillColor(bk.color[0], bk.color[1], bk.color[2]);
          doc.rect(230, startY, barWidth, 16, 'F');

          startY += 32;
        });

        // Draw Y-Axis line for graph
        doc.setDrawColor(148, 163, 184);
        doc.setLineWidth(1.5);
        doc.line(230, 160, 230, startY - 15);

        // RIGHT COLUMN: Student Directory by Achievement Levels
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(30, 41, 59);
        doc.text('STUDENT DIRECTORY BY ACHIEVEMENT LEVELS', 480, 145);

        let dirY = 175;
        bandsKeys.forEach((bk) => {
          const bandData = analysis.bands[bk.name as keyof typeof analysis.bands];
          
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(1);
          // Draw card background
          doc.roundedRect(480, dirY - 10, 322, 25, 3, 3, 'FD');

          // Colored tag
          doc.setFillColor(bk.color[0], bk.color[1], bk.color[2]);
          doc.rect(480, dirY - 10, 6, 25, 'F');

          // Text
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8.5);
          doc.setTextColor(27, 54, 93);
          doc.text(`${bk.name.toUpperCase()} (${bandData.count})`, 495, dirY + 6);

          // Student names list (with simple wrapping)
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          
          const studentsText = bandData.students.length > 0 ? bandData.students.join(', ') : 'No students in this band';
          const splitText = doc.splitTextToSize(studentsText, 310);
          
          let textOffset = 20;
          splitText.forEach((line: string) => {
            doc.text(line, 495, dirY + textOffset);
            textOffset += 11;
          });

          dirY += textOffset + 10;
        });

        // Footer
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(148, 163, 184);
        doc.text(`SUBJECT SCHOLASTIC ANALYSIS • ${sub.name.toUpperCase()}`, 40, 545);
      });

      doc.save(`Consolidated_Ledger_${selectedGradeConsolidated.replace(/\s+/g, '_')}_${selectedSectionConsolidated}.pdf`);
      setAlertMessage('Consolidated PDF report downloaded successfully!');
      setTimeout(() => setAlertMessage(''), 4000);
    } catch (e: any) {
      console.error(e);
      setAlertMessage(`PDF generation failed: ${e.message}`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // EXCELJS EXPORTER (Option 1 - spreadsheet template matching screenshots)
  const handleExportToExcel = async () => {
    if (reportType === 'master') {
      return handleExportMasterToExcel();
    }
    if (reportType === 'consolidated') {
      return handleExportConsolidatedToExcel();
    }
    if (!currentAssessment) {
      setAlertMessage('No assessment found to export.');
      return;
    }
    setIsExportingExcel(true);

    try {
      // Initialize workbook
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Checkpoint Assessment');

      // Styles Configuration
      const navyColor = '1B365D';
      const grayLight = 'F8FAFC';
      const borderThin: Partial<ExcelJS.Border> = { style: 'thin' as ExcelJS.BorderStyle, color: { argb: 'E2E8F0' } };
      const borderDouble: Partial<ExcelJS.Border> = { style: 'double' as ExcelJS.BorderStyle, color: { argb: 'CBD5E1' } };

      // Set page layout to Landscape
      worksheet.pageSetup.orientation = 'landscape';
      worksheet.pageSetup.fitToPage = true;

      // 1. School Header Meta Rows (Merged cells and styling)
      worksheet.mergeCells('A1:I1');
      const row1 = worksheet.getCell('A1');
      row1.value = settings.schoolName.toUpperCase();
      row1.font = { name: 'Inter', size: 16, bold: true, color: { argb: 'FFFFFF' } };
      row1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navyColor } };
      row1.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(1).height = 40;

      worksheet.mergeCells('A2:I2');
      const row2 = worksheet.getCell('A2');
      row2.value = `CAMBRIDGE CHECKPOINT STUDENT ASSESSMENT REPORT CARD`;
      row2.font = { name: 'Inter', size: 11, bold: true, color: { argb: 'E2E8F0' } };
      row2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
      row2.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(2).height = 25;

      // 2. Metadata Columns (Merged grids)
      const metadata = [
        ['Assessment:', currentAssessment.name, '', 'Teacher Name:', settings.teacherName],
        ['Subject Paper:', currentSubject?.name || 'Checkpoint Paper', '', 'Scholastic Year:', activeYear?.name],
        ['Grade / Section:', `${currentAssessment.gradeLevel} - ${currentAssessment.section}`, '', 'Date Generated:', new Date().toLocaleDateString('en-US')],
        ['Max Available Score:', currentAssessment.totalScore, '', 'Status:', 'Verified Report']
      ];

      metadata.forEach((m, idx) => {
        const rowIdx = idx + 4;
        worksheet.getRow(rowIdx).height = 20;
        
        worksheet.getCell(`A${rowIdx}`).value = m[0];
        worksheet.getCell(`A${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        worksheet.getCell(`B${rowIdx}`).value = m[1];
        worksheet.getCell(`B${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '1E293B' } };
        
        worksheet.getCell(`D${rowIdx}`).value = m[3];
        worksheet.getCell(`D${rowIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        worksheet.getCell(`E${rowIdx}`).value = m[4];
        worksheet.getCell(`E${rowIdx}`).font = { name: 'Inter', size: 10, color: { argb: '1E293B' } };
      });

      // Spacing row
      worksheet.getRow(8).height = 10;

      // 3. Main Data Table Headers
      const tableHeaders = [
        'Class No.', 'Student Number', 'Nickname', 'First Name', 'Last Name', 
        'Raw Score', 'Percentage', 'Achievement Band', 'Remarks Feedback'
      ];
      
      const headerRow = worksheet.getRow(9);
      headerRow.height = 25;
      tableHeaders.forEach((val, colIdx) => {
        const cell = headerRow.getCell(colIdx + 1);
        cell.value = val;
        cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '334155' } };
        cell.border = { bottom: borderDouble, top: borderThin, left: borderThin, right: borderThin };
        cell.alignment = { vertical: 'middle', horizontal: colIdx === 0 || colIdx === 5 || colIdx === 6 ? 'center' : 'left' };
      });

      // Freeze Pane row 9
      worksheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 9, activeCell: 'A10' }];

      // 4. Populate Student Rows
      sectionReportStudents.forEach((student, sIdx) => {
        const rowIdx = sIdx + 10;
        const row = worksheet.getRow(rowIdx);
        row.height = 20;

        const evalScore = evaluateScore(student.scoreObj.rawScore, currentAssessment.totalScore, currentAssessment.gradeLevel, currentSubject?.name);
        const data = [
          student.studentObj!.classNumber,
          student.studentObj!.studentNumber,
          student.studentObj!.nickname,
          student.studentObj!.firstName,
          student.studentObj!.lastName,
          student.scoreObj.rawScore,
          `${evalScore.percentage}%`,
          evalScore.band,
          evalScore.remarks
        ];

        data.forEach((val, colIdx) => {
          const cell = row.getCell(colIdx + 1);
          cell.value = val;
          cell.font = { name: 'Inter', size: 10, color: { argb: '334155' } };
          
          // Borders and alternating row colors
          cell.border = { bottom: borderThin, top: borderThin, left: borderThin, right: borderThin };
          if (sIdx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F8FAFC' } };
          }

          // Format align
          cell.alignment = { 
            vertical: 'middle', 
            horizontal: colIdx === 0 || colIdx === 5 || colIdx === 6 ? 'center' : 'left' 
          };

          // Conditional color formatting for Band ratings
          if (colIdx === 7) {
            cell.font = { name: 'Inter', size: 9, bold: true };
            if (val === 'Excellent') cell.font.color = { argb: '15803D' }; // dark green
            else if (val === 'Good') cell.font.color = { argb: '1D4ED8' }; // dark blue
            else if (val === 'Satisfactory') cell.font.color = { argb: 'A16207' }; // dark yellow
            else if (val === 'Basic') cell.font.color = { argb: '475569' }; // gray
            else if (val === 'Needs Improvement') cell.font.color = { argb: 'B91C1C' }; // dark red
          }
        });
      });

      // 5. Statistics Summary block at bottom
      const totalStudentsRows = sectionReportStudents.length;
      const statsStartRow = totalStudentsRows + 12;

      worksheet.getCell(`A${statsStartRow}`).value = 'COHORT ANALYTICS SUMMARY';
      worksheet.getCell(`A${statsStartRow}`).font = { name: 'Inter', size: 11, bold: true, color: { argb: '1E293B' } };
      
      const statsGrid = [
        ['Highest score:', stats.highest, 'Passing percentage:', `${stats.passingPercentage}%`],
        ['Lowest score:', stats.lowest, 'Failure percentage:', `${stats.failurePercentage}%`],
        ['Cohort Mean:', stats.mean, 'Standard deviation:', stats.stdDev],
        ['Cohort Median:', stats.median, 'Total pupils scored:', stats.studentCount]
      ];

      statsGrid.forEach((gridRow, idx) => {
        const rIdx = statsStartRow + idx + 1;
        worksheet.getRow(rIdx).height = 18;
        
        worksheet.getCell(`A${rIdx}`).value = gridRow[0];
        worksheet.getCell(`A${rIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        worksheet.getCell(`B${rIdx}`).value = gridRow[1];
        worksheet.getCell(`B${rIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '334155' } };
        worksheet.getCell(`B${rIdx}`).alignment = { horizontal: 'left' };

        worksheet.getCell(`D${rIdx}`).value = gridRow[2];
        worksheet.getCell(`D${rIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '64748B' } };
        
        worksheet.getCell(`E${rIdx}`).value = gridRow[3];
        worksheet.getCell(`E${rIdx}`).font = { name: 'Inter', size: 10, bold: true, color: { argb: '334155' } };
        worksheet.getCell(`E${rIdx}`).alignment = { horizontal: 'left' };
      });

      // 6. Set Automatic Column Widths
      worksheet.columns.forEach(column => {
        let maxLen = 12;
        column.eachCell?.({ includeEmpty: true }, (cell) => {
          const valStr = cell.value ? cell.value.toString() : '';
          if (valStr.length > maxLen) {
            maxLen = Math.min(35, valStr.length); // limit to 35 max to avoid extreme wide
          }
        });
        column.width = maxLen + 2;
      });

      // 7. Add Performance Analytics Sheet with Visual Bar Graph & Student Directory by Band
      const analysisSheet = workbook.addWorksheet('Performance Analytics');
      
      // Set Landscape
      analysisSheet.pageSetup.orientation = 'landscape';
      
      // School Name and Header
      analysisSheet.mergeCells('A1:F1');
      const titleCell = analysisSheet.getCell('A1');
      titleCell.value = `${settings.schoolName.toUpperCase()} - PERFORMANCE ANALYSIS`;
      titleCell.font = { name: 'Inter', size: 14, bold: true, color: { argb: 'FFFFFF' } };
      titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: navyColor } };
      titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
      analysisSheet.getRow(1).height = 35;

      // Metadata Row
      analysisSheet.mergeCells('A2:F2');
      const subCell = analysisSheet.getCell('A2');
      subCell.value = `Assessment Schema: ${currentAssessment.name} (${currentAssessment.gradeLevel} - ${currentAssessment.section})`;
      subCell.font = { name: 'Inter', size: 10, italic: true, color: { argb: 'E2E8F0' } };
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F172A' } };
      subCell.alignment = { vertical: 'middle', horizontal: 'center' };
      analysisSheet.getRow(2).height = 20;

      // Spacing row
      analysisSheet.getRow(3).height = 10;

      // Headers for Analytics
      const analysisHeaders = [
        'Performance Level', 'Grade Range', 'Pupil Count', 'Percentage', 
        'Distribution Chart (Bar Graph)', 'Class Student Directory'
      ];
      const analysisHeaderRow = analysisSheet.getRow(4);
      analysisHeaderRow.height = 24;
      analysisHeaders.forEach((val, colIdx) => {
        const cell = analysisHeaderRow.getCell(colIdx + 1);
        cell.value = val;
        cell.font = { name: 'Inter', size: 10, bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '334155' } };
        cell.alignment = { 
          vertical: 'middle', 
          horizontal: colIdx === 4 || colIdx === 5 ? 'left' : 'center' 
        };
      });

      // Populate Bands in sheet 2
      const reversedBands = [...bands].reverse();
      reversedBands.forEach((b, sIdx) => {
        const rowIdx = sIdx + 5;
        const row = analysisSheet.getRow(rowIdx);
        row.height = 32;

        const count = stats.distribution[b.name] || 0;
        const totalCount = stats.studentCount || 1;
        const percentage = Math.round((count / totalCount) * 100);
        
        // Build a text-based bar graph using blocks
        const barCharCount = Math.round((count / totalCount) * 20); // Scale to max 20 chars
        const barString = count > 0 ? '█'.repeat(barCharCount || 1) : '';

        // Filter and get student names belonging to this specific band
        const studentsInBand = sectionReportStudents.filter(item => {
          const evalScore = evaluateScore(item.scoreObj.rawScore, currentAssessment.totalScore, currentAssessment.gradeLevel, currentSubject?.name);
          return evalScore.band === b.name;
        });
        const studentNamesString = studentsInBand
          .map(item => `${item.studentObj!.firstName} ${item.studentObj!.lastName} (${item.scoreObj.rawScore} pts)`)
          .join(', ') || 'No pupils in this band';

        const rowValues = [
          b.name,
          `${b.min} - ${b.max} pts`,
          count,
          `${percentage}%`,
          barString,
          studentNamesString
        ];

        rowValues.forEach((val, colIdx) => {
          const cell = row.getCell(colIdx + 1);
          cell.value = val;
          cell.font = { name: 'Inter', size: 10, color: { argb: '334155' } };
          cell.border = { 
            bottom: borderThin, 
            top: borderThin, 
            left: borderThin, 
            right: borderThin 
          };
          
          cell.alignment = { 
            vertical: 'middle', 
            horizontal: colIdx === 4 || colIdx === 5 ? 'left' : 'center',
            wrapText: colIdx === 5 // Enable text wrapping for the students list
          };

          // Colored font/styling for Level Name
          if (colIdx === 0) {
            cell.font = { name: 'Inter', size: 10, bold: true };
            if (val === 'Excellent') cell.font.color = { argb: '15803D' };
            else if (val === 'Good') cell.font.color = { argb: '1D4ED8' };
            else if (val === 'Satisfactory') cell.font.color = { argb: 'A16207' };
            else if (val === 'Basic') cell.font.color = { argb: '475569' };
            else if (val === 'Needs Improvement') cell.font.color = { argb: 'B91C1C' };
          }

          // Format color for visual bar graph column (using band theme colors)
          if (colIdx === 4) {
            cell.font = { name: 'Inter', size: 12, bold: true };
            if (b.name === 'Excellent') cell.font.color = { argb: '22C55E' };
            else if (b.name === 'Good') cell.font.color = { argb: '3B82F6' };
            else if (b.name === 'Satisfactory') cell.font.color = { argb: 'EAB308' };
            else if (b.name === 'Basic') cell.font.color = { argb: '94A3B8' };
            else if (b.name === 'Needs Improvement') cell.font.color = { argb: 'EF4444' };
          }
        });
      });

      // Set fixed column widths for the Analysis Sheet to look clean
      analysisSheet.getColumn(1).width = 22; // Level Name
      analysisSheet.getColumn(2).width = 16; // Grade Range
      analysisSheet.getColumn(3).width = 12; // Pupil Count
      analysisSheet.getColumn(4).width = 12; // Percentage
      analysisSheet.getColumn(5).width = 30; // Visual Bar Graph
      analysisSheet.getColumn(6).width = 70; // Student Directory

      // Write workbook to buffer
      const buffer = await workbook.xlsx.writeBuffer();
      
      // Save and download
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${currentAssessment.name.replace(/\s+/g, '_')}_Spreadsheet_Report.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setAlertMessage('Excel Spreadsheet generated and downloaded successfully!');
      setTimeout(() => setAlertMessage(''), 4000);
    } catch (e: any) {
      console.error(e);
      setAlertMessage(`Export failed: ${e.message}`);
    } finally {
      setIsExportingExcel(false);
    }
  };

  // PDF EXPORT VIA jspdf AND jspdf-autotable
  const handleExportToPdf = () => {
    if (reportType === 'master') {
      return handleExportMasterToPdf();
    }
    if (reportType === 'consolidated') {
      return handleExportConsolidatedToPdf();
    }
    if (!currentAssessment) return;
    setIsExportingPdf(true);

    try {
      const doc = new jsPDF('landscape', 'pt', 'a4');

      // Title & Subtitle decoration
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(27, 54, 93); // Cambridge Blue Navy
      doc.text(settings.schoolName, 40, 50);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`CAMBRIDGE CHECKPOINT COHORT ANALYSIS CARD`, 40, 72);

      // Metadata Blocks
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(`Assessment Scheme: ${currentAssessment.name}`, 40, 95);
      doc.text(`Subject Curriculum: ${currentSubject?.name || 'Checkpoint Paper'}`, 40, 110);
      doc.text(`Class Section: ${currentAssessment.gradeLevel} - ${currentAssessment.section}`, 40, 125);

      doc.text(`Scholastic Year: ${activeYear?.name}`, 500, 95);
      doc.text(`Teacher Name: ${settings.teacherName}`, 500, 110);
      doc.text(`Date Generated: ${new Date().toLocaleDateString()}`, 500, 125);

      // Construct table rows
      const tableRows = sectionReportStudents.map((item, idx) => {
        const evalScore = evaluateScore(item.scoreObj.rawScore, currentAssessment.totalScore);
        return [
          item.studentObj!.classNumber,
          item.studentObj!.studentNumber,
          item.studentObj!.nickname,
          `${item.studentObj!.firstName} ${item.studentObj!.lastName}`,
          item.scoreObj.rawScore,
          `${evalScore.percentage}%`,
          evalScore.band,
          evalScore.remarks
        ];
      });

      // Render table
      autoTable(doc, {
        startY: 145,
        head: [[
          'No.', 'Student ID', 'Nickname', 'Full Student Name', 'Raw Score', 'Percentage', 'Band Rating', 'Remarks Feedback'
        ]],
        body: tableRows,
        theme: 'striped',
        headStyles: {
          fillColor: [27, 54, 93],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9
        },
        bodyStyles: {
          fontSize: 8.5
        },
        columnStyles: {
          0: { cellWidth: 35, halign: 'center' },
          1: { cellWidth: 80 },
          2: { cellWidth: 60 },
          4: { cellWidth: 55, halign: 'center' },
          5: { cellWidth: 55, halign: 'center' },
          6: { cellWidth: 80 },
        }
      });

      // Statistics grid at the end of PDF (Page 1)
      const finalY = ((doc as any).lastAutoTable?.finalY || 400) + 30;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(27, 54, 93);
      doc.text('COHORT STATISTICS INDEX', 40, finalY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(`Highest Mark Score: ${stats.highest}`, 40, finalY + 18);
      doc.text(`Lowest Mark Score: ${stats.lowest}`, 40, finalY + 32);
      doc.text(`Mean Class Score: ${stats.mean}`, 40, finalY + 46);
      doc.text(`Median Class Score: ${stats.median}`, 40, finalY + 60);

      doc.text(`Passing Percentage (&ge; Satisfactory): ${stats.passingPercentage}%`, 450, finalY + 18);
      doc.text(`Failure Percentage: ${stats.failurePercentage}%`, 450, finalY + 32);
      doc.text(`Standard Deviation: ${stats.stdDev}`, 450, finalY + 46);
      doc.text(`Total Pupils Tested: ${stats.studentCount}`, 450, finalY + 60);

      // --- PAGE 2: VISUALIZATION & CATEGORIZED STUDENT ROSTER DIRECTORY ---
      doc.addPage();

      // Header Banner
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(27, 54, 93); // Cambridge Blue Navy
      doc.text('COHORT PERFORMANCE VISUALIZATION & STUDENT DIRECTORY', 40, 45);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(`Assessment Scheme: ${currentAssessment.name} | Grade & Section: ${currentAssessment.gradeLevel} - ${currentAssessment.section}`, 40, 62);

      // Horizontal separator line
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(1);
      doc.line(40, 70, 802, 70);

      // Setup two-column layout
      const chartX = 40;
      const rosterX = 440;
      const chartY = 110;
      const rosterY = 110;

      // Color mapping for bands
      const bandColors: Record<string, [number, number, number]> = {
        'Excellent': [34, 197, 94],       // Green
        'Good': [59, 130, 246],            // Blue
        'Satisfactory': [234, 179, 8],     // Yellow/Amber
        'Basic': [107, 114, 128],          // Gray/Slate
        'Needs Improvement': [239, 68, 68] // Red
      };

      // 1. DRAW LEFT COLUMN: Performance Band Distribution (Bar Graph)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text('ACHIEVEMENT BAND DISTRIBUTION (BAR GRAPH)', chartX, chartY - 15);

      const bandsReversed = [...bands].reverse();
      const maxCount = Math.max(...bands.map(b => stats.distribution[b.name] || 0), 1);
      const chartMaxWidth = 260;
      const barHeight = 16;
      const barSpacing = 22;

      bandsReversed.forEach((b, index) => {
        const count = stats.distribution[b.name] || 0;
        const total = stats.studentCount || 1;
        const percentage = Math.round((count / total) * 100);
        const barWidth = (count / maxCount) * chartMaxWidth;
        const currentY = chartY + index * (barHeight + barSpacing);

        // Band Label
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105); // slate-600
        doc.text(`${b.name} (${b.min}-${b.max} pts):`, chartX, currentY + 12);

        // Bar Background
        doc.setFillColor(241, 245, 249); // slate-100
        doc.rect(chartX, currentY + 20, chartMaxWidth, 10, 'F');

        // Colored Fill Bar
        const rgb = bandColors[b.name] || [148, 163, 184];
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        if (barWidth > 0) {
          doc.rect(chartX, currentY + 20, barWidth, 10, 'F');
        }

        // Count Value text
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42); // slate-900
        doc.text(`${count} student${count !== 1 ? 's' : ''} (${percentage}%)`, chartX + chartMaxWidth + 12, currentY + 29);
      });

      // 2. DRAW RIGHT COLUMN: Grouped Student Directory
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text('STUDENT DIRECTORY BY ACHIEVEMENT LEVELS', rosterX, rosterY - 15);

      let currentRosterY = rosterY;
      bandsReversed.forEach((b) => {
        // Filter students in this band
        const studentsInBand = sectionReportStudents.filter(item => {
          const evalScore = evaluateScore(item.scoreObj.rawScore, currentAssessment.totalScore, currentAssessment.gradeLevel, currentSubject?.name);
          return evalScore.band === b.name;
        });

        const rgb = bandColors[b.name] || [148, 163, 184];

        // Level subtitle box
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.circle(rosterX + 5, currentRosterY + 4, 4, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(27, 54, 93); // Cambridge Blue Navy
        doc.text(`${b.name} Level (Roster: ${studentsInBand.length} pupil${studentsInBand.length !== 1 ? 's' : ''})`, rosterX + 16, currentRosterY + 7);

        // Names List
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);

        let heightUsed = 12;
        if (studentsInBand.length > 0) {
          const namesStr = studentsInBand
            .map(item => `${item.studentObj!.firstName} ${item.studentObj!.lastName} (${item.scoreObj.rawScore} pts)`)
            .join(', ');
          
          const splitNames = doc.splitTextToSize(namesStr, 340); // wrap column cleanly to width 340
          doc.text(splitNames, rosterX + 16, currentRosterY + 18);
          heightUsed = splitNames.length * 11 + 6;
        } else {
          doc.setFont('helvetica', 'italic');
          doc.setTextColor(148, 163, 184);
          doc.text('No students matched this achievement level', rosterX + 16, currentRosterY + 18);
          heightUsed = 16;
        }

        currentRosterY += 15 + heightUsed;
      });

      // Verification Approval Footer
      doc.setDrawColor(241, 245, 249);
      doc.line(40, 530, 802, 530);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text('CAMBRIDGE ASSESSMENT SUITE • DIGITAL COHORT LEDGER VERIFICATION', 40, 545);
      doc.text(`TEACHER IN CHARGE: ${settings.teacherName.toUpperCase()}`, 580, 545);

      doc.save(`${currentAssessment.name.replace(/\s+/g, '_')}_PDF_Report.pdf`);
      setAlertMessage('PDF Report Card saved and downloaded successfully!');
      setTimeout(() => setAlertMessage(''), 4000);
    } catch (e: any) {
      console.error(e);
      setAlertMessage(`PDF generation failed: ${e.message}`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div id="reports_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="border-b border-slate-100 pb-4">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Award className="w-5.5 h-5.5 text-blue-700" /> Cambridge Reports &amp; Exports Suite
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Prepare school-wide summaries, download print-ready individual progress logs, or output Excel documents with freeze panes and conditional formatting.
        </p>
      </div>

      {alertMessage && (
        <div id="report_alert_banner" className="p-3 bg-blue-50 border border-blue-200 text-blue-700 text-xs rounded-lg font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-500" />
          <span>{alertMessage}</span>
        </div>
      )}

      {/* Selector layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Reports Navigation Bar */}
        <div className="bg-white border border-slate-200/60 rounded-xl p-4.5 shadow-sm space-y-2 h-fit">
          <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider block mb-2">Available Formats</span>
          
          <button
            onClick={() => setReportType('individual')}
            className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2 cursor-pointer ${reportType === 'individual' ? 'bg-blue-700 text-white shadow' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-100'}`}
          >
            <User className="w-4 h-4" /> Individual Report Card
          </button>
          
          <button
            onClick={() => setReportType('section')}
            className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2 cursor-pointer ${reportType === 'section' ? 'bg-blue-700 text-white shadow' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-100'}`}
          >
            <Layers className="w-4 h-4" /> Section Performance Card
          </button>

          <button
            onClick={() => setReportType('subject')}
            className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2 cursor-pointer ${reportType === 'subject' ? 'bg-blue-700 text-white shadow' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-100'}`}
          >
            <BookOpen className="w-4 h-4" /> Subject Curriculum Ledger
          </button>

          <button
            onClick={() => setReportType('consolidated')}
            className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2 cursor-pointer ${reportType === 'consolidated' ? 'bg-blue-700 text-white shadow' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-100'}`}
          >
            <FileSpreadsheet className="w-4 h-4 text-blue-600" /> Consolidated Markbook
          </button>

          <button
            onClick={() => setReportType('summary')}
            className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2 cursor-pointer ${reportType === 'summary' ? 'bg-blue-700 text-white shadow' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-100'}`}
          >
            <Users className="w-4 h-4" /> School Summary Matrix
          </button>

          <button
            onClick={() => setReportType('master')}
            className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold text-left transition flex items-center gap-2 cursor-pointer ${reportType === 'master' ? 'bg-gradient-to-r from-blue-700 to-indigo-800 text-white shadow' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-100'}`}
          >
            <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" /> Master School Ledger
          </button>
        </div>

        {/* Report configuration & preview */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Controls Bar */}
          <div className="bg-white border border-slate-100 p-4.5 rounded-xl shadow-sm flex flex-col md:flex-row items-end gap-4 text-xs">
            {reportType === 'individual' && (
              <div className="flex-1 w-full">
                <label className="block font-semibold text-slate-500 mb-1">Select Student Profile</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 bg-white"
                >
                  {students.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.lastName}, {s.firstName} ({s.gradeLevel} - {s.section})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(reportType === 'section' || reportType === 'subject') && (
              <div className="flex-1 w-full">
                <label className="block font-semibold text-slate-500 mb-1 font-sans">Target Assessment Schema</label>
                <select
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 bg-white font-semibold"
                >
                  {activeYearAssessments.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.gradeLevel} - {a.section})</option>
                  ))}
                </select>
              </div>
            )}

            {reportType === 'consolidated' && (
              <>
                <div className="flex-1 w-full">
                  <label className="block font-semibold text-slate-500 mb-1">Grade Level</label>
                  <select
                    value={selectedGradeConsolidated}
                    onChange={(e) => {
                      const gName = e.target.value;
                      setSelectedGradeConsolidated(gName);
                      const gObj = grades.find(g => g.name === gName);
                      if (gObj && gObj.sections.length > 0) {
                        setSelectedSectionConsolidated(gObj.sections[0]);
                      }
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 bg-white font-semibold"
                  >
                    {grades.map(g => (
                      <option key={g.id} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 w-full">
                  <label className="block font-semibold text-slate-500 mb-1">Section</label>
                  <select
                    value={selectedSectionConsolidated}
                    onChange={(e) => setSelectedSectionConsolidated(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 bg-white font-semibold"
                  >
                    {grades.find(g => g.name === selectedGradeConsolidated)?.sections.map(sec => (
                      <option key={sec} value={sec}>{sec}</option>
                    )) || <option value="">-</option>}
                  </select>
                </div>
              </>
            )}

            {reportType === 'summary' && (
              <div className="flex-1 w-full">
                <label className="block font-semibold text-slate-500 mb-1">Academic Year</label>
                <select className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 bg-white" disabled>
                  <option>{activeYear?.name || 'Active term'}</option>
                </select>
              </div>
            )}

            {reportType === 'master' && (
              <div className="flex-1 w-full bg-slate-50/50 border border-slate-200 p-2.5 rounded-lg text-slate-600 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="leading-snug text-[11px]">
                  Compilation mode active for <strong>all {grades.length} grade levels</strong> and <strong>every curriculum subject</strong>. Click export to generate the master sheets.
                </span>
              </div>
            )}

            {/* Quick Export action buttons */}
            <div className="flex gap-2 w-full md:w-auto shrink-0 justify-end">
              <button
                onClick={handleExportToExcel}
                disabled={isExportingExcel || (reportType !== 'consolidated' && reportType !== 'master' && reportType !== 'summary' && !selectedAssessmentId)}
                className="px-3.5 py-2 border border-emerald-200 hover:bg-emerald-50 text-emerald-800 bg-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Export Excel
              </button>
              <button
                onClick={handleExportToPdf}
                disabled={isExportingPdf || (reportType !== 'consolidated' && reportType !== 'master' && reportType !== 'summary' && !selectedAssessmentId)}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <FileDown className="w-4 h-4" /> Export PDF
              </button>
              <button
                onClick={() => window.print()}
                className="px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" /> Print Card
              </button>
            </div>
          </div>

          {/* REPORT PREVIEW STAGE (Emulating physical printouts) */}
          <div id="printable_report_card" className="bg-white border border-slate-200 rounded-xl p-8 shadow-md relative min-h-[400px] text-slate-700 text-xs">
            
            {/* 1. INDIVIDUAL REPORT PREVIEW */}
            {reportType === 'individual' && currentStudent && (
              <div className="space-y-6">
                {/* School Header */}
                <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-blue-900 block">{settings.schoolName}</span>
                    <span className="text-[10px] text-slate-400 font-medium block mt-0.5">{settings.schoolAddress}</span>
                    <span className="text-sm font-semibold text-slate-800 mt-2 block">INDIVIDUAL PUPIL PROGRESS REPORT CARD</span>
                  </div>
                  <div className="text-right">
                    <span className="text-3xl text-slate-300">🎓</span>
                    <span className="text-[9px] text-slate-400 block mt-1">AY {activeYear?.name || 'Active'}</span>
                  </div>
                </div>

                {/* Profile Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div>
                    <span className="text-slate-400 block uppercase text-[9px] font-mono">Student Name:</span>
                    <span className="font-bold text-slate-800">{currentStudent.firstName} {currentStudent.lastName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block uppercase text-[9px] font-mono">Student ID No:</span>
                    <span className="font-mono font-bold text-slate-700">{currentStudent.studentNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block uppercase text-[9px] font-mono">Scholastic Placement:</span>
                    <span className="font-semibold text-slate-800">{currentStudent.gradeLevel} - {currentStudent.section}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block uppercase text-[9px] font-mono">Lead Teacher:</span>
                    <span className="font-semibold text-slate-800">{settings.teacherName}</span>
                  </div>
                </div>

                {/* Performance table */}
                <div className="space-y-3">
                  <span className="font-bold text-xs text-slate-800 block">Assessment Records Summary</span>
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-100 font-mono uppercase text-[9px] text-slate-400">
                        <tr>
                          <th className="p-2.5">Academic Assessment</th>
                          <th className="p-2.5">Curriculum Subject</th>
                          <th className="p-2.5 text-center">Raw Mark</th>
                          <th className="p-2.5 text-center">Percentage</th>
                          <th className="p-2.5">Band Rating</th>
                          <th className="p-2.5">Teacher Comments Feedback</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentReportsData.map((d, idx) => {
                          const bandsList = getPerformanceBands(d.maxScore);
                          const matchedB = bandsList.find(b => b.name === d.scoreObj.band);
                          return (
                            <tr key={idx} className="hover:bg-slate-50/40">
                              <td className="p-2.5 font-semibold text-slate-800">{d.assessmentName}</td>
                              <td className="p-2.5 text-slate-600">{d.subjectName}</td>
                              <td className="p-2.5 text-center font-mono font-bold">{d.scoreObj.rawScore} / {d.maxScore}</td>
                              <td className="p-2.5 text-center font-mono font-bold text-slate-600">{d.scoreObj.percentage}%</td>
                              <td className="p-2.5">
                                <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[9px] font-bold border ${matchedB?.bgClass || 'bg-slate-50 text-slate-400'}`}>
                                  {d.scoreObj.band}
                                </span>
                              </td>
                              <td className="p-2.5 text-slate-400 text-[11px] font-medium leading-tight">
                                {d.scoreObj.remarks}
                              </td>
                            </tr>
                          );
                        })}
                        {studentReportsData.length === 0 && (
                          <tr>
                            <td colSpan={6} className="p-6 text-center text-slate-400 font-mono">
                              No assessment score matrices logged for this student profile.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Comments box and signature footer */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-100">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-1.5">
                    <span className="text-[10px] text-slate-400 font-mono uppercase block">Principal General Assessment Remarks:</span>
                    <p className="text-slate-600 text-[11px] leading-relaxed italic">
                      "Alexander demonstrates highly consistent attention to Checkpoint rubrics. Continued reinforcement of mock question structures will set an outstanding baseline for Cambridge finals."
                    </p>
                  </div>
                  <div className="flex flex-col justify-end items-end space-y-1 pr-6">
                    <span className="w-40 border-b border-slate-300"></span>
                    <span className="text-[10px] text-slate-400 font-mono uppercase block">Dr. Sarah Jenkins (Head of Dept.)</span>
                    <span className="text-[9px] text-slate-300 font-mono">Digital Verification Approved</span>
                  </div>
                </div>
              </div>
            )}

            {/* 2. SECTION / COHORT REPORT PREVIEW */}
            {reportType === 'section' && currentAssessment && (
              <div className="space-y-6">
                {/* Header */}
                <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-blue-900 block">{settings.schoolName}</span>
                    <span className="text-sm font-semibold text-slate-800 block mt-1">CLASS COHORT RECORDBOOK &amp; SUMMARY</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      Assessment: {currentAssessment.name} &bull; Placement: {currentAssessment.gradeLevel} - {currentAssessment.section}
                    </span>
                  </div>
                  <div className="text-right text-[10px] font-mono text-slate-400">
                    <span>AY {activeYear?.name}</span>
                    <span className="block text-[9px] mt-1">Max score: {currentAssessment.totalScore}</span>
                  </div>
                </div>

                {/* Pupil registries */}
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-100 font-mono uppercase text-[9px] text-slate-400">
                      <tr>
                        <th className="p-2">Class No.</th>
                        <th className="p-2">Student Number</th>
                        <th className="p-2">Student Full Name</th>
                        <th className="p-2 text-center">Raw Score</th>
                        <th className="p-2 text-center">Percentage</th>
                        <th className="p-2">Achievement Rating</th>
                        <th className="p-2">Individual Feedback Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sectionReportStudents.map(item => {
                        const matchedB = bands.find(b => b.name === item.scoreObj.band);
                        return (
                          <tr key={item.studentObj!.id} className="hover:bg-slate-50/40">
                            <td className="p-2 font-mono text-slate-400">{item.studentObj!.classNumber}</td>
                            <td className="p-2 font-mono text-slate-500">{item.studentObj!.studentNumber}</td>
                            <td className="p-2 font-semibold text-slate-800">{item.studentObj!.lastName}, {item.studentObj!.firstName}</td>
                            <td className="p-2 text-center font-mono font-bold text-slate-700">{item.scoreObj.rawScore}</td>
                            <td className="p-2 text-center font-mono text-slate-500">{item.scoreObj.percentage}%</td>
                            <td className="p-2">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${matchedB?.bgClass || 'bg-slate-50 text-slate-400'}`}>
                                {item.scoreObj.band}
                              </span>
                            </td>
                            <td className="p-2 text-slate-400 text-[10px] leading-snug">{item.scoreObj.remarks}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Statistics panel at bottom */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                  <span className="font-bold text-xs text-slate-800 block">Class Performance Diagnostics</span>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[11px] font-mono">
                    <div>
                      <span className="text-[9px] text-slate-400 font-sans block uppercase">Highest mark:</span>
                      <strong className="text-slate-700">{stats.highest} pts</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 font-sans block uppercase">Lowest mark:</span>
                      <strong className="text-slate-700">{stats.lowest} pts</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 font-sans block uppercase">Class Mean:</span>
                      <strong className="text-slate-700">{stats.mean} pts</strong>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 font-sans block uppercase">Passing (&ge; Sat):</span>
                      <strong className="text-emerald-700 font-bold">{stats.passingPercentage}%</strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3. SUBJECT LEDGER PREVIEW */}
            {reportType === 'subject' && currentAssessment && (
              <div className="space-y-6">
                <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-blue-900 block">{settings.schoolName}</span>
                    <span className="text-sm font-semibold text-slate-800 block mt-1">CURRICULUM SUBJECT LEDGER MATRIX</span>
                    <span className="text-xs text-slate-500 block mt-0.5">Subject: {currentSubject?.name} &bull; Max available: {currentAssessment.totalScore} points</span>
                  </div>
                  <span className="text-[10px] bg-indigo-50 border border-indigo-100 rounded-full px-2.5 py-0.5 text-indigo-700 font-bold font-mono uppercase">
                    Checkpoint Paper
                  </span>
                </div>

                <div className="p-4 bg-blue-50/30 border border-blue-100/50 rounded-xl flex items-center justify-between text-xs">
                  <div className="space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-mono block">Associated Assessment Scheme:</span>
                    <span className="font-bold text-slate-800 text-sm">{currentAssessment.name}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-400 text-[10px] uppercase font-mono block">Aggregate Cohort Avg:</span>
                    <span className="text-lg font-bold font-mono text-blue-700">{stats.mean} marks ({stats.averagePercentage}%)</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                    <span className="font-bold text-xs text-slate-800 block">Performance Highlights</span>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <p>• Highest individual achievement score reached: <strong>{stats.highest}</strong> marks.</p>
                      <p>• Central median position stands at: <strong>{stats.median}</strong> marks.</p>
                      <p>• Standard deviation of scores dispersion: <strong>{stats.stdDev}</strong> marks.</p>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2">
                    <span className="font-bold text-xs text-slate-800 block">Band Categorization</span>
                    <div className="space-y-1">
                      {bands.slice().reverse().map(b => (
                        <div key={b.name} className="flex justify-between text-[11px]">
                          <span className="text-slate-600">{b.name}:</span>
                          <span className="font-bold font-mono">{stats.distribution[b.name] || 0} students</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. SCHOOL SUMMARY PREVIEW */}
            {reportType === 'summary' && (
              <div className="space-y-6">
                <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-blue-900 block">{settings.schoolName}</span>
                    <span className="text-sm font-semibold text-slate-800 block mt-1">SCHOLASTIC INSTITUTIONAL DASHBOARD MATRIX</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Summary across registered pupils, courses, and checkpoints</span>
                  </div>
                  <span className="text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-600 font-mono">VERIFIED DATA</span>
                </div>

                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Total Registered Pupils</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{students.length}</span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Active Placement Directory</span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Curriculum Subjects</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{subjects.length}</span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Standard Paper Mapping</span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Checkpoint Assessments</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{activeYearAssessments.length}</span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Active Year Schemes</span>
                  </div>
                </div>

                <div className="p-4 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 space-y-2">
                  <span className="font-bold text-xs text-slate-700 block">Authorized Signatory Clearance</span>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    This report compiles raw score inputs logged by accredited instructors. All grading bandwidth calculations comply with standard Cambridge Checkpoint practice rubrics. Principal's desk authorization is cleared automatically on final submission.
                  </p>
                </div>
              </div>
            )}

            {/* 5. CONSOLIDATED MULTI-SUBJECT MARKBOOK PREVIEW */}
            {reportType === 'consolidated' && (
              <div className="space-y-6">
                <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-blue-900 block">{settings.schoolName}</span>
                    <span className="text-sm font-semibold text-slate-800 block mt-1">CONSOLIDATED MULTI-SUBJECT MARKBOOK MATRIX</span>
                    <span className="text-xs text-slate-500 block mt-0.5">
                      Grade Level: <span className="font-bold text-slate-700">{selectedGradeConsolidated}</span> &bull; Section: <span className="font-bold text-slate-700">{selectedSectionConsolidated}</span> &bull; Total Cohort: {consolidatedStudents.length} pupils
                    </span>
                  </div>
                  <span className="text-[10px] bg-emerald-50 border border-emerald-100 rounded-full px-2.5 py-0.5 text-emerald-700 font-bold font-mono uppercase">
                    Consolidated Ledger
                  </span>
                </div>

                {consolidatedStudents.length === 0 ? (
                  <div className="p-12 text-center text-slate-400 font-mono border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                    No students found in {selectedGradeConsolidated} - {selectedSectionConsolidated}.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-sm">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[9px] text-slate-500">
                        <tr>
                          <th className="p-3 border-r border-slate-100 text-center">No.</th>
                          <th className="p-3 border-r border-slate-100">Student Number</th>
                          <th className="p-3 border-r border-slate-100">Student Name</th>
                          <th className="p-3 border-r border-slate-100 text-center">Gender</th>
                          {subjects.map(sub => (
                            <th key={sub.id} className="p-3 border-r border-slate-100 text-center min-w-[110px]">
                              {sub.name}
                              <span className="block text-[8px] text-slate-400 font-normal normal-case">Max: {sub.totalItems} pts</span>
                            </th>
                          ))}
                          <th className="p-3 text-center bg-blue-50/50">Avg %</th>
                          <th className="p-3 text-center bg-blue-50/50">Overall Band</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[11px]">
                        {consolidatedStudents.map((s) => {
                          let totalPct = 0;
                          let scoredCount = 0;
                          
                          return (
                            <tr key={s.id} className="hover:bg-slate-50/30">
                              <td className="p-3 border-r border-slate-100 font-mono text-center text-slate-400">{s.classNumber}</td>
                              <td className="p-3 border-r border-slate-100 font-mono text-slate-600">{s.studentNumber}</td>
                              <td className="p-3 border-r border-slate-100 font-semibold text-slate-800 whitespace-nowrap">
                                {s.lastName}, {s.firstName}
                              </td>
                              <td className="p-3 border-r border-slate-100 text-center text-slate-500">{s.gender}</td>
                              {subjects.map(sub => {
                                const scoreInfo = getStudentSubjectScore(s, sub);
                                if (scoreInfo) {
                                  totalPct += scoreInfo.percentage;
                                  scoredCount++;
                                  const evalResult = evaluateScore(scoreInfo.rawScore, scoreInfo.totalScore, selectedGradeConsolidated, sub.name);
                                  
                                  let badgeStyle = 'bg-slate-100 text-slate-700';
                                  if (evalResult.band === 'Excellent') badgeStyle = 'bg-green-50 text-green-700 border border-green-100';
                                  else if (evalResult.band === 'Good') badgeStyle = 'bg-blue-50 text-blue-700 border border-blue-100';
                                  else if (evalResult.band === 'Satisfactory') badgeStyle = 'bg-yellow-50 text-yellow-800 border border-yellow-100';
                                  else if (evalResult.band === 'Basic') badgeStyle = 'bg-gray-100 text-gray-700 border border-gray-200';
                                  else if (evalResult.band === 'Needs Improvement') badgeStyle = 'bg-red-50 text-red-700 border border-red-100';

                                  return (
                                    <td key={sub.id} className="p-3 border-r border-slate-100 text-center whitespace-nowrap">
                                      <div className="flex flex-col items-center gap-0.5">
                                        <span className="font-mono font-bold text-slate-800">{scoreInfo.rawScore} <span className="text-[9px] text-slate-400 font-normal">/ {scoreInfo.totalScore}</span></span>
                                        <span className={`px-1 py-0.2 rounded text-[8px] font-bold ${badgeStyle}`}>
                                          {evalResult.band}
                                        </span>
                                      </div>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={sub.id} className="p-3 border-r border-slate-100 text-center text-slate-300 font-mono italic">
                                    -
                                  </td>
                                );
                              })}
                              
                              {/* Calculate and render overall average and band */}
                              {(() => {
                                const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
                                if (finalAvg !== null) {
                                  let finalBand = 'Basic';
                                  let finalStyle = 'bg-gray-100 text-gray-700';
                                  if (finalAvg >= 85) {
                                    finalBand = 'Excellent';
                                    finalStyle = 'bg-green-100 text-green-800 border border-green-200';
                                  } else if (finalAvg >= 70) {
                                    finalBand = 'Good';
                                    finalStyle = 'bg-blue-100 text-blue-800 border border-blue-200';
                                  } else if (finalAvg >= 55) {
                                    finalBand = 'Satisfactory';
                                    finalStyle = 'bg-yellow-100 text-yellow-800 border border-yellow-200';
                                  } else if (finalAvg >= 40) {
                                    finalBand = 'Basic';
                                    finalStyle = 'bg-gray-100 text-gray-700 border border-gray-200';
                                  } else {
                                    finalBand = 'Needs Improvement';
                                    finalStyle = 'bg-red-100 text-red-800 border border-red-200';
                                  }

                                  return (
                                    <>
                                      <td className="p-3 text-center font-mono font-bold text-blue-700 bg-blue-50/20">{finalAvg}%</td>
                                      <td className="p-3 text-center bg-blue-50/20">
                                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${finalStyle}`}>
                                          {finalBand}
                                        </span>
                                      </td>
                                    </>
                                  );
                                }
                                return (
                                  <>
                                    <td className="p-3 text-center text-slate-300 font-mono bg-blue-50/10 italic">-</td>
                                    <td className="p-3 text-center text-slate-300 font-mono bg-blue-50/10 italic">-</td>
                                  </>
                                );
                              })()}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                
                <div className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Calculations automatically incorporate Cambridge raw score curves and manual/static records dynamically.</span>
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                    Security Verification: Dr. Sarah Jenkins
                  </div>
                </div>
              </div>
            )}

            {/* 6. MASTER SCHOOL-WIDE MULTI-GRADE LEDGER PREVIEW */}
            {reportType === 'master' && (
              <div className="space-y-6 animate-fade-in">
                <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                  <div>
                    <span className="text-xl font-bold tracking-tight text-indigo-900 block">{settings.schoolName}</span>
                    <span className="text-sm font-semibold text-slate-800 block mt-1">MASTER SCHOOL-WIDE SCHOLASTIC LEDGER</span>
                    <span className="text-xs text-slate-500 block mt-0.5">
                      Academic Year: <span className="font-bold text-slate-700">{activeYear?.name || 'Active term'}</span> &bull; Total School Cohort: {students.length} pupils &bull; Curriculum Subjects: {subjects.length} mapped
                    </span>
                  </div>
                  <span className="text-[10px] bg-indigo-50 border border-indigo-100 rounded-full px-2.5 py-0.5 text-indigo-700 font-bold font-mono uppercase">
                    School Master Registry
                  </span>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-center">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Registered Pupils</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{students.length}</span>
                    <span className="text-[10px] text-indigo-600 font-semibold mt-0.5 block">Across all grades</span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Curriculum Subjects</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{subjects.length}</span>
                    <span className="text-[10px] text-emerald-600 font-semibold mt-0.5 block">Full paper coverage</span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Grade Placements</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{grades.length}</span>
                    <span className="text-[10px] text-amber-600 font-semibold mt-0.5 block">Levels 7 through 9</span>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 shadow-sm">
                    <span className="text-slate-400 text-[9px] uppercase font-mono block">Active Assessments</span>
                    <span className="text-2xl font-bold text-slate-800 block mt-1">{activeYearAssessments.length}</span>
                    <span className="text-[10px] text-blue-600 font-semibold mt-0.5 block">Yearly schemes</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-slate-700 font-sans">Full Cohort Matriculation Ledger</span>
                    <span className="text-[10px] text-slate-400 font-mono">Scroll horizontally/vertically to inspect</span>
                  </div>

                  <div className="overflow-auto border border-slate-200 rounded-xl shadow-sm max-h-[450px]">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[9px] text-slate-500 sticky top-0 z-10">
                        <tr>
                          <th className="p-3 border-r border-slate-100 text-center bg-slate-50 sticky left-0 z-20">Grade</th>
                          <th className="p-3 border-r border-slate-100 text-center bg-slate-50 sticky left-14 z-20">Sec</th>
                          <th className="p-3 border-r border-slate-100 text-center bg-slate-50">No.</th>
                          <th className="p-3 border-r border-slate-100 bg-slate-50">Student Number</th>
                          <th className="p-3 border-r border-slate-100 bg-slate-50 min-w-[130px]">Student Name</th>
                          <th className="p-3 border-r border-slate-100 text-center bg-slate-50">Gender</th>
                          {subjects.map(sub => (
                            <th key={sub.id} className="p-3 border-r border-slate-100 text-center min-w-[110px] bg-slate-50">
                              {sub.name}
                              <span className="block text-[8px] text-slate-400 font-normal normal-case">Max: {sub.totalItems} pts</span>
                            </th>
                          ))}
                          <th className="p-3 text-center bg-indigo-50/50 sticky right-24 z-20 font-bold">Avg %</th>
                          <th className="p-3 text-center bg-indigo-50/50 sticky right-0 z-20 font-bold">Overall Band</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-[11px]">
                        {students.map((s) => {
                          let totalPct = 0;
                          let scoredCount = 0;
                          
                          return (
                            <tr key={s.id} className="hover:bg-slate-50/30 group">
                              <td className="p-3 border-r border-slate-100 font-mono text-center font-bold text-indigo-700 sticky left-0 bg-white group-hover:bg-slate-50/80 z-10">{s.gradeLevel}</td>
                              <td className="p-3 border-r border-slate-100 font-mono text-center text-slate-500 sticky left-14 bg-white group-hover:bg-slate-50/80 z-10">{s.section}</td>
                              <td className="p-3 border-r border-slate-100 font-mono text-center text-slate-400">{s.classNumber}</td>
                              <td className="p-3 border-r border-slate-100 font-mono text-slate-600">{s.studentNumber}</td>
                              <td className="p-3 border-r border-slate-100 font-semibold text-slate-800 whitespace-nowrap bg-white group-hover:bg-slate-50/80">
                                {s.lastName}, {s.firstName}
                              </td>
                              <td className="p-3 border-r border-slate-100 text-center text-slate-500">{s.gender}</td>
                              {subjects.map(sub => {
                                const scoreInfo = getStudentSubjectScoreForGradeSection(s, sub, s.gradeLevel, s.section);
                                if (scoreInfo) {
                                  totalPct += scoreInfo.percentage;
                                  scoredCount++;
                                  const evalResult = evaluateScore(scoreInfo.rawScore, scoreInfo.totalScore, s.gradeLevel, sub.name);
                                  
                                  let badgeStyle = 'bg-slate-100 text-slate-700';
                                  if (evalResult.band === 'Excellent') badgeStyle = 'bg-green-50 text-green-700 border border-green-100';
                                  else if (evalResult.band === 'Good') badgeStyle = 'bg-blue-50 text-blue-700 border border-blue-100';
                                  else if (evalResult.band === 'Satisfactory') badgeStyle = 'bg-yellow-50 text-yellow-800 border border-yellow-100';
                                  else if (evalResult.band === 'Basic') badgeStyle = 'bg-gray-100 text-gray-700 border border-gray-200';
                                  else if (evalResult.band === 'Needs Improvement') badgeStyle = 'bg-red-50 text-red-700 border border-red-100';

                                  return (
                                    <td key={sub.id} className="p-3 border-r border-slate-100 text-center whitespace-nowrap">
                                      <div className="flex flex-col items-center gap-0.5">
                                        <span className="font-mono font-bold text-slate-800">{scoreInfo.rawScore} <span className="text-[9px] text-slate-400 font-normal">/ {scoreInfo.totalScore}</span></span>
                                        <span className={`px-1 py-0.2 rounded text-[8px] font-bold ${badgeStyle}`}>
                                          {evalResult.band}
                                        </span>
                                      </div>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={sub.id} className="p-3 border-r border-slate-100 text-center text-slate-300 font-mono italic">
                                    -
                                  </td>
                                );
                              })}
                              
                              {/* Calculate and render overall average and band */}
                              {(() => {
                                const finalAvg = scoredCount > 0 ? Math.round(totalPct / scoredCount) : null;
                                if (finalAvg !== null) {
                                  let finalBand = 'Basic';
                                  let finalStyle = 'bg-gray-100 text-gray-700';
                                  if (finalAvg >= 85) {
                                    finalBand = 'Excellent';
                                    finalStyle = 'bg-green-100 text-green-800 border border-green-200';
                                  } else if (finalAvg >= 70) {
                                    finalBand = 'Good';
                                    finalStyle = 'bg-blue-100 text-blue-800 border border-blue-200';
                                  } else if (finalAvg >= 55) {
                                    finalBand = 'Satisfactory';
                                    finalStyle = 'bg-yellow-100 text-yellow-800 border border-yellow-200';
                                  } else if (finalAvg >= 40) {
                                    finalBand = 'Basic';
                                    finalStyle = 'bg-gray-100 text-gray-700 border border-gray-200';
                                  } else {
                                    finalBand = 'Needs Improvement';
                                    finalStyle = 'bg-red-100 text-red-800 border border-red-200';
                                  }

                                  return (
                                    <>
                                      <td className="p-3 text-center font-mono font-bold text-indigo-700 bg-indigo-50/20 sticky right-24 bg-indigo-50 group-hover:bg-indigo-100 z-10">{finalAvg}%</td>
                                      <td className="p-3 text-center bg-indigo-50/20 sticky right-0 bg-indigo-50 group-hover:bg-indigo-100 z-10">
                                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${finalStyle}`}>
                                          {finalBand}
                                        </span>
                                      </td>
                                    </>
                                  );
                                }
                                return (
                                  <>
                                    <td className="p-3 text-center text-slate-300 font-mono bg-indigo-50/10 italic sticky right-24 bg-indigo-50/50 z-10">-</td>
                                    <td className="p-3 text-center text-slate-300 font-mono bg-indigo-50/10 italic sticky right-0 bg-indigo-50/50 z-10">-</td>
                                  </>
                                );
                              })()}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                
                <div className="p-4 border border-indigo-100 rounded-xl bg-indigo-50/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                    <span>School-wide master reports are dynamically computed across different class placements automatically.</span>
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-wider text-slate-400">
                    Authority Cleared: Principal's Academic Registry
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
