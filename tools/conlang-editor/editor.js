'use strict';
const $ = id => document.getElementById(id);
const form = $('word-form');
const fieldNames = ['english', 'ithaneian', 'partOfSpeech', 'englishAliases', 'notes', 'englishDefinition', 'ithaneianDefinition'];
let dictionary = { version: 1, entries: [] };
let revision = '', token = '', editingId = null, busy = false, ready = false, cleanForm = '';
const normalize = value => value.normalize('NFC').trim().toLocaleLowerCase();
const formState = () => JSON.stringify(fieldNames.map(name => $(name).value));
const dirty = () => cleanForm !== formState();
const needsReview = entry => !entry.english || !entry.ithaneian;
function notice(message, error = false) { $('notice').textContent = message; $('notice').classList.toggle('error', error); }
function setBusy(value) {
    busy = value;
    $('fields').disabled = value || !ready;
    for (const id of ['new-word', 'reload']) $(id).disabled = value || (id === 'new-word' && !ready);
}
function resetForm(focus = false) {
    editingId = null;
    form.reset();
    $('english').required = $('ithaneian').required = true;
    $('display-options').open = false;
    $('form-title').textContent = 'New word';
    $('save').textContent = 'Add word';
    $('cancel').hidden = $('delete').hidden = true;
    $('duplicate').hidden = true;
    cleanForm = formState();
    render();
    if (focus) $('english').focus();
}
function allowSwitch() { return !dirty() || confirm('Discard the unsaved changes in this form?'); }
function edit(entry) {
    if (busy || !ready || !allowSwitch()) return;
    editingId = entry.id;
    for (const name of fieldNames) $(name).value = name === 'englishAliases' ? entry[name].join(', ') : entry[name];
    // Preserve incomplete imported entries until their translations are known.
    $('english').required = $('ithaneian').required = !needsReview(entry);
    $('display-options').open = !!(entry.englishDefinition || entry.ithaneianDefinition);
    $('form-title').textContent = 'Edit word';
    $('save').textContent = 'Save changes';
    $('cancel').hidden = $('delete').hidden = false;
    cleanForm = formState();
    checkDuplicates();
    render();
    $('english').focus();
}
function readEntry() {
    const entry = { id: editingId || crypto.randomUUID() };
    for (const name of fieldNames) entry[name] = name === 'englishAliases' ? $(name).value.split(',').map(x => x.trim()).filter(Boolean) : $(name).value.trim();
    return entry;
}
function checkDuplicates() {
    const candidate = readEntry();
    let duplicate = '';
    for (const lang of ['english', 'ithaneian']) {
        const words = [candidate[lang], ...(lang === 'english' ? candidate.englishAliases : [])].filter(Boolean);
        const otherWords = dictionary.entries.filter(e => e.id !== editingId).flatMap(e => [e[lang], ...(lang === 'english' ? e.englishAliases : [])]).filter(Boolean).map(normalize);
        const seen = new Set(otherWords);
        for (const word of words) { if (seen.has(normalize(word))) duplicate = word; seen.add(normalize(word)); }
    }
    $('duplicate').hidden = !duplicate;
    $('duplicate').textContent = duplicate ? `“${duplicate}” already exists. Find it in your vocabulary to edit it, or choose a different word.` : '';
    return !duplicate;
}
function span(className, text) { const node = document.createElement('span'); node.className = className; node.textContent = text; return node; }
function render() {
    const query = normalize($('filter').value);
    const review = $('review-only').checked;
    let entries = dictionary.entries.filter(e => (!review || needsReview(e)) && normalize([e.english, e.ithaneian, e.notes, e.partOfSpeech, e.englishDefinition, e.ithaneianDefinition, ...e.englishAliases].join(' ')).includes(query));
    if ($('sort').value === 'recent') entries.reverse();
    else { const field = $('sort').value; entries.sort((a,b) => (a[field] || '\uffff').localeCompare(b[field] || '\uffff', 'en', {sensitivity:'base'})); }
    $('total').textContent = dictionary.entries.length;
    $('review-count').textContent = dictionary.entries.filter(needsReview).length;
    $('results-status').textContent = `${entries.length} of ${dictionary.entries.length} entries · Select a word to edit`;
    $('empty').hidden = entries.length > 0;
    const fragment = document.createDocumentFragment();
    for (const entry of entries) {
        const row = document.createElement('button'); row.type = 'button'; row.className = 'word-row'; row.setAttribute('aria-pressed', String(entry.id === editingId));
        const pair = document.createElement('span'); pair.className = 'word-pair';
        pair.append(span('english-word', entry.english || 'Missing English'), span('arrow', '↔'), span('translation', entry.ithaneian || 'Missing Ithaneian'));
        row.append(pair);
        const summary = [entry.partOfSpeech, entry.notes || entry.ithaneianDefinition || entry.englishDefinition, entry.englishAliases.length ? `Aliases: ${entry.englishAliases.join(', ')}` : ''].filter(Boolean).join(' · ');
        if (summary) row.append(span('word-meta', summary));
        if (needsReview(entry)) row.append(span('review-tag', 'Needs review · imported entry'));
        row.addEventListener('click', () => edit(entry)); fragment.append(row);
    }
    $('word-list').replaceChildren(fragment);
}
async function load(preserveForm = false) {
    setBusy(true);
    try {
        const response = await fetch('/api/dictionary', {cache:'no-store'});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load your vocabulary.');
        dictionary = result.data; revision = result.revision; token = result.token; ready = true;
        if (!preserveForm) resetForm(); else { render(); checkDuplicates(); }
        notice(preserveForm ? 'Library refreshed. Your current form has been kept.' : 'Ready. Every saved word is available in both dictionary directions.');
    } catch(error) { notice(error.message, true); }
    finally { setBusy(false); }
}
async function save(entries, message) {
    setBusy(true);
    notice('Saving…');
    try {
        const response = await fetch('/api/dictionary', {method:'PUT', headers:{'Content-Type':'application/json','X-Editor-Token':token}, body:JSON.stringify({revision, data:{version:1,entries}})});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Save failed. Your form has been kept.');
        dictionary = result.data; revision = result.revision;
        resetForm(); notice(message + ' Saved to data/ithaneian-dictionary.json.');
        return true;
    } catch(error) { notice(error.message, true); return false; }
    finally { setBusy(false); }
}
form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !ready || !checkDuplicates()) return;
    const entry = readEntry();
    const entries = dictionary.entries.slice();
    const index = entries.findIndex(e => e.id === editingId);
    if (index >= 0) entries[index] = entry; else entries.push(entry);
    if (await save(entries, index >= 0 ? 'Word updated.' : 'Word added.')) $('english').focus();
});
$('delete').addEventListener('click', async () => {
    if (busy || !editingId || !confirm('Delete this entry and its search aliases? A backup of the dictionary is saved before every change.')) return;
    if (await save(dictionary.entries.filter(e => e.id !== editingId), 'Word deleted.')) $('english').focus();
});
for (const id of ['new-word','cancel']) $(id).addEventListener('click', () => { if (!busy && allowSwitch()) resetForm(true); });
$('reload').addEventListener('click', () => { if (!busy) load(true); });
for (const id of ['english', 'ithaneian', 'englishAliases']) $(id).addEventListener('input', checkDuplicates);
$('filter').addEventListener('input', render);
$('sort').addEventListener('change', render);
$('review-only').addEventListener('change', render);
window.addEventListener('beforeunload', event => { if (dirty() || busy) { event.preventDefault(); event.returnValue = ''; } });
form.addEventListener('keydown', event => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); form.requestSubmit(); } });
cleanForm = formState();
load();
