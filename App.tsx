import React, { useState } from 'react';
import { AnalysisResult, AppState, FileData } from './types';
import { analyzeResume } from './services/geminiService';
import InputSection from './components/InputSection';
import AnalysisDashboard from './components/AnalysisDashboard';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const handleAnalyze = async (jobDescription: string, fileData: FileData, jobLink?: string) => {
    setAppState(AppState.ANALYZING);
    try {
      // Pass jobLink as a separate argument to enable Tool usage in the service
      const result = await analyzeResume(jobDescription, fileData.base64, fileData.mimeType, jobLink);
      setAnalysisResult(result);
      setAppState(AppState.SUCCESS);
    } catch (error) {
      console.error(error);
      setAppState(AppState.ERROR);
      // In a real app, we'd pass the error message to display
      alert("Failed to analyze resume. Please check your API Key and try again.");
      setAppState(AppState.IDLE);
    }
  };

  const handleReset = () => {
    setAnalysisResult(null);
    setAppState(AppState.IDLE);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900 font-sans w-full">
      {/* Extension Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-1.5 rounded-lg shadow-sm">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-lg font-bold text-gray-800 tracking-tight">
              SkillGap<span className="text-blue-600">AI</span>
            </h1>
          </div>
        </div>
      </header>

      {/* Main Content Area - constrained width for extension feel */}
      <main className="max-w-xl mx-auto px-4 py-4">

        {appState === AppState.IDLE && (
          <div className="text-center mb-6">
            <h2 className="text-lg font-bold text-gray-900">
              Resume Matcher
            </h2>
            <p className="text-xs text-gray-500 mt-1 px-4 leading-relaxed">
              Open a job post on LinkedIn or Indeed, then click Auto-Fill to extract requirements and compare your resume.
            </p>
          </div>
        )}

        <div className="transition-all duration-300 ease-in-out">
          {appState === AppState.SUCCESS && analysisResult ? (
            <AnalysisDashboard result={analysisResult} onReset={handleReset} />
          ) : (
            <InputSection
              onAnalyze={handleAnalyze}
              isLoading={appState === AppState.ANALYZING}
            />
          )}
        </div>

      </main>
    </div>
  );
};

export default App;