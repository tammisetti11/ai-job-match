// ---------------------------------------------------------
// CONFIGURATION
// ---------------------------------------------------------
const API_KEY = "YOUR_API_KEY_HERE"; 
const MODEL_NAME = "gemini-2.5-flash";

// ---------------------------------------------------------
// DOM ELEMENTS
// ---------------------------------------------------------
const tabs = {
    match: document.getElementById('tabMatch'),
    profile: document.getElementById('tabProfile')
};
const views = {
    match: document.getElementById('viewMatch'),
    profile: document.getElementById('viewProfile')
};
const els = {
    noProfileState: document.getElementById('noProfileState'),
    analysisState: document.getElementById('analysisState'),
    goToProfileBtn: document.getElementById('goToProfileBtn'),
    
    // Profile
    profileInput: document.getElementById('profileResumeInput'),
    profileUploadArea: document.getElementById('profileUploadArea'),
    profileUploadText: document.getElementById('profileUploadText'),
    profileLoading: document.getElementById('profileLoading'),
    profileDataDisplay: document.getElementById('profileDataDisplay'),
    profileSkillsTags: document.getElementById('profileSkillsTags'),
    profileError: document.getElementById('profileError'),
    
    // Match
    currentResumeName: document.getElementById('currentResumeName'),
    scoreValue: document.getElementById('scoreValue'),
    scoreText: document.getElementById('scoreTextDescription'),
    jobTitle: document.getElementById('jobTitleDisplay'),
    gaugePath: document.getElementById('gaugePath'),
    analysisContent: document.getElementById('analysisContent'),
    loadingAnalysis: document.getElementById('loadingAnalysis'),
    missingList: document.getElementById('missingList'),
    matchingList: document.getElementById('matchingList'),
    reAnalyzeBtn: document.getElementById('reAnalyzeBtn')
};

// ---------------------------------------------------------
// INITIALIZATION
// ---------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    await checkProfileStatus();
});

// Auto-refresh when switching tabs or updating page
if (typeof chrome !== 'undefined' && chrome.tabs) {
    chrome.tabs.onActivated.addListener(() => {
        if (tabs.match.getAttribute('data-active') === 'true') {
            runAnalysis();
        }
    });

    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
        if (changeInfo.status === 'complete' && tab.active) {
             if (tabs.match.getAttribute('data-active') === 'true') {
                runAnalysis();
            }
        }
    });
}

function initTabs() {
    tabs.match.addEventListener('click', () => switchTab('match'));
    tabs.profile.addEventListener('click', () => switchTab('profile'));
    els.goToProfileBtn.addEventListener('click', () => switchTab('profile'));
    els.reAnalyzeBtn.addEventListener('click', runAnalysis);
    
    // Set initial active state via data attribute
    tabs.match.setAttribute('data-active', 'true');
    tabs.profile.setAttribute('data-active', 'false');
}

function switchTab(tabName) {
    // UI Toggle
    const isMatch = tabName === 'match';
    
    tabs.match.setAttribute('data-active', isMatch);
    tabs.profile.setAttribute('data-active', !isMatch);
    
    if (isMatch) {
        views.match.classList.remove('hidden');
        views.profile.classList.add('hidden');
        checkProfileStatus();
    } else {
        views.match.classList.add('hidden');
        views.profile.classList.remove('hidden');
    }
}

// ---------------------------------------------------------
// PROFILE MANAGEMENT
// ---------------------------------------------------------
async function checkProfileStatus() {
    const profile = await getStoredProfile();
    
    if (profile) {
        // We have a profile
        els.noProfileState.classList.add('hidden');
        els.analysisState.classList.remove('hidden');
        els.currentResumeName.textContent = profile.fileName || "My Resume";
        
        // Render Profile View Data
        renderProfileSkills(profile.skills);
        els.profileDataDisplay.classList.remove('hidden');
        els.profileUploadText.textContent = `Replace "${profile.fileName}"`;

        // If we are on Match tab, and haven't analyzed yet, run analysis
        if (!views.match.classList.contains('hidden') && els.scoreValue.textContent === '--') {
            runAnalysis();
        }
    } else {
        // No profile
        els.noProfileState.classList.remove('hidden');
        els.analysisState.classList.add('hidden');
        els.profileDataDisplay.classList.add('hidden');
    }
}

