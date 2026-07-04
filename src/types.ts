/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface AcademicYear {
  id: string;
  name: string; // e.g., "2025-2026"
  isActive: boolean;
}

export interface GradeLevel {
  id: string;
  name: string; // e.g., "Grade 7"
  sections: string[]; // e.g., ["A", "B", "C"]
}

export interface Student {
  id: string;
  classNumber: string;
  studentNumber: string;
  nickname: string;
  firstName: string;
  lastName: string;
  gender: 'Male' | 'Female' | string;
  dob: string;
  nationality: string;
  status: 'Active' | 'Inactive' | string;
  gradeLevel: string; // e.g., "Grade 7"
  section: string; // e.g., "A"
  subjectScores?: Record<string, number>;
}

export interface Subject {
  id: string;
  name: string; // e.g., "Mathematics"
  totalItems: number; // e.g., 50
}

export interface Assessment {
  id: string;
  academicYearId: string;
  gradeLevel: string;
  section: string;
  subjectId: string;
  name: string; // e.g., "Checkpoint Practice Test 1"
  totalScore: number; // e.g., 50
  dateCreated: string;
}

export interface Score {
  id: string;
  assessmentId: string;
  studentId: string;
  rawScore: number;
  percentage: number;
  band: 'Excellent' | 'Good' | 'Satisfactory' | 'Basic' | 'Needs Improvement';
  remarks: string;
}

export interface SchoolSettings {
  schoolName: string;
  schoolLogo: string; // Base64 or placeholder URL
  schoolAddress: string;
  teacherName: string;
  colors: {
    excellent: string;
    good: string;
    satisfactory: string;
    basic: string;
    needsImprovement: string;
  };
}

// Performance Band Structure
export interface BandRange {
  name: 'Excellent' | 'Good' | 'Satisfactory' | 'Basic' | 'Needs Improvement';
  min: number;
  max: number;
  color: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

/**
 * Dynamically computes performance bands based on the Cambridge Checkpoint algorithm:
 * 1. Base width B = floor(T / 5)
 * 2. Remainder R = T % 5
 * 3. Distribute remainder R to the highest bands first (Good & Excellent)
 */
export function getPerformanceBands(totalScore: number, gradeLevelName?: string, subjectName?: string): BandRange[] {
  const names: Array<'Needs Improvement' | 'Basic' | 'Satisfactory' | 'Good' | 'Excellent'> = [
    'Needs Improvement',
    'Basic',
    'Satisfactory',
    'Good',
    'Excellent'
  ];

  const colors = {
    'Needs Improvement': '#ef4444', // red
    'Basic': '#6b7280',            // gray
    'Satisfactory': '#eab308',     // yellow
    'Good': '#3b82f6',             // blue
    'Excellent': '#22c55e'         // green
  };

  const bgClasses = {
    'Needs Improvement': 'bg-red-50 text-red-700 border-red-200',
    'Basic': 'bg-gray-50 text-gray-700 border-gray-200',
    'Satisfactory': 'bg-yellow-50 text-yellow-800 border-yellow-200',
    'Good': 'bg-blue-50 text-blue-700 border-blue-200',
    'Excellent': 'bg-green-50 text-green-700 border-green-200'
  };

  const borderClasses = {
    'Needs Improvement': 'border-red-300 focus:ring-red-500 text-red-900 bg-red-50',
    'Basic': 'border-gray-300 focus:ring-gray-500 text-gray-900 bg-gray-50',
    'Satisfactory': 'border-yellow-300 focus:ring-yellow-500 text-yellow-900 bg-yellow-50',
    'Good': 'border-blue-300 focus:ring-blue-500 text-blue-900 bg-blue-50',
    'Excellent': 'border-green-300 focus:ring-green-500 text-green-900 bg-green-50'
  };

  const textClasses = {
    'Needs Improvement': 'text-red-600',
    'Basic': 'text-gray-500',
    'Satisfactory': 'text-yellow-600',
    'Good': 'text-blue-600',
    'Excellent': 'text-green-600'
  };

  // If custom ranges are stored in localStorage for this combination, retrieve them.
  if (gradeLevelName && subjectName) {
    const key = `custom_bands_${gradeLevelName.replace(/\s+/g, '_')}_${subjectName.replace(/\s+/g, '_')}`;
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length === 5) {
          return names.map(name => {
            const range = parsed.find(p => p.name === name);
            return {
              name,
              min: range ? Number(range.min) : 0,
              max: range ? Number(range.max) : 0,
              color: colors[name],
              bgClass: bgClasses[name],
              borderClass: borderClasses[name],
              textClass: textClasses[name]
            };
          });
        }
      } catch (e) {
        console.error('Error parsing custom bands from storage:', e);
      }
    }
  }

  const q = Math.floor(totalScore / 5);
  const r = totalScore % 5;
  
  // Base widths
  const widths = [q, q, q, q, q];
  // Distribute the remainder to the highest bands
  for (let i = 0; i < r; i++) {
    widths[4 - i] += 1;
  }

  const bands: BandRange[] = [];
  let start = 0;

  for (let i = 0; i < 5; i++) {
    const end = start + (i === 0 ? widths[i] : widths[i]); // Needs Improvement starts at 0 and adds width
    const minVal = i === 0 ? 0 : start;
    const maxVal = end;
    
    bands.push({
      name: names[i],
      min: minVal,
      max: maxVal,
      color: colors[names[i]],
      bgClass: bgClasses[names[i]],
      borderClass: borderClasses[names[i]],
      textClass: textClasses[names[i]]
    });
    
    start = end + 1;
  }

  return bands;
}

