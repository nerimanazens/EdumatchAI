// script.js
// ===================================
// EduMatch AI – Frontend Logic
// Works with your existing index.html
// ===================================

const API_URL = 'http://localhost:8000';

// current language (default to English on initial load)
let currentLang = 'en';

// translations
const translations = {
    az: {
        backLink: '← Ana Səhifəyə Qayıt',
        planFree: 'Pulsuz',
        planPremium: 'Premium 🔒',
        heroBadge: '✨ AI ilə Gücləndirilmiş',
        premiumNotice: 'Premium versiya tezliklə aktivləşəcək. Gözləmədə qalın!',

        mainTitle: 'EduMatch AI ilə Təqaüd Tap',
        mainSubtitle: 'AI ilə sizə ən uyğun təqaüdləri kəşf edin',

        gpaLabel: 'GPA (4.0 üzərindən)',
        ieltsLabel: 'IELTS Balı',
        degreeLabel: 'Təhsil Səviyyəsi',
        subjectLabel: 'İxtisas',
        countryLabel: 'Ölkə',
        fundingLabel: 'Maliyyələşmə',

        countryAll: 'Bütün Ölkələr',
        fundingAll: 'Hamısı',
        fullyFunded: 'Tam Maliyyələşdirilir',
        partialFunding: 'Qismən maliyyələşdirilir',

        degreeBachelor: 'Bakalavr',
        degreeMaster: 'Magistr',
        degreePhd: 'Doktorantura (PhD)',

        searchBtn: 'Təqaüdləri Tap',
        searchBtnLoading: 'Axtarılır...',

        loadingText: 'Süni intellekt məlumatları analiz edir...',

        resultsTitle: '🎯 Tövsiyə olunan təqaüdlər',
        resultCount: 'nəticə',
        noResults: 'Sizin profilinizə uyğun təqaüd tapılmadı.',
        noResultsHint: 'Fərqli kriteriyalar sınayın.',
        matchText: 'uyğun',

        textSearchTitle: '🔍 Açar sözlərlə axtarış',
        textSearchPlaceholder: 'Məsələn: Computer Science, Oxford, Engineering...',
        textSearchBtn: 'Axtar',
        textSearchHint: 'Axtarış üçün söz daxil edin',
        noSearchResults: 'Heç bir nəticə tapılmadı',

        stat1: 'Aktiv Təqaüd',
        stat2: 'Dəqiq Proqnoz',
        stat3: 'Ölkə',

        footerText: '© 2025 EduMatch AI | Gələcəyini Kəşf Et',

        errorGpa: 'GPA 2.0 - 4.0 arasında olmalıdır',
        errorIelts: 'IELTS 5.0 - 9.0 arasında olmalıdır',
        errorApi: 'Təqaüdləri gətirərkən xəta baş verdi',
        errorConnection: 'API ilə əlaqə qurula bilmədi. Serveri yoxlayın.',
        errorSearch: 'Axtarış zamanı xəta baş verdi'
    },
    en: {
        backLink: '← Back to Home',
        planFree: 'Free',
        planPremium: 'Premium 🔒',
        heroBadge: '✨ Powered by AI',
        premiumNotice: 'Premium access will be available soon. Stay tuned!',

        mainTitle: 'Find Scholarships with EduMatch AI',
        mainSubtitle: 'Discover scholarships tailored to your profile',

        gpaLabel: 'GPA (4.0 scale)',
        ieltsLabel: 'IELTS Score',
        degreeLabel: 'Degree Level',
        subjectLabel: 'Subject',
        countryLabel: 'Country',
        fundingLabel: 'Funding',

        countryAll: 'All Countries',
        fundingAll: 'All',
        fullyFunded: 'Fully Funded',
        partialFunding: 'Partially Funded',

        degreeBachelor: 'Bachelor',
        degreeMaster: 'Master',
        degreePhd: 'PhD',

        searchBtn: 'Find Scholarships',
        searchBtnLoading: 'Searching...',

        loadingText: 'AI is analyzing scholarships for your profile...',

        resultsTitle: 'Recommended Scholarships',
        resultCount: 'results',
        noResults: 'No scholarships found matching your profile.',
        noResultsHint: 'Try different criteria.',
        matchText: 'match',

        textSearchTitle: 'Text Search',
        textSearchPlaceholder: 'e.g. Computer Science, Oxford, Engineering...',
        textSearchBtn: 'Search',
        textSearchHint: 'Enter text to search',
        noSearchResults: 'No results found',

        stat1: 'Active Scholarships',
        stat2: 'Prediction Accuracy',
        stat3: 'Countries',

        footerText: '© 2025 EduMatch AI | Discover Your Future',

        errorGpa: 'GPA must be between 2.0 and 4.0',
        errorIelts: 'IELTS must be between 5.0 and 9.0',
        errorApi: 'Error while fetching scholarships',
        errorConnection: 'Could not connect to API. Check the server.',
        errorSearch: 'Error while searching scholarships'
    }
};