els.profileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
        showProfileError("File too large (Max 4MB)");
        return;
    }

    els.profileLoading.classList.remove('hidden');
    els.profileUploadText.textContent = `Processing ${file.name}...`;
    els.profileError.classList.add('hidden');

    try {
        const base64 = await fileToBase64(file);
        
        // 1. Send to Gemini to extract Text & Skills
        const extraction = await extractResumeData(base64, file.type);
        
        // 2. Save to Storage
        const profileData = {
            fileName: file.name,
            extractedText: extraction.text,
            skills: extraction.skills,
            timestamp: Date.now()
        };
        
        await chrome.storage.local.set({ 'resumeProfile': profileData });
        
        // 3. Update UI
        els.profileLoading.classList.add('hidden');
        els.profileUploadText.textContent = `Saved: ${file.name}`;
        await checkProfileStatus();
        
        // Auto-switch to match if successful with a slight delay for visual feedback
        setTimeout(() => switchTab('match'), 800);

    } catch (err) {
        console.error(err);
        els.profileLoading.classList.add('hidden');
        showProfileError("Failed to process. Check API Key.");
        els.profileUploadText.textContent = "Click to upload PDF or Image";
    }
});

function renderProfileSkills(skills) {
    els.profileSkillsTags.innerHTML = '';
    // Limit to 20 for display
    skills.slice(0, 20).forEach(skill => {
        const span = document.createElement('span');
        span.className = "px-2.5 py-1 bg-slate-100 border border-slate-200 rounded-md text-xs font-medium text-slate-600";
        span.textContent = skill;
        els.profileSkillsTags.appendChild(span);
    });
}

function showProfileError(msg) {
    els.profileError.textContent = msg;
    els.profileError.classList.remove('hidden');
}

// ---------------------------------------------------------
// MATCH ANALYSIS LOGIC
// ---------------------------------------------------------
async function runAnalysis() {
    const profile = await getStoredProfile();
    if (!profile) return;

    // UI Reset
    els.loadingAnalysis.classList.remove('hidden');
    els.analysisContent.classList.add('hidden');
    els.reAnalyzeBtn.classList.add('hidden');
    
    // Reset gauge visuals
    els.scoreValue.textContent = '--';
    els.scoreText.textContent = 'Analyzing...';
    els.jobTitle.textContent = 'Extracting job details from page...';
    updateGauge(0, '#e2e8f0');

    try {
        // 1. Get Job Description from Active Tab
        const jdText = await getTabContent();
        
        if (!jdText || jdText.length < 50) {
            throw new Error("No job description found on this page.");
        }

        // 2. Call Gemini to Match
        const analysis = await analyzeMatch(jdText, profile.extractedText);

        // 3. Render Results
        renderAnalysis(analysis);

    } catch (err) {
        console.error(err);
        els.scoreText.textContent = "Analysis Failed";
        els.jobTitle.textContent = err.message || "Could not analyze page.";
        els.reAnalyzeBtn.classList.remove('hidden');
    } finally {
        els.loadingAnalysis.classList.add('hidden');
    }
}

