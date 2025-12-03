export interface AnalysisResult {
  score: number;
  matchingSkills: string[];
  missingSkills: string[];
  analysis: string;
  jobTitle: string;
}

export interface FileData {
  base64: string;
  mimeType: string;
  name: string;
}

export interface SavedResume {
  id: string;
  name: string;
  fileData: FileData;
  timestamp: number;
}

export enum AppState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR'
}

// Add global declarations for Chrome Extension APIs
declare global {
  const chrome: any;
}