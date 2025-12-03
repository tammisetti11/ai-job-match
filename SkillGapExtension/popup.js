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
    
    // Resume Info Bar
    resumeBar: document.getElementById('resumeBar'),
    activeResumeName: document.getElementById('activeResumeName'),

    // Profile
    profileInput: document.getElementById('profileResumeInput'),
    profileUploadArea: document.getElementById('profileUploadArea'),
    profileUploadText: document.getElementById('profileUploadText'),
    profileLoading: document.getElementById('profileLoading'),
    profileDataDisplay: document.getElementById('profileDataDisplay'),
    profileSkillsTags: document.getElementById('profileSkillsTags'),
    profileError: document.getElementById('profileError'),
    currentResumeNameProfile: document.getElementById('currentResumeNameProfile'),
    
    // Match
    scoreValue: document.getElementById('scoreValue'),
    scoreText: document.getElementById('scoreTextDescription'),
    jobTitle: document.getElementById('jobTitleDisplay'),
    gaugePath: document.getElementById('gaugePath'),
    gaugeSection: document.getElementById('gaugeSection'),
    analysisContent: document.getElementById('analysisContent'),
    loadingAnalysis: document.getElementById('loadingAnalysis'),
    loadingText: document.getElementById('loadingText'),
    keywordsList: document.getElementById('keywordsList'),
    reAnalyzeBtn: document.getElementById('reAnalyzeBtn'),
    copyMissingBtn: document.getElementById('copyMissingBtn')
};

let currentAnalysisData = null; // Store for copy function

// ---------------------------------------------------------
// INITIALIZATION
// ---------------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    initTabs();
    await checkProfileStatus();
});

function initTabs() {
    tabs.match.addEventListener('click', () => switchTab('match'));
    tabs.profile.addEventListener('click', () => switchTab('profile'));
    els.goToProfileBtn.addEventListener('click', () => switchTab('profile'));
    els.reAnalyzeBtn.addEventListener('click', runAnalysis);
    els.copyMissingBtn.addEventListener('click', copyMissingSkills);
    
    // Set initial active state via data attribute
    tabs.match.setAttribute('data-active', 'true');
    tabs.profile.setAttribute('data-active', 'false');
}

function switchTab(tabName) {
    const isMatch = tabName === 'match';
    
    tabs.match.setAttribute('data-active', isMatch);
    tabs.profile.setAttribute('data-active', !isMatch);
    
    if (isMatch) {
        views.match.classList.remove('hidden');
        views.profile.classList.add('hidden');
        if (els.resumeBar) els.resumeBar.classList.remove('hidden'); 
        checkProfileStatus();
    } else {
        views.match.classList.add('hidden');
        views.profile.classList.remove('hidden');
        if (els.resumeBar) els.resumeBar.classList.add('hidden');
    }
}

// ---------------------------------------------------------
// PROFILE MANAGEMENT
// ---------------------------------------------------------
async function checkProfileStatus() {
    const profile = await getStoredProfile();
    
    if (profile) {
        els.noProfileState.classList.add('hidden');
        els.analysisState.classList.remove('hidden');
        if (els.resumeBar) els.resumeBar.classList.remove('hidden');
        
        // Update Active Resume Name
        const resumeName = profile.fileName || "My Resume";
        if (els.activeResumeName) els.activeResumeName.textContent = resumeName;
        if (els.currentResumeNameProfile) els.currentResumeNameProfile.textContent = resumeName;
        
        renderProfileSkills(profile.skills);
        els.profileDataDisplay.classList.remove('hidden');
        els.profileUploadText.textContent = "Replace Current Resume";

        // Auto-run analysis if on Match tab and empty
        if (!views.match.classList.contains('hidden') && els.scoreValue.textContent === '--') {
            runAnalysis();
        }
    } else {
        els.noProfileState.classList.remove('hidden');
        els.analysisState.classList.add('hidden');
        if (els.resumeBar) els.resumeBar.classList.add('hidden');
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
    els.profileUploadText.textContent = "Processing...";
    els.profileError.classList.add('hidden');

    try {
        const base64 = await fileToBase64(file);
        const extraction = await extractResumeData(base64, file.type);
        
        const profileData = {
            fileName: file.name,
            extractedText: extraction.text,
            skills: extraction.skills,
            timestamp: Date.now()
        };
        
        await chrome.storage.local.set({ 'resumeProfile': profileData });
        
        els.profileLoading.classList.add('hidden');
        els.profileUploadText.textContent = "Upload New Resume";
        await checkProfileStatus();
        
        setTimeout(() => switchTab('match'), 500);

    } catch (err) {
        console.error(err);
        els.profileLoading.classList.add('hidden');
        showProfileError("Extraction failed. Try another file.");
        els.profileUploadText.textContent = "Upload New Resume";
    }
});