function renderAnalysis(data) {
    els.analysisContent.classList.remove('hidden');
    els.reAnalyzeBtn.classList.remove('hidden');

    // Score
    animateValue(els.scoreValue, 0, data.score, 1000);
    els.jobTitle.textContent = data.jobTitle || "Job Position";
    
    let color = "#ef4444"; // Red
    let text = "Low Match";
    
    if (data.score >= 80) { 
        color = "#10b981"; // Emerald 500
        text = "Excellent Match!"; 
    } else if (data.score >= 50) { 
        color = "#f59e0b"; // Amber 500
        text = "Good Match"; 
    }

    els.scoreText.textContent = text;
    // Add text color class
    els.scoreText.style.color = color;
    
    updateGauge(data.score, color);

    // Missing Skills
    els.missingList.innerHTML = '';
    data.missingSkills.forEach(skill => {
        const div = document.createElement('div');
        div.className = "flex items-start text-xs text-slate-700";
        div.innerHTML = `
            <span class="mr-2 text-red-500 font-bold">•</span>
            <span>${skill}</span>
        `;
        els.missingList.appendChild(div);
    });

    // Matching Skills
    els.matchingList.innerHTML = '';
    data.matchingSkills.forEach(skill => {
        const span = document.createElement('span');
        span.className = "px-2 py-1 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-bold border border-emerald-200";
        span.textContent = skill;
        els.matchingList.appendChild(span);
    });
}

// ---------------------------------------------------------
// API HELPERS
// ---------------------------------------------------------

async function extractResumeData(base64, mimeType) {
    const prompt = `
        Analyze this resume.
        1. Extract the full text content.
        2. Extract a list of all professional skills (hard & soft).
        Return JSON: { text: "...", skills: ["..."] }
    `;
    
    const result = await callGemini(prompt, [{
        inline_data: { mime_type: mimeType, data: base64 }
    }]);

    return {
        text: result.text || "No text extracted",
        skills: result.skills || []
    };
}

async function analyzeMatch(jdText, resumeText) {
    const prompt = `
        You are an ATS. Compare this Job Description with the Candidate's Resume.
        
        Job Description:
        ${jdText.substring(0, 10000)}

        Candidate Resume:
        ${resumeText.substring(0, 10000)}

        Output JSON:
        {
            "score": number (0-100),
            "jobTitle": "Detected Job Title",
            "matchingSkills": ["skill1", "skill2"],
            "missingSkills": ["critical_skill1", "critical_skill2"]
        }
    `;

    return await callGemini(prompt);
}

async function callGemini(promptText, parts = []) {
    if (API_KEY === "YOUR_API_KEY_HERE") throw new Error("API Key Missing");
    
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;
    
    const allParts = [{ text: promptText }, ...parts];

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: allParts }],
            generationConfig: { response_mime_type: "application/json" }
        })
    });

    if (!response.ok) throw new Error("AI API Failed");
    
    const data = await response.json();
    let text = data.candidates[0].content.parts[0].text;
    
    // Robust Cleaning & Extraction
    // Remove Markdown
    text = text.replace(/```json/g, "").replace(/```/g, "").trim();

    // Extract JSON object if wrapped in other text
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) {
        text = text.substring(firstBrace, lastBrace + 1);
    }
    
    return JSON.parse(text);
}

// ---------------------------------------------------------
// UTILS
// ---------------------------------------------------------
function getStoredProfile() {
    return new Promise(resolve => {
        chrome.storage.local.get(['resumeProfile'], (result) => {
            resolve(result.resumeProfile || null);
        });
    });
}

function getTabContent() {
    return new Promise((resolve) => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (!tabs[0]?.id) return resolve(null);
            
            chrome.tabs.sendMessage(tabs[0].id, { action: "EXTRACT_TEXT" }, (response) => {
                resolve(response && response.text ? response.text : null);
            });
        });
    });
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = error => reject(error);
    });
}

function updateGauge(score, color) {
    // 100 dash array. Score 80 means 80 dash, 20 gap.
    // However, dasharray="score, 100" works perfectly for a 0-100 range if the path length is normalized to 100.
    const dashArray = `${score}, 100`;
    els.gaugePath.style.strokeDasharray = dashArray;
    els.gaugePath.style.stroke = color;
}

function animateValue(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}