function getAdjustedProbability(probPercent) {
    if (probPercent == null) return null;
    const deduction = 20 + Math.floor(Math.random() * 11); // 20-30 inclusive
    return Math.max(probPercent - deduction, 0);
}

// DOM refs
let form,
    gpaInput,
    ieltsInput,
    degreeSelect,
    subjectSelect,
    countrySelect,
    fundingSelect,
    searchBtn,
    loadingEl,
    resultsSection,
    resultCountEl,
    scholarshipList,
    planSwitcher,
    premiumNotice,
    searchInput,
    searchTextBtn,
    searchResults,
    toast,
    toastMessage;


// ---------- LANGUAGE ----------

function switchLanguage(lang) {
    currentLang = lang;

    document.querySelectorAll('.lang-btn').forEach(btn => {
        const isActive = btn.dataset.lang === lang;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
    });

    const langToggle = document.querySelector('.lang-toggle');
    if (langToggle) langToggle.dataset.active = lang;

    document.documentElement.lang = lang;

    const tr = translations[lang];

    document.querySelectorAll('[data-translate]').forEach(el => {
        const key = el.dataset.translate;
        if (!tr[key]) return;

        if (el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search')) {
            el.placeholder = tr[key];
        } else {
            el.textContent = tr[key];
        }
    });

    // adjust "All Subjects" label if already in DOM
    if (subjectSelect) {
        Array.from(subjectSelect.options).forEach(opt => {
            if (opt.value === 'All Subjects') {
                opt.textContent = lang === 'az' ? 'Bütün İxtisaslar' : 'All Subjects';
            }
        });
    }

    if (searchBtn && !searchBtn.disabled) {
        searchBtn.innerHTML =
            `<span class="btn-icon">✨</span> ${tr.searchBtn}`;
    }
}


// ---------- OPTIONS (SUBJECTS) ----------

async function loadOptions() {
    try {
        const resp = await fetch(`${API_URL}/options`);
        if (!resp.ok) throw new Error('API error');
        const data = await resp.json();

        const subjects = (data && Array.isArray(data.subjects) && data.subjects.length > 0)
            ? data.subjects
            : ['All Subjects'];

        subjectSelect.innerHTML = '';
        subjects.forEach(sub => {
            const opt = document.createElement('option');
            opt.value = sub;
            opt.textContent =
                sub === 'All Subjects'
                    ? (currentLang === 'az' ? 'Bütün İxtisaslar' : 'All Subjects')
                    : sub;
            if (sub === 'All Subjects') opt.selected = true;
            subjectSelect.appendChild(opt);
        });
    } catch (err) {
        console.error('Error loading options:', err);

        // Fallback: keep only "All Subjects"
        subjectSelect.innerHTML = '';
        const opt = document.createElement('option');
        opt.value = 'All Subjects';
        opt.textContent = currentLang === 'az' ? 'Bütün İxtisaslar' : 'All Subjects';
        opt.selected = true;
        subjectSelect.appendChild(opt);

        showToast(translations[currentLang].errorConnection, true);
    }
}


// ---------- MAIN FORM ----------

async function onFormSubmit(e) {
    e.preventDefault();

    const gpa = parseFloat(gpaInput.value);
    const ielts = parseFloat(ieltsInput.value);
    const degree = degreeSelect.value;
    const subject = subjectSelect.value;
    const country = countrySelect.value;
    const funding = fundingSelect.value;

    if (isNaN(gpa) || gpa < 2.0 || gpa > 4.0) {
        showToast(translations[currentLang].errorGpa, true);
        return;
    }
    if (isNaN(ielts) || ielts < 5.0 || ielts > 9.0) {
        showToast(translations[currentLang].errorIelts, true);
        return;
    }

    loadingEl.classList.remove('hidden');
    resultsSection.classList.add('hidden');
    searchBtn.disabled = true;
    searchBtn.innerHTML =
        `<span class="btn-icon">⏳</span> ${translations[currentLang].searchBtnLoading}`;

    try {
        let url = `${API_URL}/predict?` +
            `gpa=${encodeURIComponent(gpa)}` +
            `&ielts=${encodeURIComponent(ielts)}` +
            `&degree=${encodeURIComponent(degree)}` +
            `&subject=${encodeURIComponent(subject)}`;

        if (country) {
            url += `&country=${encodeURIComponent(country)}`;
        }
        if (funding) {
            url += `&funding=${encodeURIComponent(funding)}`;
        }

        const resp = await fetch(url);
        if (!resp.ok) throw new Error('API error');
        const data = await resp.json();

        displayResults(data);
    } catch (err) {
        console.error('Predict error:', err);
        showToast(translations[currentLang].errorApi, true);
    } finally {
        loadingEl.classList.add('hidden');
        searchBtn.disabled = false;
        searchBtn.innerHTML =
            `<span class="btn-icon">✨</span> ${translations[currentLang].searchBtn}`;
    }
}


