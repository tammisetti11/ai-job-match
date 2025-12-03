import React, { useRef, useState, useEffect } from 'react';
import { FileData, SavedResume } from '../types';

interface InputSectionProps {
  onAnalyze: (jd: string, file: FileData, jobLink?: string) => void;
  isLoading: boolean;
}

const InputSection: React.FC<InputSectionProps> = ({ onAnalyze, isLoading }) => {
  // Job Data State
  const [jobDescription, setJobDescription] = useState('');
  const [jobLink, setJobLink] = useState('');
  
  // Resume State
  const [fileData, setFileData] = useState<FileData | null>(null);
  const [savedResumes, setSavedResumes] = useState<SavedResume[]>([]);
  const [resumeMode, setResumeMode] = useState<'saved' | 'upload'>('upload');
  
  // UI State
  const [error, setError] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load saved resumes on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('skillGap_resumes');
      if (stored) {
        const parsed: SavedResume[] = JSON.parse(stored);
        setSavedResumes(parsed);
        // Default to showing saved list if exists
        if (parsed.length > 0) {
          setResumeMode('saved');
          // Auto-select the most recent
          setFileData(parsed[0].fileData);
        }
      }
    } catch (e) {
      console.error("Failed to load resumes", e);
    }
  }, []);

  const saveResumeToHistory = (newFile: FileData) => {
    const newResume: SavedResume = {
      id: Date.now().toString(),
      name: newFile.name,
      fileData: newFile,
      timestamp: Date.now()
    };

    const updatedList = [newResume, ...savedResumes].slice(0, 5); // Keep max 5
    setSavedResumes(updatedList);
    
    try {
      localStorage.setItem('skillGap_resumes', JSON.stringify(updatedList));
      setResumeMode('saved');
    } catch (e) {
      setError("Resume is too large to save to history, but ready for this analysis.");
      // Even if storage fails, we allow analysis
    }
  };

  const deleteResume = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = savedResumes.filter(r => r.id !== id);
    setSavedResumes(updated);
    localStorage.setItem('skillGap_resumes', JSON.stringify(updated));
    
    if (updated.length === 0) {
      setResumeMode('upload');
      setFileData(null);
    } else if (fileData && savedResumes.find(r => r.id === id)?.fileData.name === fileData.name) {
       // If we deleted the active one, switch to the first available
       setFileData(updated[0].fileData);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.type.startsWith('image/')) {
      setError('Please upload a PDF or Image file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) { // 5MB limit
      setError('File size too large. Max 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Content = base64String.split(',')[1];
      
      const newFileData = {
        base64: base64Content,
        mimeType: file.type,
        name: file.name
      };
      
      setFileData(newFileData);
      saveResumeToHistory(newFileData);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAutoExtract = async () => {
    setIsExtracting(true);
    setError(null);

    try {
      if (typeof chrome !== 'undefined' && chrome.tabs && chrome.scripting) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (tab?.url) setJobLink(tab.url);

        if (!tab?.id) throw new Error("Could not access current tab.");

        const result = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            const selectors = [
              '.jobs-description__content', // LinkedIn
              '#jobDescriptionText',        // Indeed
              '[class*="JobDetails_jobDescription"]', // Glassdoor
              'main',
              'article',
              'body'
            ];

            for (const selector of selectors) {
              const el = document.querySelector(selector);
              if (el && (el as HTMLElement).innerText.length > 200) {
                return (el as HTMLElement).innerText;
              }
            }
            return document.body.innerText;
          }
        });

        if (result && result[0] && result[0].result) {
          setJobDescription(result[0].result);
        } else {
          throw new Error("Could not extract text.");
        }
      } else {
        // Web Demo Fallback
        await new Promise(resolve => setTimeout(resolve, 600));
        setJobDescription(`Senior Frontend Engineer (React)\n\nWe need a React expert with TypeScript and Tailwind experience.`);
        setJobLink("https://linkedin.com/jobs/example");
      }
    } catch (err) {
      console.error(err);
      setError("Failed to extract. Please copy/paste manually.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSubmit = () => {
    // Validate: Needs either Description OR Link
    if (!jobDescription.trim() && !jobLink.trim()) {
      setError('Please provide a Job Description text OR a Job Link.');
      return;
    }
    if (!fileData) {
      setError('Please select or upload a Resume.');
      return;
    }
    setError(null);
    onAnalyze(jobDescription, fileData, jobLink);
  };

  return (
    <div className="grid grid-cols-1 gap-6 w-full animate-fade-in">
      
      {/* 1. Job Details Section */}
      <div className="bg-white p-5 rounded-xl shadow-md border border-gray-100 flex flex-col transition-all hover:shadow-lg">
        <div className="flex justify-between items-center mb-4">
          <label className="text-sm font-bold text-gray-800 flex items-center">
              <span className="bg-blue-600 text-white w-5 h-5 flex items-center justify-center rounded-full text-[10px] mr-2">1</span>
              Job Details
          </label>
          <button 
            onClick={handleAutoExtract}
            disabled={isExtracting}
            className="text-xs flex items-center bg-blue-50 hover:bg-blue-100 text-blue-700 px-3 py-1.5 rounded-full transition-colors font-medium border border-blue-200"
          >
            {isExtracting ? 'Extracting...' : 'Auto-Fill from Tab'}
          </button>
        </div>

        <div className="space-y-3">
          <input
            type="url"
            placeholder="Paste Job Link (Optional if text is provided)..."
            value={jobLink}
            onChange={(e) => setJobLink(e.target.value)}
            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <div className="relative">
             <textarea
                className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none text-xs leading-relaxed bg-gray-50 focus:bg-white transition-colors h-32"
                placeholder="Paste Job Description text here (Optional if link is provided)..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
            />
            {!jobDescription && jobLink && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-white/50">
                    <span className="text-xs text-green-600 font-medium bg-green-50 px-2 py-1 rounded border border-green-100">
                        Link provided. Text is optional.
                    </span>
                </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Resume Section */}
      <div className="bg-white p-5 rounded-xl shadow-md border border-gray-100 flex flex-col transition-all hover:shadow-lg">
        <div className="flex justify-between items-center mb-4">
            <label className="text-sm font-bold text-gray-800 flex items-center">
                <span className="bg-blue-600 text-white w-5 h-5 flex items-center justify-center rounded-full text-[10px] mr-2">2</span>
                Resume Selection
            </label>
            {savedResumes.length > 0 && (
                <div className="flex bg-gray-100 p-0.5 rounded-lg">
                    <button 
                        onClick={() => setResumeMode('saved')}
                        className={`px-3 py-1 text-[10px] font-medium rounded-md transition-all ${resumeMode === 'saved' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        History
                    </button>
                    <button 
                        onClick={() => setResumeMode('upload')}
                        className={`px-3 py-1 text-[10px] font-medium rounded-md transition-all ${resumeMode === 'upload' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        Upload
                    </button>
                </div>
            )}
        </div>
        
        {resumeMode === 'saved' && savedResumes.length > 0 ? (
            <div className="space-y-2">
                {savedResumes.map((resume) => (
                    <div 
                        key={resume.id}
                        onClick={() => setFileData(resume.fileData)}
                        className={`
                            relative flex items-center p-3 rounded-lg border cursor-pointer transition-all
                            ${fileData?.name === resume.name 
                                ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500' 
                                : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                            }
                        `}
                    >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 ${fileData?.name === resume.name ? 'bg-blue-200 text-blue-700' : 'bg-gray-200 text-gray-500'}`}>
                             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-800 truncate">{resume.name}</p>
                            <p className="text-[10px] text-gray-500">
                                {new Date(resume.timestamp).toLocaleDateString()} • {resume.fileData.mimeType.split('/')[1].toUpperCase()}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                             {fileData?.name === resume.name && (
                                <span className="text-xs font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">Active</span>
                             )}
                             <button 
                                onClick={(e) => deleteResume(resume.id, e)}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                                title="Delete resume"
                             >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                             </button>
                        </div>
                    </div>
                ))}
                <div className="text-center mt-2">
                    <button 
                        onClick={() => setResumeMode('upload')}
                        className="text-xs text-blue-600 hover:text-blue-800 underline font-medium"
                    >
                        + Upload a different resume
                    </button>
                </div>
            </div>
        ) : (
            <div 
                className="relative overflow-hidden group border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50 cursor-pointer rounded-lg p-8 transition-all duration-200"
                onClick={() => fileInputRef.current?.click()}
            >
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    className="hidden" 
                    accept="application/pdf,image/*"
                />
                <div className="text-center">
                    <div className="mx-auto h-12 w-12 text-gray-400 mb-2 group-hover:text-blue-500 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                        </svg>
                    </div>
                    <p className="text-sm font-bold text-gray-700 group-hover:text-blue-700">Click to Upload Resume</p>
                    <p className="text-xs text-gray-500 mt-1">PDF or Image (Max 5MB)</p>
                    {savedResumes.length > 0 && (
                        <p className="mt-4 text-xs text-gray-400 border-t pt-2 w-3/4 mx-auto">
                            Or go back to <span onClick={(e) => {e.stopPropagation(); setResumeMode('saved');}} className="text-blue-600 underline hover:text-blue-800">Saved Resumes</span>
                        </p>
                    )}
                </div>
            </div>
        )}
      </div>

      {/* Action Area */}
      <div className="flex flex-col items-center gap-3">
         {error && (
            <div className="w-full bg-red-50 border border-red-100 text-red-600 text-xs py-2 px-3 rounded-lg flex items-center animate-fade-in">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-2 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                {error}
            </div>
         )}
         
         <button
            onClick={handleSubmit}
            disabled={isLoading}
            className={`
                w-full py-3.5 rounded-xl font-bold text-white shadow-lg transform transition-all flex justify-center items-center text-sm tracking-wide
                ${isLoading 
                    ? 'bg-gray-800 cursor-not-allowed opacity-80' 
                    : 'bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 hover:shadow-blue-500/25 active:scale-[0.98]'
                }
            `}
         >
            {isLoading ? (
                <>
                    <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Analyzing Match...
                </>
            ) : 'Analyze Resume Match'}
         </button>
      </div>
    </div>
  );
};

export default InputSection;