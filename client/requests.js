
// Request definitions: edit endpoints, methods and payload fields here.
// API and BLOB are supplied by constants.js.
const REQUESTS = [
    {
        id: 'health',
        title: 'Gateway health',
        method: 'GET',
        url: `${API}/`,
        fields: [],
    },
    {
        id: 'get-upload-url',
        title: 'Get Upload Url',
        method: 'POST',
        url: `${API}/doc`,
        fields: [
            { name: 'fileSize', type: 'number', value: 32, min: 0 },
            { name: 'fileExt', type: 'text', value: "txt" },
        ],
    },
    {
        id: 'create-schema',
        title: 'Create schema',
        method: 'POST',
        url: `${API}/schemas`,
        fields: [
            { name: 'docType', type: 'text', value: "invoice" },
            { name: 'description', type: 'text', value: "Invoice details" },
        ],
    },
    {
        id: 'update-schema',
        title: 'Update schema',
        method: 'PUT',
        url: `${API}/schemas/:schema`,
        fields: [
            { name: 'docType', type: 'text', value: "invoice" },
            { name: 'description', type: 'text', value: "Invoice details" },
        ],
    },
    {
        id: 'delete-schema',
        title: 'Delete schema',
        method: 'DELETE',
        url: `${API}/schemas/:schema`,
        fields: [],
    },
    {
        id: 'add-property',
        title: 'Add property',
        method: 'POST',
        url: `${API}/schemas/:schema`,
        fields: [
            { name: 'propertyName', type: 'text', value: "vendor" },
            { name: 'propertyDescription', type: 'text', value: "Vendor name" },
        ],
    },
    {
        id: 'update-property',
        title: 'Update property',
        method: 'PUT',
        url: `${API}/schemas/:schema/:property`,
        fields: [
            { name: 'propertyDescription', type: 'text', value: "Vendor name" },
        ],
    },
    {
        id: 'delete-property',
        title: 'Delete property',
        method: 'DELETE',
        url: `${API}/schemas/:schema/:property`,
        fields: [],
    },
    {
        id: 'upload-browser',
        title: 'Upload browser file',
        method: 'POST',
        url: `${BLOB}/upload-browser`,
        encoding: 'multipart',
        fields: [
            { name: 'file', type: 'file', value: null },
        ],
    },
    {
        id: 'upload-sample',
        title: 'Upload sample',
        method: 'POST',
        url: `${BLOB}/upload`,
        fields: [
            { name: 'sourceFile', type: 'text', value: "./src/sampleDocuments/mobyDick.txt" },
            { name: 'presignedUrl', type: 'text', value: "./src/mockBlobStorage/files/" },
        ],
    },
    {
        id: 'delete-document',
        title: 'Delete document',
        method: 'DELETE',
        url: `${API}/doc/:id`,
        fields: [],
    },
    {
        id: 'query',
        title: 'Query',
        method: 'POST',
        url: `${API}/query/`,
        fields: [
            { name: 'query', type: 'text', value: "What is this document about?" },
        ],
    },
];

async function readResponse(response) {
    const raw = await response.text();
    let data;


    try {
        data = JSON.parse(raw);
    } catch {
        data = raw;
    }
    console.log(data);

    if (!response.ok) {
        throw new Error(`${response.status}: ${typeof data === 'string' ? data : data?.error || JSON.stringify(data)}`);
    }

    return data;
}

// Build a fresh request without mutating the editable defaults.
function requestConfig(id, values = {}, params = {}) {
    const definition = REQUESTS.find(request => request.id === id);

    if (!definition) {
        throw new Error('Unknown request: ' + id);
    }

    const url = definition.url.replace(
        /\/:([a-zA-Z][a-zA-Z0-9_]*)/g,
        (_, name) => {
            if (params[name] == null) {
                throw new Error('Missing URL parameter: ' + name);
            }

            return '/' + encodeURIComponent(params[name]);
        }
    );

    return {
        ...definition,
        url,
        fields: definition.fields.map(field => ({
            ...field,
            value: Object.hasOwn(values, field.name)
                ? values[field.name]
                : field.value
        }))
    };
}

