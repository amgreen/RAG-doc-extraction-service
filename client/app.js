// DOM and persistence --------------------------------------------------------
const $ = id => document.getElementById(id);
const enc = encodeURIComponent;
let state = loadState();
let selectedSchemaId = null;
let toastTimer;
let uploading = false;

function loadState() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { /* Start fresh. */ }
    const result = saved || { schemas: [], docs: [], chats: [{ id: Date.now(), messages: [] }], active: null };
    result.active ??= result.chats[0].id;
    return result;
}
function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch { notify('Local history could not be saved'); }
}
function notify(message) {
    $('toast').textContent = message;
    $('toast').classList.remove('hidden');
    console.trace("notify: ", message);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 5000);
}
function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
}
function button(text, action, className) {
    const node = element('button', text, className);
    node.type = 'button';
    node.onclick = () => busy(node, action);
    return node;
}
async function busy(button, action) {
    if (button) button.disabled = true;
    try { await action(); }
    catch (error) { notify(error.message); }
    finally { if (button) button.disabled = false; }
}

// Rendering ------------------------------------------------------------------
function render() {
    $('schemaCount').textContent = state.schemas.length;
    $('docCount').textContent = state.docs.length;
    $('bankCount').textContent = state.docs.length + ' documents';
    renderSchemas();
    renderProperties();
    renderDocuments();
    renderChat();
}
function renderSchemas() {
    const container = $('schemas');
    container.replaceChildren();
    for (const schema of state.schemas) {
        const item = element('div', null, 'item' + (selectedSchemaId === schema.id ? ' selected' : ''));
        const row = element('div', null, 'row');
        row.append(button(schema.name, () => { selectedSchemaId = schema.id; render(); }, 'grow'), button('×', () => deleteSchema(schema), 'danger'));
        item.append(row, element('small', schema.description));
        container.append(item);
    }
}
function renderProperties() {
    $('selectedTitle').classList.remove('hidden');
    $('selectedDesc').classList.remove('hidden');

    const schema = selectedSchema();

    $('selectedTitle').textContent = schema?.name ?? 'Properties';
    $('selectedDesc').textContent = schema?.description
        ?? 'Select a schema to manage its extraction fields.';

    $('schemaPropDividerLine').classList.toggle('hidden', !schema);
    $('newProp').classList.toggle('hidden', !schema);
    $('schemaEditButton').classList.toggle('hidden', !schema);

    $('schemaEdit').replaceChildren();
    $('props').replaceChildren();

    if (!schema) return;

    $('schemaEditButton').onclick = () => {
        $('selectedTitle').classList.add('hidden');
        $('selectedDesc').classList.add('hidden');
        $('schemaEditButton').classList.add('hidden');

        showEditor(
            $('schemaEdit'),
            schema,
            (name, description) => updateSchema(schema, name, description),
            true
        );
    };
    for (const property of schema.properties) {
        const item = element('div', null, 'item');
        const row = element('div', null, 'row');
        const editButton = button('', () => {
            showEditor(
                row,
                property,
                (_, description) => updateProperty(schema, property, description),
                false
            );
        });

        editButton.innerHTML = '<span class="edit-icon">&#x270F;</span>';
        editButton.title = 'Edit property';

        row.append(element('strong', property.name, 'grow'), editButton, button('×', () => deleteProperty(schema, property), 'danger'));

        item.append(row, element('small', property.description));
        $('props').append(item);
    }
}
function renderDocuments() {
    $('docs').replaceChildren();
    for (const doc of state.docs) {
        const item = element('div', null, 'item');
        const row = element('div', null, 'row');
        row.append(element('strong', doc.name, 'grow'));
        if (doc.id != null) row.append(button('×', () => deleteDocument(doc), 'danger'));
        item.append(row, element('small', doc.status + (doc.size == null ? '' : ' · ' + doc.size + ' bytes')));
        $('docs').append(item);
    }
    if (!state.docs.length) $('docs').append(element('p', 'No documents uploaded in this workspace.'));
}
function renderChat() {
    const container = $('chat');
    container.replaceChildren();
    for (const message of currentChat().messages) {
        const item = element('div', null, 'message ' + message.role);
        const label = message.role === 'user' ? 'YOU' : message.role === 'error' ? 'REQUEST FAILED' : 'KNOWLEDGE BANK';
        item.append(element('small', label), element('div', message.text));
        container.append(item);
    }
    container.scrollTop = container.scrollHeight;
}
function showEditor(host, item, commit, rename) {
    if (host.querySelector('.edit-form')) return;
    const form = element('form', null, 'edit-form');
    const nameInput = element('input');
    const descriptionInput = element('textarea');
    nameInput.value = item.name;
    nameInput.required = true;
    nameInput.readOnly = !rename;
    nameInput.tabIndex = -1;
    nameInput.setAttribute('aria-label', 'Name');
    descriptionInput.value = item.description;
    descriptionInput.required = true;
    descriptionInput.setAttribute('aria-label', 'Description');
    const saveButton = element('button', 'Save changes', 'primary');
    form.append(element('label', rename ? 'Name' : 'Name - Readonly'), nameInput, element('label', 'Description'), descriptionInput, saveButton, button('Cancel', () => {
        form.remove();

        if (host.id === 'schemaEdit') {
            renderProperties();
        }
    }));

    form.onsubmit = event => {
        event.preventDefault();
        busy(saveButton, async () => {
            const name = nameInput.value.trim();
            const description = descriptionInput.value.trim();
            if (!name || !description) throw new Error('Name and description are required');
            await commit(name, description);
        });
    };
    host.append(form);
    (rename ? nameInput : descriptionInput).focus();
}