// ---------- RENDER RESULTS ----------

function displayResults(data) {
    resultsSection.classList.remove('hidden');

    const count = data.total_matches || 0;
    const label = translations[currentLang].resultCount;
    resultCountEl.textContent = `${count} ${label}`;

    if (!data.recommendations || data.recommendations.length === 0) {
        scholarshipList.innerHTML = `
            <div class="no-results">
                <div class="no-results-icon">😔</div>
                <p>${translations[currentLang].noResults}</p>
                <p>${translations[currentLang].noResultsHint}</p>
            </div>
        `;
        return;
    }

    scholarshipList.innerHTML = data.recommendations
        .map((sch, index) => createScholarshipCard(sch, index + 1))
        .join('');
}


function createScholarshipCard(scholarship, rank) {
    const fundingText = scholarship.funding || '';
    const isFullyFunded = fundingText.toLowerCase().includes('fully funded');

    const probRaw = scholarship.match_probability != null
        ? scholarship.match_probability
        : scholarship.acceptance_probability;

    const probPercent = probRaw != null
        ? Math.round(probRaw * 100)
        : null;

    const adjustedPercent = getAdjustedProbability(probPercent);

    const probLabel = adjustedPercent != null
        ? `${adjustedPercent}% ${translations[currentLang].matchText}`
        : '';

    const fundedLabel = isFullyFunded
        ? `💰 ${translations[currentLang].fullyFunded}`
        : `💵 ${translations[currentLang].partialFunding}`;

    const gpaReq = scholarship.gpa_required != null
        ? scholarship.gpa_required
        : 'N/A';
    const ieltsReq = scholarship.ielts_required != null
        ? scholarship.ielts_required
        : 'N/A';

    return `
        <div class="scholarship-card ${isFullyFunded ? 'fully-funded' : 'partial-funded'}">
            <div class="card-header">
                <h3 class="card-title">${rank}. ${scholarship.title}</h3>
                ${probLabel
            ? `<span class="card-match">${probLabel}</span>`
            : ''}
            </div>

            <p class="card-university">
                <span>🏛️</span>
                ${scholarship.university}
            </p>

            <div class="card-details">
                <span class="detail-tag ${isFullyFunded ? 'tag-funding' : 'tag-funding partial'}">
                    ${fundedLabel}
                </span>
                <span class="detail-tag tag-degree">
                    📚 ${scholarship.degree_level || 'N/A'}
                </span>
                <span class="detail-tag">
                    🌍 ${scholarship.country || ''}
                </span>
            </div>

            <div class="card-requirements">
                <div class="requirement">
                    <span class="requirement-icon">📊</span>
                    Min GPA: <span class="requirement-value">${gpaReq}</span>
                </div>
                <div class="requirement">
                    <span class="requirement-icon">🗣️</span>
                    Min IELTS: <span class="requirement-value">${ieltsReq}</span>
                </div>
            </div>

            <div class="card-actions">
                <a href="${scholarship.url}" target="_blank"
                   rel="noopener noreferrer" class="card-link">
                    🔗 ${currentLang === 'az'
            ? 'Rəsmi səhifəyə keç'
            : 'View official page'}
                </a>
            </div>
        </div>
    `;
}


// ---------- TEXT SEARCH ----------

async function performTextSearch() {
    const query = searchInput.value.trim();
    if (!query) {
        showToast(translations[currentLang].textSearchHint, true);
        return;
    }

    searchTextBtn.disabled = true;
    searchTextBtn.textContent = translations[currentLang].searchBtnLoading;

    try {
        const resp = await fetch(
            `${API_URL}/search?query=${encodeURIComponent(query)}`
        );
        if (!resp.ok) throw new Error('Search error');
        const data = await resp.json();
        displaySearchResults(data);
    } catch (err) {
        console.error('Search error:', err);
        showToast(translations[currentLang].errorSearch, true);
    } finally {
        searchTextBtn.disabled = false;
        searchTextBtn.textContent = translations[currentLang].textSearchBtn;
    }
}


