let wordDictionary = { en: {}, ith: {} };
let dictionaryReady = false;
function buildDictionary(data) {
    if (data.version !== 1 || !Array.isArray(data.entries)) throw new Error('Invalid dictionary');
    const dictionary = { en: Object.create(null), ith: Object.create(null) };
    for (const entry of data.entries) {
        const describe = (override, translation) => override || [translation, entry.notes].filter(Boolean).join(' — ');
        if (entry.english) {
            for (const word of [entry.english, ...(entry.englishAliases || [])]) {
                dictionary.en[word] = describe(entry.englishDefinition, entry.ithaneian);
            }
        }
        if (entry.ithaneian) dictionary.ith[entry.ithaneian] = describe(entry.ithaneianDefinition, entry.english);
    }
    return dictionary;
}
const dictionaryInput = document.getElementById('search-input');
const dictionaryLanguage = document.getElementById('language-select');
const dictionaryClear = document.getElementById('dictionary-clear');
function selectDictionaryWord(word, definition) {
    dictionaryInput.value = word;
    document.getElementById('dictionary-dropdown').hidden = true;
    document.getElementById('dictionary-entry').hidden = false;
    const heading = document.getElementById('dictionary-entry-word');
    heading.textContent = word;
    document.getElementById('dictionary-entry-definition').textContent = definition;
    document.getElementById('dictionary-status').textContent = 'Showing selected entry.';
    dictionaryClear.disabled = false;
    heading.focus({ preventScroll: true });
}
function searchWord() {
    if (!dictionaryReady) return;
    document.getElementById('dictionary-entry').hidden = true;
    const query = dictionaryInput.value.trim().toLocaleLowerCase();
    const language = dictionaryLanguage.value;
    const dropdown = document.getElementById('dictionary-dropdown');
    dictionaryClear.disabled = !dictionaryInput.value;
    if (query.length < 2) {
        dropdown.hidden = true;
        document.getElementById('word-list').replaceChildren();
        document.getElementById('dictionary-status').textContent = query ? 'Type one more letter to search.' : 'Type at least two letters to search.';
        return;
    }
    dropdown.hidden = false;
    const entries = Object.entries(wordDictionary[language])
        .filter(([word]) => word.toLocaleLowerCase().includes(query))
        .sort(([a], [b]) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
    const list = document.getElementById('word-list');
    list.replaceChildren();
    for (const [word, definition] of entries) {
        const item = document.createElement('li');
        item.className = 'word-item';
        const title = document.createElement('span');
        title.className = 'word-title';
        const start = word.toLocaleLowerCase().indexOf(query);
        if (query) {
            title.append(word.slice(0, start));
            const match = document.createElement('mark');
            match.textContent = word.slice(start, start + query.length);
            title.append(match, word.slice(start + query.length));
        } else title.textContent = word;
        const translation = document.createElement('span');
        translation.className = 'word-definition';
        translation.textContent = definition;
        const suggestion = document.createElement('button');
        suggestion.type = 'button';
        suggestion.className = 'dictionary-suggestion';
        suggestion.append(title, translation);
        suggestion.addEventListener('click', () => selectDictionaryWord(word, definition));
        item.append(suggestion);
        list.append(item);
    }
    document.getElementById('dictionary-status').textContent = `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}${query ? ' found' : ' · A–Z'}`;
    document.getElementById('dictionary-empty').hidden = entries.length > 0;
    dictionaryClear.disabled = !dictionaryInput.value;
}
dictionaryInput.addEventListener('input', searchWord);
dictionaryInput.addEventListener('focus', searchWord);
dictionaryInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
        const dropdown = document.getElementById('dictionary-dropdown');
        const suggestions = dropdown.querySelectorAll('.dictionary-suggestion');
        if (!dropdown.hidden && suggestions.length === 1) {
            event.preventDefault();
            suggestions[0].click();
        }
    }
    if (event.key === 'Escape') document.getElementById('dictionary-dropdown').hidden = true;
});
document.addEventListener('click', event => {
    if (!event.target.closest('.dictionary-controls')) document.getElementById('dictionary-dropdown').hidden = true;
});
dictionaryLanguage.addEventListener('change', () => {
    dictionaryInput.placeholder = dictionaryLanguage.value === 'en' ? 'Try hello or to be…' : 'Try eteman or kiman…';
    searchWord();
});
dictionaryClear.addEventListener('click', () => {
    dictionaryInput.value = '';
    searchWord();
    dictionaryInput.focus();
});
async function loadDictionary() {
    dictionaryInput.disabled = true;
    dictionaryLanguage.disabled = true;
    dictionaryClear.disabled = true;
    const status = document.getElementById('dictionary-status');
    status.textContent = 'Loading dictionary…';
    try {
        const response = await fetch('data/ithaneian-dictionary.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error('Dictionary unavailable');
        const data = await response.json();
        wordDictionary = buildDictionary(data);
        dictionaryReady = true;
        dictionaryInput.disabled = false;
        dictionaryLanguage.disabled = false;
        searchWord();
    } catch (error) {
        status.textContent = 'The dictionary could not be loaded. Please reload the page to try again.';
    }
}
loadDictionary();