function updateDropZone() {
    const drop = $('drop');

    if (!uploadDirectory) {
        drop.innerHTML = `
            <strong>Select upload directory</strong>
            <small>Choose this project's "sandbox" folder</small>
        `;
    } else {
        drop.innerHTML = `
            <div class="symbol">⇧</div>
            <strong>Drop documents here</strong>
            <p>or click to browse</p>
            <span class="muted">TXT · DOCX · PDF</span>
        `;
    }

    $('directoryButton').textContent =
        uploadDirectory?.name ?? 'Select Upload Directory';
    $('directoryButton').style.display =
        uploadDirectory ? '' : "none";
}

// Sample data ----------------------------------------------------------------
const sampleFiles = [
    ['Moby Dick', 'mobyDick.txt', 'Book'],
    ['Research paper', 'research_paper.txt', 'Research'],
    ['Meeting transcript', 'meeting_conversation.txt', 'Conversation'],
    ['Invoice', 'invoice.txt', 'Finance'],
    ['Product requirements', 'product_requirements_spec.txt', 'Product'],
    ['Technical documentation', 'technical_documentation.txt', 'Engineering']
];
function renderSampleCarousel() {
    $('sampleStrip').replaceChildren();
    for (const [title, filename, category] of sampleFiles) {
        const card = button('', () => filename === 'mobyDick.txt' ? uploadSample(filename, SAMPLE_PATH) : uploadSample(filename), 'sample-card');
        card.append(element('div', '▤', 'file-icon'), element('strong', title), element('small', category + ' · TXT'));
        $('sampleStrip').append(card);
    }
}

async function generateSampleBank() {
    let errors = 0;
    for (const definition of samples) {
        try {
            let schema = state.schemas.find(item => item.name === definition.name);
            if (!schema) schema = await createSchema(definition.name, definition.description);
            for (const property of definition.properties) {
                if (!schema.properties.some(item => item.name === property.name)) {
                    await addProperty(schema, property.name, property.description);
                }
            }
        } catch (error) { errors++; notify(error.message); }
        await new Promise(resolve => setTimeout(resolve, 200));
    }
    const documents = [
        'blueprint.txt',
        'book.txt',
        'business_proposal.txt',
        'code.txt',
        'contract.txt',
        'dataset.txt',
        'demand_forecasting.txt',
        'educational_material.txt',
        'email.txt',
        'essay.txt',
        'financial_statement.txt',
        'inventory_report.txt',
        'invoice.txt',
        'legal_document.txt',
        'marketing_material.txt',
        'medical_records.txt',
        'meeting_conversation.txt',
        'mixed.txt',
        'news_article.txt',
        'other.txt',
        'policy_procedure.txt',
        'presentation.txt',
        'product_requirements_spec.txt',
        'project_plan.txt',
        'purchase_orders.txt',
        'receipt.txt',
        'research_paper.txt',
        'resume.txt',
        'sales_report.txt',
        'shipping_document.txt',
        'survey.txt',
        'technical_documentation.txt',
        'user_manual.txt',
        'war_plans.txt'
    ];

    for (const filename of documents) {
        // if (state.docs.some(doc => doc.name === filename)) continue;
        try { await uploadSample(filename); }
        catch (error) { errors++; notify(error.message); }
    }
    notify(errors ? `Sample batch finished with ${errors} errors` : 'Sample bank generated');
}

