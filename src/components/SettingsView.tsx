/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Settings, Save, Sparkles, RefreshCw, AlertCircle, Palette, FileSpreadsheet } from 'lucide-react';
import { SchoolSettings, AcademicYear } from '../types';

interface SettingsViewProps {
  settings: SchoolSettings;
  years: AcademicYear[];
  onUpdateSettings: (newSettings: SchoolSettings) => void;
}

export default function SettingsView({
  settings,
  years,
  onUpdateSettings
}: SettingsViewProps) {
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [schoolLogo, setSchoolLogo] = useState(settings.schoolLogo);
  const [schoolAddress, setSchoolAddress] = useState(settings.schoolAddress);
  const [teacherName, setTeacherName] = useState(settings.teacherName);

  // Performance colors local states
  const [excellentColor, setExcellentColor] = useState(settings.colors.excellent);
  const [goodColor, setGoodColor] = useState(settings.colors.good);
  const [satisfactoryColor, setSatisfactoryColor] = useState(settings.colors.satisfactory);
  const [basicColor, setBasicColor] = useState(settings.colors.basic);
  const [needsImpColor, setNeedsImpColor] = useState(settings.colors.needsImprovement);

  const [saveIndicator, setSaveIndicator] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      schoolName: schoolName.trim(),
      schoolLogo: schoolLogo.trim(),
      schoolAddress: schoolAddress.trim(),
      teacherName: teacherName.trim(),
      colors: {
        excellent: excellentColor,
        good: goodColor,
        satisfactory: satisfactoryColor,
        basic: basicColor,
        needsImprovement: needsImpColor
      }
    });

    setSaveIndicator(true);
    setTimeout(() => setSaveIndicator(false), 2000);
  };

  const handleResetColors = () => {
    setExcellentColor('#22c55e');
    setGoodColor('#3b82f6');
    setSatisfactoryColor('#eab308');
    setBasicColor('#6b7280');
    setNeedsImpColor('#ef4444');
  };

  return (
    <div id="settings_view" className="space-y-6 font-sans">
      
      {/* Title Header */}
      <div className="border-b border-slate-100 pb-4">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-5.5 h-5.5 text-blue-700" /> Platform &amp; Institutional Settings
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Customize reporting headers, school logos, default teacher names, and grading color scales.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Institutional Branding Settings */}
        <div className="lg:col-span-2 bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 border-b border-slate-50 pb-2">
            <Sparkles className="w-4 h-4 text-blue-600" /> Institutional Profile Setup
          </h3>

          <form onSubmit={handleSave} className="space-y-4 text-xs">
            {saveIndicator && (
              <div className="p-3 bg-green-50 border border-green-100 text-green-700 rounded-lg font-bold flex items-center gap-2">
                <span>✓ Settings saved successfully and propagated across dashboards!</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">School Name Header</label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg py-2 px-3 focus:ring-1 focus:ring-blue-500 text-slate-800 font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-500 mb-1">School Logo Emblem (Emoji or Text)</label>
                <input
                  type="text"
                  value={schoolLogo}
                  onChange={(e) => setSchoolLogo(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg py-2 px-3 focus:ring-1 focus:ring-blue-500 text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-500 mb-1">School Institutional Address</label>
              <input
                type="text"
                value={schoolAddress}
                onChange={(e) => setSchoolAddress(e.target.value)}
                className="w-full border border-slate-200 rounded-lg py-2 px-3 focus:ring-1 focus:ring-blue-500 text-slate-800"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Academics Instructor Name</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg py-2 px-3 focus:ring-1 focus:ring-blue-500 text-slate-800"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-500 mb-1">Active Scholastic Term</label>
                <input
                  type="text"
                  value={years.find(y => y.isActive)?.name || 'None Set'}
                  className="w-full border border-slate-200 rounded-lg py-2 px-3 bg-slate-50 text-slate-400 font-mono"
                  disabled
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Modify the active scholastic term in the "Academic Year" navigation panel.
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-50 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-md shadow-blue-700/10"
              >
                <Save className="w-4 h-4" /> Save System Settings
              </button>
            </div>
          </form>
        </div>

        {/* Custom Visual Palette (satisfies "Default Performance Colors") */}
        <div className="bg-white border border-slate-200/60 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b border-slate-50 pb-2">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-indigo-600" /> Band Color Presets
            </h3>
            <button
              onClick={handleResetColors}
              className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5 font-bold cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Reset Defaults
            </button>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Customize visual color thresholds used to mark band badges across student cards and scorecard spreadsheets.
          </p>

          <div className="space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-green-700 font-sans">Excellent Band</span>
              <input
                type="color"
                value={excellentColor}
                onChange={(e) => setExcellentColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border border-slate-200"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-blue-700 font-sans">Good Band</span>
              <input
                type="color"
                value={goodColor}
                onChange={(e) => setGoodColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border border-slate-200"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-yellow-700 font-sans">Satisfactory Band</span>
              <input
                type="color"
                value={satisfactoryColor}
                onChange={(e) => setSatisfactoryColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border border-slate-200"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-600 font-sans">Basic Band</span>
              <input
                type="color"
                value={basicColor}
                onChange={(e) => setBasicColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border border-slate-200"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-red-700 font-sans">Needs Improvement Band</span>
              <input
                type="color"
                value={needsImpColor}
                onChange={(e) => setNeedsImpColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border border-slate-200"
              />
            </div>
          </div>

          {/* Export Settings description */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-1.5 text-[11px]">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <FileSpreadsheet className="w-4 h-4 text-slate-500" /> Export Configuration
            </span>
            <p className="text-slate-400 leading-normal">
              Excel files are bundled with high-contrast styles, locked column headers, automatic column widths, and landscape orientation.
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
