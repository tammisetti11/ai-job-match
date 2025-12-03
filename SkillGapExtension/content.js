// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "EXTRACT_TEXT") {
        const text = extractJobDescription();
        sendResponse({ text: text });
    }
    return true;
});

function extractJobDescription() {
    // Priority selectors for common job sites
    const selectors = [
        '.jobs-description__content',           // LinkedIn
        '#jobDescriptionText',                  // Indeed
        '[class*="JobDetails_jobDescription"]', // Glassdoor
        '.job-description',                     // Generic
        '[data-testid="job-description"]'       // Common Test ID
    ];

    for (const selector of selectors) {
        const el = document.querySelector(selector);
        if (el && el.innerText.length > 100) {
            // Found a specific container, return immediately
            // Truncate to 10k chars to prevent massive payloads slowing down message passing
            return el.innerText.substring(0, 10000).trim();
        }
    }

    // Fallback: Smart Body Extraction
    // Clone body to avoid modifying page
    const bodyClone = document.body.cloneNode(true);
    
    // Remove nav, footer, scripts, styles to reduce noise
    const noiseSelectors = ['nav', 'footer', 'header', 'script', 'style', 'noscript', 'iframe', '.nav', '.menu'];
    noiseSelectors.forEach(s => {
        const elements = bodyClone.querySelectorAll(s);
        elements.forEach(e => e.remove());
    });

    return bodyClone.innerText.substring(0, 10000).trim();
}