function renderProfileSkills(skills) {
    els.profileSkillsTags.innerHTML = '';
    skills.slice(0, 30).forEach(skill => {
        const span = document.createElement('span');
        span.className = "tag tag-neutral";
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

    // Reset UI
    els.loadingAnalysis.classList.remove('hidden');
    els.gaugeSection.classList.add('hidden');
    els.analysisContent.classList.add('hidden');
    
    // Update Resume Name in Bar just in case
    if (els.activeResumeName) els.activeResumeName.textContent = profile.fileName || "My Resume";

    // Cycling loading text
    const loadingMessages = ["Scanning page...", "Extracting requirements...", "Comparing with resume...", "Finalizing score..."];
    let msgIdx = 0;
    els.loadingText.textContent = loadingMessages[0];
    const loadInterval = setInterval(() => {
        msgIdx = (msgIdx + 1) % loadingMessages.length;
        els.loadingText.textContent = loadingMessages[msgIdx];
    }, 800);

    try {
        const jdText = await getTabContent();
        
        if (!jdText || jdText.length < 50) {
            throw new Error("No job text found.");
        }

        const analysis = await analyzeMatch(jdText, profile.extractedText);
        
        clearInterval(loadInterval);
        currentAnalysisData = analysis;
        renderAnalysis(analysis);

    } catch (err) {
        clearInterval(loadInterval);
        console.error(err);
        els.loadingAnalysis.classList.add('hidden');
        els.gaugeSection.classList.remove('hidden');
        els.scoreText.textContent = "Error";
        els.jobTitle.textContent = "Could not analyze page.";
        els.reAnalyzeBtn.classList.remove('hidden');
        els.analysisContent.classList.remove('hidden');
        els.keywordsList.innerHTML = '';
    }
}

function renderAnalysis(data) {
    els.loadingAnalysis.classList.add('hidden');
    els.gaugeSection.classList.remove('hidden');
    els.analysisContent.classList.remove('hidden');

    animateValue(els.scoreValue, 0, data.score, 1000);
    els.jobTitle.textContent = data.jobTitle || "Job Position";
    
    let color = "#ef4444"; 
    let text = "Weak Match";
    
    if (data.score >= 80) { 
        color = "#059669"; // Emerald
        text = "Strong Match"; 
    } else if (data.score >= 50) { 
        color = "#f59e0b"; // Amber
        text = "Good Match"; 
    }

    els.scoreText.textContent = text;
    els.scoreText.style.color = color;
    updateGauge(data.score, color);

    // Unified Keywords List Rendering
    els.keywordsList.innerHTML = '';

    // 1. High Impact Skills (Present) - GREEN
    data.highImpactSkills.filter(s => s.isPresent).forEach(item => {
        const span = document.createElement('span');
        span.className = "tag tag-high-impact-present";
        span.innerHTML = `
            <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M5 13l4 4L19 7"/></svg>
            ${item.skill}
        `;
        els.keywordsList.appendChild(span);
    });

    // 2. High Impact Skills (Missing) - RED
    data.highImpactSkills.filter(s => !s.isPresent).forEach(item => {
        const span = document.createElement('span');
        span.className = "tag tag-high-impact-missing";
        span.innerHTML = `
             <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="4" d="M6 18L18 6M6 6l12 12"/></svg>
            ${item.skill}
        `;
        els.keywordsList.appendChild(span);
    });

    // Divider
    if (data.highImpactSkills.length > 0 && data.otherMatchingSkills.length > 0) {
        const divider = document.createElement('div');
        divider.className = "skill-divider";
        els.keywordsList.appendChild(divider);
    }

    // 3. Other Semantic Matches - BLUE/NEUTRAL
    data.otherMatchingSkills.forEach(skill => {
        const span = document.createElement('span');
        span.className = "tag tag-success"; 
        span.innerHTML = `
            <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"/></svg>
            ${skill}
        `;
        els.keywordsList.appendChild(span);
    });
}

function copyMissingSkills() {
    if (!currentAnalysisData) return;
    
    // Collect all missing High Impact skills
    const missingHighImpact = currentAnalysisData.highImpactSkills
        .filter(s => !s.isPresent)
        .map(s => s.skill);
    
    if (missingHighImpact.length === 0) return;
    
    const text = "Missing Critical Skills: " + missingHighImpact.join(", ");
    navigator.clipboard.writeText(text).then(() => {
        const originalText = els.copyMissingBtn.innerHTML;
        els.copyMissingBtn.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg> Copied!
        `;
        els.copyMissingBtn.style.color = "#059669";
        
        setTimeout(() => {
            els.copyMissingBtn.innerHTML = originalText;
            els.copyMissingBtn.style.color = "";
        }, 2000);
    });
}

// ---------------------------------------------------------
// API HELPERS & UTILS
// ---------------------------------------------------------
async function extractResumeData(base64, mimeType) {
    const prompt = `Extract full text and skills from this resume. Output strictly JSON: {text:"...", skills:["..."]}`;
    const result = await callGemini(prompt, [{ inline_data: { mime_type: mimeType, data: base64 } }]);
    return { text: result.text || "", skills: result.skills || [] };
}

async function analyzeMatch(jdText, resumeText) {
    // Optimized prompt for speed and strict JSON
    const prompt = `
        Role: Expert ATS.
        Task: Match Job Description (JD) vs Resume.
        
        1. Find 5-8 HIGH IMPACT hard skills in JD. Check if present in Resume (Semantic Match).
        2. Find other matching skills.
        3. Score (0-100).

        Input JD (Truncated): ${jdText.substring(0, 6000)}
        Input Resume (Truncated): ${resumeText.substring(0, 6000)}

        Output Strict JSON:
        {
            "score": number,
            "jobTitle": "string",
            "highImpactSkills": [ { "skill": "string", "isPresent": boolean } ],
            "otherMatchingSkills": ["string"]
        }
    `;
    return await callGemini(prompt);
}

async function callGemini(promptText, parts = []) {
    if (API_KEY === "YOUR_API_KEY_HERE") throw new Error("API Key Missing");
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent?key=${API_KEY}`;
    
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }, ...parts] }],
            // Optimized config for speed
            generationConfig: { 
                response_mime_type: "application/json",
                temperature: 0.2,
                max_output_tokens: 1000
            }
        })
    });

    const data = await response.json();
    if (!data.candidates || !data.candidates[0].content) throw new Error("API Error");

    let text = data.candidates[0].content.parts[0].text;
    text = text.replace(/```json/g, "").replace(/```/g, "").trim();
    
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1) text = text.substring(firstBrace, lastBrace + 1);
    
    return JSON.parse(text);
}

function getStoredProfile() {
    return new Promise(resolve => chrome.storage.local.get(['resumeProfile'], r => resolve(r.resumeProfile || null)));
}

function getTabContent() {
    return new Promise(resolve => {
        chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
            if (!tabs[0]?.id) return resolve(null);
            chrome.tabs.sendMessage(tabs[0].id, { action: "EXTRACT_TEXT" }, response => resolve(response?.text || null));
        });
    });
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
    });
}

function updateGauge(score, color) {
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
        if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
}