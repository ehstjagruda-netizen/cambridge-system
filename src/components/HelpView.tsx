/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HelpCircle, CheckCircle, GraduationCap, FileSpreadsheet, Percent, ShieldCheck } from 'lucide-react';

export default function HelpView() {
  const steps = [
    {
      title: "Step 1: Term baseline Setup",
      desc: "Go to Academic Year and add the active scholastic year (e.g. 2025-2026). Ensure exactly one year is marked active to scope all downstream calculations."
    },
    {
      title: "Step 2: Add Grade Levels & Sections",
      desc: "Click on 'Grade Levels' to register your classes (e.g., Grade 7, Grade 8) and generate class sections. You can generate them sequentially or enter custom list mappings like (A, C, D, F) in case you skip sections."
    },
    {
      title: "Step 3: Student Directories Setup",
      desc: "Click on 'Students' to populate directories. You can quickly add students one-by-one manually or download the pre-formatted Excel CSV template, fill in your pupil details, and drop it back to mass-import. The system verifies duplicate IDs automatically."
    },
    {
      title: "Step 4: Register Curriculum Subjects",
      desc: "Under 'Subjects', define standard paper constraints by setting curriculum names and default question items lengths (e.g. 50 items for Mathematics, 42 items for English, 40 items for Science)."
    },
    {
      title: "Step 5: Assessment Setup",
      desc: "Select Academic Year, Grade, Section, Subject, and register the assessment name (e.g. Midterm Examination). The total score is loaded automatically from the subject preset but can be customized."
    },
    {
      title: "Step 6: Spreadsheet Raw Scores Entry",
      desc: "Click 'Enter Scores' to load the Microsoft Excel style spreadsheet. Simply type raw scores for each student. Press Enter to leap directly to the next row! Calculations of Percentages, Threshold Band ratings, and feed comments occur 100% on-the-fly and save instantly."
    }
  ];

  return (
    <div id="help_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="border-b border-slate-100 pb-4">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <HelpCircle className="w-5.5 h-5.5 text-blue-700" /> Platform Onboarding &amp; Documentation
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Review standard workflows, mathematical split guidelines, and operational procedures for Cambridge Checkpoint teachers.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Step-by-step checklist card */}
        <div className="lg:col-span-2 bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 border-b border-slate-50 pb-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" /> Cambridge Onboarding Tutorial Checklist
          </h3>

          <div className="relative border-l-2 border-slate-100 pl-4 ml-2 space-y-6 text-xs">
            {steps.map((s, idx) => (
              <div key={idx} className="relative space-y-1">
                {/* Number dot */}
                <span className="absolute left-[-23px] top-0 w-4 h-4 bg-blue-700 text-white rounded-full flex items-center justify-center font-bold text-[9px]">
                  {idx + 1}
                </span>
                <h4 className="font-bold text-slate-800 text-sm">{s.title}</h4>
                <p className="text-slate-500 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Mathematics rules */}
        <div className="space-y-6">
          
          <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-3.5">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 border-b border-slate-50 pb-2">
              <Percent className="w-4 h-4 text-indigo-600" /> Threshold Band Algorithm
            </h3>
            
            <p className="text-xs text-slate-400 leading-relaxed">
              Grade boundaries are derived dynamically from the total available paper score:
            </p>

            <div className="bg-slate-50 rounded-lg p-3 border border-slate-100 text-[11px] font-mono space-y-1.5">
              <p><strong>1. Band Width B:</strong> floor(Total Score &divide; 5)</p>
              <p><strong>2. Remainder R:</strong> Total Score % 5</p>
              <p><strong>3. Distribution:</strong> Remainder is allocated to highest bands starting from top-down.</p>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              For example, on a 42-point English Checkpoint simulation, widths are 8, 8, 8, 9, 9. Ranges are calculated precisely as:
            </p>

            <div className="space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between font-mono bg-red-50 border border-red-100/50 p-1 rounded">
                <span>Needs Improvement:</span> <span>0 – 8 marks</span>
              </div>
              <div className="flex justify-between font-mono bg-gray-50 border border-gray-100 p-1 rounded">
                <span>Basic Achievement:</span> <span>9 – 16 marks</span>
              </div>
              <div className="flex justify-between font-mono bg-yellow-50 border border-yellow-100 p-1 rounded">
                <span>Satisfactory:</span> <span>17 – 24 marks</span>
              </div>
              <div className="flex justify-between font-mono bg-blue-50 border border-blue-100 p-1 rounded">
                <span>Good Master:</span> <span>25 – 33 marks</span>
              </div>
              <div className="flex justify-between font-mono bg-green-50 border border-green-100 p-1 rounded">
                <span>Excellent Master:</span> <span>34 – 42 marks</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-2">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5 border-b border-slate-50 pb-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Secure Local Sandbox
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              All student registries, assessments, and score tables are persisted locally in your browser storage cache. Data survives frame refreshes and page reloads seamlessly!
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