function displaySearchResults(data) {
    if (!data || data.length === 0) {
        searchResults.innerHTML = `
            <div class="no-results">
                <div class="no-results-icon">🔍</div>
                <p>${translations[currentLang].noSearchResults}</p>
            </div>
        `;
        return;
    }

    searchResults.innerHTML = data.slice(0, 10).map((sch, index) => {
        const fundingText = sch.funding || '';
        const isFullyFunded = fundingText.toLowerCase().includes('fully funded');

        const fundedLabel = isFullyFunded
            ? `💰 ${translations[currentLang].fullyFunded}`
            : `💵 ${translations[currentLang].partialFunding}`;

        const gpa = sch.GPA != null ? sch.GPA : 'N/A';
        const ielts = sch.IELTS != null ? sch.IELTS : 'N/A';

        return `
            <div class="scholarship-card ${isFullyFunded ? 'fully-funded' : 'partial-funded'}">
                <div class="card-header">
                    <h3 class="card-title">${index + 1}. ${sch.title}</h3>
                    ${(() => {
                const baseProbability = sch.match_probability != null
                    ? sch.match_probability
                    : sch.acceptance_probability;
                const basePercent = baseProbability != null
                    ? Math.round(baseProbability * 100)
                    : null;
                const adjustedPercent = getAdjustedProbability(basePercent);
                return adjustedPercent != null
                    ? `<span class="card-match">${adjustedPercent}% ${translations[currentLang].matchText}</span>`
                    : '';
            })()}
                </div>

                <p class="card-university">
                    <span>🏛️</span>
                    ${sch.university}
                </p>

                <div class="card-details">
                    <span class="detail-tag ${isFullyFunded ? 'tag-funding' : 'tag-funding partial'}">
                        ${fundedLabel}
                    </span>
                    <span class="detail-tag tag-degree">
                        📚 ${sch.degree_level || 'N/A'}
                    </span>
                    <span class="detail-tag">
                        🌍 ${sch.country || ''}
                    </span>
                </div>

                <div class="card-requirements">
                    <div class="requirement">
                        <span class="requirement-icon">📊</span>
                        Min GPA: <span class="requirement-value">${gpa}</span>
                    </div>
                    <div class="requirement">
                        <span class="requirement-icon">🗣️</span>
                        Min IELTS: <span class="requirement-value">${ielts}</span>
                    </div>
                </div>

                <div class="card-actions">
                    <a href="${sch.url}" target="_blank"
                       rel="noopener noreferrer" class="card-link">
                        🔗 ${currentLang === 'az'
                ? 'Rəsmi səhifəyə keç'
                : 'View official page'}
                    </a>
                </div>
            </div>
        `;
    }).join('');
}


// ---------- TOAST ----------

function showToast(message, isError = false) {
    toastMessage.textContent = message;
    toast.classList.remove('hidden');
    toast.classList.toggle('error', isError);

    setTimeout(() => {
        toast.classList.add('hidden');
    }, 4000);
}


// ---------- INIT ----------

document.addEventListener('DOMContentLoaded', () => {
    form = document.getElementById('scholarshipForm');
    gpaInput = document.getElementById('gpa');
    ieltsInput = document.getElementById('ielts');
    degreeSelect = document.getElementById('degree');
    subjectSelect = document.getElementById('subject');
    countrySelect = document.getElementById('country');
    fundingSelect = document.getElementById('funding');
    searchBtn = document.getElementById('searchBtn');
    loadingEl = document.getElementById('loading');
    resultsSection = document.getElementById('results');
    resultCountEl = document.getElementById('resultCount');
    scholarshipList = document.getElementById('scholarshipList');
    planSwitcher = document.querySelector('.plan-switcher');
    premiumNotice = document.getElementById('premiumNotice');
    searchInput = document.getElementById('searchInput');
    searchTextBtn = document.getElementById('searchTextBtn');
    searchResults = document.getElementById('searchResults');
    toast = document.getElementById('toast');
    toastMessage = document.getElementById('toastMessage');

    // language buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => switchLanguage(btn.dataset.lang));
    });

    // plan buttons
    document.querySelectorAll('.plan-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.plan-btn').forEach(b => {
                b.classList.remove('active');
                b.setAttribute('aria-pressed', 'false');
            });
            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');
            if (planSwitcher) planSwitcher.dataset.active = btn.dataset.plan;

            if (premiumNotice) {
                premiumNotice.classList.toggle('hidden', btn.dataset.plan !== 'premium');
            }
        });
    });

    form.addEventListener('submit', onFormSubmit);

    searchTextBtn.addEventListener('click', performTextSearch);
    searchInput.addEventListener('keypress', e => {
        if (e.key === 'Enter') performTextSearch();
    });

    // default language + options
    switchLanguage('en');
    loadOptions();
});