// Execute requests sequentially; return parsed responses in the same order.
async function doOperations(operations, delayDuration = 0) {
    const results = [];

    for (const [index, operation] of operations.entries()) {
        console.log(operation);

        const config = typeof operation === 'function'
            ? operation()
            : operation;

        const method = config.method.toUpperCase();
        const options = { method };
        const fields = config.fields || [];

        if (!['GET', 'HEAD'].includes(method) && fields.length) {
            if (config.encoding === 'multipart') {
                const form = new FormData();

                for (const field of fields) {
                    form.append(field.name, field.value);
                }

                options.body = form;
            } else {
                options.headers = {
                    'Content-Type': 'application/json'
                };

                options.body = JSON.stringify(
                    Object.fromEntries(
                        fields.map(field => [field.name, field.value])
                    )
                );
            }
        }

        console.log(`starting op: ${method} ${config.url}`);

        const response = await fetch(config.url, options);

        console.log(`finishing op: ${method} ${config.url} (${response.status})`);

        const result = await readResponse(response);
        results.push(result);

        if (config.onSuccess) {
            await config.onSuccess(result);
        }

        if (delayDuration > 0 && index < operations.length - 1) {
            await new Promise(resolve => setTimeout(resolve, delayDuration));
        }
    }

    return results;
}

async function request(id, values = {}, params = {}) {
    const [result] = await doOperations([
        requestConfig(id, values, params)
    ]);

    return result;
}

// Compatibility for existing callers outside this file (e.g. health checks).
async function api(path, method = 'GET', body, base = API) {
    const [result] = await doOperations([{
        url: base + path,
        method,
        fields: Object.entries(body ?? {}).map(
            ([name, value]) => ({ name, value })
        )
    }]);

    return result;
}

// Change this one function if your backend expects schema IDs instead of names.
function schemaIdentifier(schema) {
    return schema.id;
}

function schemaPath(schema) {
    return '/schemas/' + encodeURIComponent(schemaIdentifier(schema));
}

function propertyPath(schema, property) {
    return schemaPath(schema) + '/' + encodeURIComponent(property.name);
}

function selectedSchema() {
    return state.schemas.find(
        schema => schema.id === selectedSchemaId
    );
}

function refresh() {
    save();
    render();
}


// Schema operations ----------------------------------------------------------

async function createSchema(name, description) {
    const schemaId = await request('create-schema', {
        docType: name,
        description
    });

    const schema = {
        name,
        description,
        properties: [],
        id: schemaId
    };

    console.log(schema);

    state.schemas.push(schema);
    selectedSchemaId = schemaId;

    refresh();

    return schema;
}

async function updateSchema(schema, name, description) {
    await request(
        'update-schema',
        {
            docType: name,
            description
        },
        {
            schema: schemaIdentifier(schema)
        }
    );

    schema.name = name;
    schema.description = description;

    refresh();
    notify('Schema updated');
}

async function deleteSchema(schema) {
    if (!confirm('Delete ' + schema.name + '?')) return;

    await request(
        'delete-schema',
        {},
        { schema: schemaIdentifier(schema) }
    );

    state.schemas = state.schemas.filter(item => item !== schema);

    if (selectedSchemaId === schema.id) {
        selectedSchemaId = null;
    }

    refresh();
    notify('Schema deleted');
}

async function addProperty(schema, name, description) {
    await request(
        'add-property',
        {
            propertyName: name,
            propertyDescription: description
        },
        {
            schema: schemaIdentifier(schema)
        }
    );

    schema.properties.push({ name, description });

    refresh();
}

async function updateProperty(schema, property, description) {
    await request(
        'update-property',
        {
            propertyDescription: description
        },
        {
            schema: schemaIdentifier(schema),
            property: property.name
        }
    );

    property.description = description;

    refresh();
    notify('Property updated');
}

async function deleteProperty(schema, property) {
    await request(
        'delete-property',
        {},
        {
            schema: schemaIdentifier(schema),
            property: property.name
        }
    );

    schema.properties = schema.properties.filter(
        item => item !== property
    );

    refresh();
    notify('Property deleted');
}


// Document operations --------------------------------------------------------

function recordUpload(name, size, data) {
    state.docs.push({
        name,
        size,
        id: data?.id ?? data?.docId,
        status: UPLOADED_STATUS
    });

    refresh();
    notify(name + ' uploaded');
}

async function upload(file) {
    const extension = file.name.split('.').pop().toLowerCase();

    if (!SUPPORTED_EXTENSIONS.includes(extension)) {
        throw new Error('Unsupported file: ' + file.name);
    }

    const data = await request('upload-browser', { file });

    recordUpload(file.name, file.size, data);
}