/**
 * Calculates student percentage, performance band, and remarks
 */
export function evaluateScore(
  rawScore: number,
  totalScore: number,
  gradeLevelName?: string,
  subjectName?: string
): {
  percentage: number;
  band: 'Excellent' | 'Good' | 'Satisfactory' | 'Basic' | 'Needs Improvement';
  remarks: string;
} {
  const percentage = totalScore > 0 ? parseFloat(((rawScore / totalScore) * 100).toFixed(1)) : 0;
  const bands = getPerformanceBands(totalScore, gradeLevelName, subjectName);
  
  let band: 'Excellent' | 'Good' | 'Satisfactory' | 'Basic' | 'Needs Improvement' = 'Needs Improvement';
  for (const b of bands) {
    if (rawScore >= b.min && rawScore <= b.max) {
      band = b.name;
      break;
    }
  }

  // Generate encouraging remarks
  let remarks = '';
  switch (band) {
    case 'Excellent':
      remarks = 'Outstanding performance. Solid mastery.';
      break;
    case 'Good':
      remarks = 'Good work. High level of understanding.';
      break;
    case 'Satisfactory':
      remarks = 'Satisfactory achievement. Core skills met.';
      break;
    case 'Basic':
      remarks = 'Developing competence. Requires practice.';
      break;
    case 'Needs Improvement':
      remarks = 'Needs immediate support and intervention.';
      break;
  }

  return { percentage, band, remarks };
}

/**
 * Computes deep assessment statistics
 */
export interface AssessmentStats {
  highest: number;
  lowest: number;
  mean: number;
  median: number;
  mode: number[];
  range: number;
  stdDev: number;
  passingCount: number;
  passingPercentage: number;
  failureCount: number;
  failurePercentage: number;
  averagePercentage: number;
  studentCount: number;
  distribution: Record<string, number>;
}

export function calculateStatistics(
  scores: number[],
  totalScore: number,
  gradeLevelName?: string,
  subjectName?: string
): AssessmentStats {
  const n = scores.length;
  if (n === 0) {
    return {
      highest: 0, lowest: 0, mean: 0, median: 0, mode: [0], range: 0, stdDev: 0,
      passingCount: 0, passingPercentage: 0, failureCount: 0, failurePercentage: 0,
      averagePercentage: 0, studentCount: 0, distribution: {
        'Excellent': 0, 'Good': 0, 'Satisfactory': 0, 'Basic': 0, 'Needs Improvement': 0
      }
    };
  }

  const sorted = [...scores].sort((a, b) => a - b);
  const highest = sorted[n - 1];
  const lowest = sorted[0];
  const sum = scores.reduce((acc, s) => acc + s, 0);
  const mean = parseFloat((sum / n).toFixed(2));
  
  // Median
  const mid = Math.floor(n / 2);
  const median = n % 2 !== 0 ? sorted[mid] : parseFloat(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(1));

  // Mode
  const frequency: Record<number, number> = {};
  let maxFreq = 0;
  scores.forEach(s => {
    frequency[s] = (frequency[s] || 0) + 1;
    if (frequency[s] > maxFreq) maxFreq = frequency[s];
  });
  const mode: number[] = [];
  if (maxFreq > 1) {
    Object.keys(frequency).forEach(k => {
      const val = parseInt(k, 10);
      if (frequency[val] === maxFreq) {
        mode.push(val);
      }
    });
  } else {
    // If all values occur exactly once, no mode or return all? Return first or empty. We will return highest or first.
    mode.push(sorted[n - 1]);
  }

  const range = highest - lowest;

  // Standard Deviation
  const variance = scores.reduce((acc, s) => acc + Math.pow(s - mean, 2), 0) / n;
  const stdDev = parseFloat(Math.sqrt(variance).toFixed(2));

  // Passing: Satisfactory, Good, or Excellent (which corresponds to rawScore >= start of Satisfactory)
  const bands = getPerformanceBands(totalScore, gradeLevelName, subjectName);
  const satBand = bands.find(b => b.name === 'Satisfactory');
  const passingMin = satBand ? satBand.min : Math.floor(totalScore * 0.4); // fallback 40%

  const passingCount = scores.filter(s => s >= passingMin).length;
  const passingPercentage = parseFloat(((passingCount / n) * 100).toFixed(1));
  const failureCount = n - passingCount;
  const failurePercentage = parseFloat(((failureCount / n) * 100).toFixed(1));
  
  const totalPercentageSum = scores.reduce((acc, s) => acc + (totalScore > 0 ? (s / totalScore) * 100 : 0), 0);
  const averagePercentage = parseFloat((totalPercentageSum / n).toFixed(1));

  // Distribution
  const distribution = {
    'Excellent': 0,
    'Good': 0,
    'Satisfactory': 0,
    'Basic': 0,
    'Needs Improvement': 0
  };

  scores.forEach(score => {
    let assigned = false;
    for (const b of bands) {
      if (score >= b.min && score <= b.max) {
        distribution[b.name]++;
        assigned = true;
        break;
      }
    }
    if (!assigned) {
      distribution['Needs Improvement']++;
    }
  });

  return {
    highest,
    lowest,
    mean,
    median,
    mode: mode.sort((a,b) => a-b),
    range,
    stdDev,
    passingCount,
    passingPercentage,
    failureCount,
    failurePercentage,
    averagePercentage,
    studentCount: n,
    distribution
  };
}
