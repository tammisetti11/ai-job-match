import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeResume = async (
  jobDescription: string,
  resumeBase64: string,
  resumeMimeType: string,
  jobLink?: string
): Promise<AnalysisResult> => {
  const model = "gemini-2.5-flash";

  const prompt = `
    You are an expert ATS (Applicant Tracking System) and HR Recruiter.
    
    Task:
    1. Analyze the provided Job Description text.
    2. If a Job Link is provided, use the search tool to understand the job requirements from that URL if the text description is missing or incomplete.
    3. Analyze the provided Resume (PDF/Image).
    4. Extract the Job Title from the description.
    5. Extract key hard and soft skills from the Job Description.
    6. Check if these skills are present in the Resume (Semantic matching, e.g., "React.js" matches "React").
    7. Calculate a match percentage score (0-100) based on skills, experience, and relevance.
    8. List matching skills.
    9. List critical missing skills from the resume that are required in the JD.
    10. Provide a short, constructive analysis paragraph (max 3 sentences) on how to improve the resume for this specific role.

    CRITICAL INSTRUCTION: 
    Output ONLY a valid JSON object. 
    Do not add any Markdown formatting (no \`\`\`json blocks). 
    Do not add any conversational text before or after the JSON.
    
    Expected JSON Structure:
    {
      "score": number,
      "jobTitle": "string",
      "matchingSkills": ["string"],
      "missingSkills": ["string"],
      "analysis": "string"
    }
  `;

  // Enable Search Grounding if a link is provided to help the model fetch context
  const tools = jobLink ? [{ googleSearch: {} }] : undefined;

  // Define schema for Strict JSON mode (only used when tools are disabled)
  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      score: { type: Type.NUMBER, description: "Match score from 0 to 100" },
      jobTitle: { type: Type.STRING, description: "The detected job title" },
      matchingSkills: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "List of skills found in both JD and Resume",
      },
      missingSkills: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "List of important skills found in JD but missing in Resume",
      },
      analysis: { type: Type.STRING, description: "Brief feedback summary" },
    },
    required: ["score", "matchingSkills", "missingSkills", "analysis", "jobTitle"],
  };

  const config: any = {
    tools: tools,
  };

  // The API throws an error if we use responseMimeType: 'application/json' WITH tools.
  // So we only enable strict JSON mode if NO tools are being used.
  if (!jobLink) {
    config.responseMimeType = "application/json";
    config.responseSchema = responseSchema;
  }

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { text: prompt },
          { text: `JOB LINK: ${jobLink || 'Not Provided'}` },
          { text: `JOB DESCRIPTION:\n${jobDescription || 'Refer to the Job Link provided.'}` },
          {
            inlineData: {
              data: resumeBase64,
              mimeType: resumeMimeType,
            },
          },
        ],
      },
      config: config,
    });

    let text = response.text;
    if (!text) throw new Error("No response from AI");

    // Robust JSON Extraction
    // 1. Remove Markdown code blocks
    text = text.replace(/```json/g, "").replace(/```/g, "").trim();

    // 2. Find the JSON object bounds (in case model adds preamble text)
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace !== -1) {
      text = text.substring(firstBrace, lastBrace + 1);
    }

    return JSON.parse(text) as AnalysisResult;
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};