// Navigation, onboarding and settings ----------------------------------------
function updateTour() {
    const mode = !state.visitedSchema ? 'schema' : !state.visitedUpload ? 'upload' : null;
    const tour = $('tour');
    for (const tab of document.querySelectorAll('[data-mode]')) tab.classList.toggle('guided', tab.dataset.mode === mode);
    tour.classList.toggle('hidden', !mode);
    if (!mode) return;
    const tab = document.querySelector(`[data-mode="${mode}"]`);
    tour.textContent = mode === 'schema' ? 'Get started here' : 'Then try this';
    tour.style.left = (tab.offsetLeft + tab.offsetWidth / 2) + 'px';
}
function switchMode(mode) {
    for (const tab of document.querySelectorAll('[data-mode]')) tab.classList.toggle('active', tab.dataset.mode === mode);
    for (const name of MODES) $(name).classList.toggle('hidden', name !== mode);
    if (mode === 'schema') state.visitedSchema = true;
    if (mode === 'upload' && state.visitedSchema) state.visitedUpload = true;
    save();
    updateTour();
}
function setSettings(open) {
    $('settingsMenu').classList.toggle('hidden', !open);
    $('settingsToggle').setAttribute('aria-expanded', String(open));
}
function resetStorage() {
    if (!confirm('Reset local history and onboarding? Backend data will not be deleted.')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(THEME_KEY);
    location.reload();
}
async function health() {
    try {
        await api('/');
        $('status').textContent = 'Gateway online';
        $('statusDot').classList.add('online');
    } catch {
        $('status').textContent = 'Gateway offline';
        $('statusDot').classList.remove('online');
    }
}

function setTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.dataset.theme = theme;

    window.dispatchEvent(new Event('themechange'));
}

function loadTheme() {
    const theme = localStorage.getItem(THEME_KEY) || "blue";
    document.documentElement.dataset.theme = theme;
}

// Event registration ---------------------------------------------------------
function bindEvents() {
    $('newSchema').onsubmit = event => {
        event.preventDefault();
        busy(event.submitter, async () => {
            await createSchema($('schemaName').value.trim(), $('schemaDesc').value.trim());
            event.target.reset();
            notify('Schema created');
        });
    };
    $('newProp').onsubmit = event => {
        event.preventDefault();
        busy(event.submitter, async () => {
            const schema = selectedSchema();
            if (!schema) throw new Error('Select a schema first');
            await addProperty(schema, $('propName').value.trim(), $('propDesc').value.trim());
            event.target.reset();
            notify('Property added');
        });
    };
    $('ask').onsubmit = event => {
        event.preventDefault();
        const question = $('question').value.trim();
        if (question) busy(event.submitter, () => askQuestion(question));
    };

    $('drop').onclick = async () => {
        if (!uploadDirectory) {
            await selectUploadDirectory();
        } else {
            $('files').click();
        }
    };

    $('drop').ondrop = async event => {
        event.preventDefault();

        if (!uploadDirectory) {
            notify('Select an upload directory first');
            return;
        }

        await uploadFiles(event.dataTransfer.files);
    };
    $('drop').onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            $('files').click();
        }
    };
    $('files').onchange = event => uploadFiles([...event.target.files]);
    $('drop').ondragover = event => { event.preventDefault(); $('drop').classList.add('over'); };
    $('drop').ondragleave = () => $('drop').classList.remove('over');
    $('sample').onclick = () => busy($('sample'), generateSampleBank);
    $('samplePrev').onclick = () => $('sampleStrip').scrollBy({ left: -320, behavior: 'smooth' });
    $('sampleNext').onclick = () => $('sampleStrip').scrollBy({ left: 320, behavior: 'smooth' });
    for (const tab of document.querySelectorAll('[data-mode]')) tab.onclick = () => switchMode(tab.dataset.mode);
    addEventListener('resize', updateTour);
    $('settingsToggle').onclick = () => setSettings($('settingsMenu').classList.contains('hidden'));
    document.addEventListener('click', event => { if (!event.target.closest('.settings')) setSettings(false); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') setSettings(false); });
    $('resetStorage').onclick = resetStorage;
}
function initialize() {
    bindEvents();
    renderSampleCarousel();
    updateTour();
    render();
    health();
    setInterval(health, 30000);
}

loadTheme();
updateDropZone();
initialize();