async function uploadSample(filename) {
    const data = await request('upload-sample', {
        sourceFile: SAMPLE_PATH + filename,
        presignedUrl: BLOB_PATH
    });

    recordUpload(filename, null, data);
}

async function deleteDocument(doc) {
    if (!confirm('Delete ' + doc.name + '?')) return;

    await request('delete-document', {}, { id: doc.id });

    state.docs = state.docs.filter(item => item !== doc);

    refresh();
    notify('Document deleted');
}

async function uploadFiles(files) {
    if (uploading) return;

    uploading = true;
    $('drop').classList.add('over');

    try {
        for (const file of files) {
            try {
                await upload(file);
            } catch (error) {
                notify(error.message);
            }
        }
    } finally {
        uploading = false;
        $('drop').classList.remove('over');
        $('files').value = '';
    }
}


// Batch operations -----------------------------------------------------------

const BATCH_DELAY = 200;

// Definitions: [{ name, description, properties: [{ name, description }] }]
// Skip schemas/properties already present in local state.
async function batchCreateSchemas(
    definitions,
    delayDuration = BATCH_DELAY
) {
    const operations = [];

    for (const definition of definitions) {
        let schema = state.schemas.find(
            item => item.name === definition.name
        );

        if (!schema) {
            operations.push({
                ...requestConfig('create-schema', {
                    docType: definition.name,
                    description: definition.description
                }),

                onSuccess(data) {
                    schema = {
                        name: definition.name,
                        description: definition.description,
                        properties: [],
                        id: data?.id
                    };

                    state.schemas.push(schema);
                    selectedSchemaId = schema.id;

                    refresh();
                }
            });
        }

        for (const property of definition.properties ?? []) {
            if (schema?.properties.some(
                item => item.name === property.name
            )) continue;

            // Resolve URL only after the schema has been created (ID may be needed).
            operations.push(() => ({
                ...requestConfig(
                    'add-property',
                    {
                        propertyName: property.name,
                        propertyDescription: property.description
                    },
                    {
                        schema: schemaIdentifier(schema)
                    }
                ),

                onSuccess() {
                    schema.properties.push({
                        name: property.name,
                        description: property.description
                    });

                    refresh();
                }
            }));
        }
    }

    return doOperations(operations, delayDuration);
}

// Upload server-side sample files by filename.
async function batchUploadSamples(
    filenames,
    delayDuration = BATCH_DELAY
) {
    const operations = filenames.map(filename => ({
        ...requestConfig('upload-sample', {
            sourceFile: SAMPLE_PATH + filename,
            presignedUrl: BLOB_PATH
        }),

        onSuccess(data) {
            recordUpload(filename, null, data);
        }
    }));

    return doOperations(operations, delayDuration);
}

// Upload browser File objects using the multipart request definition.
async function batchUploadDocuments(
    files,
    delayDuration = BATCH_DELAY
) {
    const operations = Array.from(files, file => {
        const extension = file.name.split('.').pop().toLowerCase();

        if (!SUPPORTED_EXTENSIONS.includes(extension)) {
            throw new Error('Unsupported file: ' + file.name);
        }

        return {
            ...requestConfig('upload-browser', { file }),

            onSuccess(data) {
                recordUpload(file.name, file.size, data);
            }
        };
    });

    return doOperations(operations, delayDuration);
}

// Populate schemas first, then upload server-side sample documents.
async function batchGenerateSamples(
    schemas,
    filenames,
    delayDuration = BATCH_DELAY
) {
    const schemaResults = await batchCreateSchemas(
        schemas,
        delayDuration
    );

    const documentResults = await batchUploadSamples(
        filenames,
        delayDuration
    );

    return { schemaResults, documentResults };
}


// Query operations -----------------------------------------------------------

function currentChat() {
    return state.chats.find(chat => chat.id === state.active);
}

async function askQuestion(question) {
    const chat = currentChat();

    chat.messages.push({
        role: 'user',
        text: question
    });

    $('question').value = '';

    save();
    renderChat();

    try {
        const response = await request('query', {
            query: question
        });

        const text = typeof response === 'string'
            ? response
            : typeof response?.answer === 'string'
                ? response.answer
                : JSON.stringify(response, null, 2);

        chat.messages.push({
            role: 'assistant',
            text
        });

    } catch (error) {
        chat.messages.push({
            role: 'error',
            text: error.message
        });
    }

    save();
    renderChat();
}
