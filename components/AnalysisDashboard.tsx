import React from 'react';
import { AnalysisResult } from '../types';

interface AnalysisDashboardProps {
  result: AnalysisResult;
  onReset: () => void;
}

const AnalysisDashboard: React.FC<AnalysisDashboardProps> = ({ result, onReset }) => {
  const totalKeywords = result.matchingSkills.length + result.missingSkills.length;
  const matchCount = result.matchingSkills.length;
  const percentage = result.score;

  // Determine styling based on score
  let statusText = "Low";
  let statusColor = "text-red-600";
  let barColor = "#EF4444"; // Red-500
  let iconBg = "bg-red-500";

  if (percentage >= 80) {
    statusText = "Strong";
    statusColor = "text-blue-600";
    barColor = "#2563EB"; // Blue-600
    iconBg = "bg-blue-600";
  } else if (percentage >= 50) {
    statusText = "Good";
    statusColor = "text-amber-500";
    barColor = "#F59E0B"; // Amber-500
    iconBg = "bg-amber-500";
  }

  // SVG Gauge Calculations
  // Arc Length for semi-circle (r=40) is ~126
  const arcLength = 126;
  const dashOffset = arcLength - (arcLength * percentage) / 100;

  return (
    <div className="w-full max-w-lg mx-auto space-y-4 animate-fade-in">
        
        {/* Main Score Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            
            {/* Header Status */}
            <div className="flex items-center gap-2 mb-4">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white ${iconBg}`}>
                   {percentage >= 50 ? (
                       <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path d="M5 13l4 4L19 7"/></svg>
                   ) : (
                       <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
                   )}
                </div>
                <h2 className="font-bold text-gray-900 text-lg">
                    Keyword Match - <span className={statusColor}>{statusText}</span>
                </h2>
            </div>

            <div className="flex justify-between items-center mb-6">
                <div className="max-w-[60%]">
                    <p className="text-gray-600 font-medium text-base leading-snug">
                        Your resume has <span className="text-gray-900 font-bold">{matchCount} out of {totalKeywords}</span> ({percentage}%) keywords that appear in the job description.
                    </p>
                </div>
                
                {/* Semi Circle Gauge */}
                <div className="relative w-28 h-14 flex items-end justify-center overflow-hidden">
                     <svg className="w-full h-full" viewBox="0 0 100 55" preserveAspectRatio="none">
                        {/* Background Track */}
                        <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#F3F4F6" strokeWidth="10" strokeLinecap="round" />
                        {/* Progress Track */}
                        <path 
                            d="M 10 50 A 40 40 0 0 1 90 50" 
                            fill="none" 
                            stroke={barColor} 
                            strokeWidth="10" 
                            strokeLinecap="round"
                            strokeDasharray="126" 
                            strokeDashoffset={dashOffset}
                            className="transition-all duration-1000 ease-out"
                        />
                     </svg>
                     <div className="absolute bottom-0 mb-1">
                        <span className="text-2xl font-bold text-gray-900">{percentage}%</span>
                     </div>
                </div>
            </div>

            {/* Tip / Feedback Box */}
            <div className="bg-amber-50 border border-amber-100 rounded-lg p-3 flex items-start gap-3">
                <div className="text-amber-500 mt-0.5 flex-shrink-0">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM15.657 5.757a1 1 0 00-1.414-1.414l-.707.707a1 1 0 001.414 1.414l.707-.707zM18 10a1 1 0 01-1 1h-1a1 1 0 110-2h1a1 1 0 011 1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zM5 10a1 1 0 01-1 1H3a1 1 0 110-2h1a1 1 0 011 1zM8 16v-1h4v1a2 2 0 11-4 0zM12 14c.015-.34.208-.646.477-.859a4 4 0 10-4.954 0c.27.213.462.519.476.859h4.002z"/></svg>
                </div>
                <p className="text-xs text-amber-800 font-medium leading-relaxed">
                    {result.analysis}
                </p>
            </div>
        </div>

        {/* Unified Keywords List */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
             <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Keywords Detected</h3>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-6">
                
                {/* Matched Skills */}
                {result.matchingSkills.map((skill, i) => (
                    <div key={`match-${i}`} className="flex items-center gap-2.5">
                        <div className="w-5 h-5 rounded bg-blue-500 flex items-center justify-center flex-shrink-0 transition-all hover:scale-110">
                            <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path d="M5 13l4 4L19 7"/></svg>
                        </div>
                        <span className="text-sm font-semibold text-gray-800">{skill}</span>
                    </div>
                ))}
                
                {/* Missing Skills */}
                 {result.missingSkills.map((skill, i) => (
                    <div key={`miss-${i}`} className="flex items-center gap-2.5 opacity-80">
                         <div className="w-5 h-5 rounded border-2 border-gray-300 flex items-center justify-center flex-shrink-0">
                            {/* Unchecked state */}
                        </div>
                        <span className="text-sm font-medium text-gray-500">{skill}</span>
                    </div>
                ))}

             </div>
        </div>

        <button 
            onClick={onReset}
            className="w-full py-3 bg-white border border-gray-300 rounded-lg text-gray-600 font-semibold hover:bg-gray-50 hover:text-gray-900 transition-colors text-sm"
        >
            Update Job Description
        </button>
    </div>
  );
};

export default AnalysisDashboard;