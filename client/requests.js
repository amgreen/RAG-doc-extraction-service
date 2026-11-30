let uploadDirectory;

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
        id: 'upload-doc',
        title: 'Upload document metadata',
        method: 'POST',
        url: `${BLOB}/upload`,
        fields: [
            { name: 'sourceFile', type: 'text', value: './src/filepath/filename.txt' },
            { name: 'presignedUrl', type: 'text', value: './src/mockBlobStorage/files/' },
        ],
    },
    // {
    //     id: 'upload-browser',
    //     title: 'Upload browser file',
    //     method: 'POST',
    //     url: `${BLOB}/upload-browser`,
    //     encoding: 'multipart',
    //     fields: [
    //         { name: 'file', type: 'file', value: null },
    //     ],
    // },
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


async function selectUploadDirectory() {
    uploadDirectory = await window.showDirectoryPicker({
        mode: 'readwrite'
    });

    updateDropZone();
}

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

async function copyToLocalFolder(file) {
    if (!uploadDirectory) {
        throw new Error('Select an upload directory first');
    }

    const handle = await uploadDirectory.getFileHandle(
        file.name,
        { create: true }
    );

    const writable = await handle.createWritable();

    await writable.write(file);
    await writable.close();

    return `./${uploadDirectory.name}/${file.name}`;
}

async function upload(file) {
    const extension = file.name.split('.').pop().toLowerCase();

    if (!SUPPORTED_EXTENSIONS.includes(extension)) {
        throw new Error('Unsupported file: ' + file.name);
    }

    const localFilepath = await copyToLocalFolder(file);

    const data = await request('upload-doc', {
        sourceFile: localFilepath,
        presignedUrl: BLOB_PATH
    });


    recordUpload(file.name, file.size, data);
}

async function uploadSample(filename, sourceDir = "src/sampleDocuments/document_extraction_sample_txts/") {
    const data = await request('upload-doc', {
        sourceFile: sourceDir + filename,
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

async function batchCreateSchemas() {

    const operations = [];
    const createSchemaOp = { ...REQUESTS.find(x => x.id === "create-schema") };
    const createSchemaPropOp = { ...REQUESTS.find(x => x.id === "create-schema-prop") };

    // Define behavior
    const schemaDefs = [
        { name: 'code', description: 'Source code containing functions, classes, variables, algorithms, and other programming constructs.' },
        { name: 'essay', description: 'A written composition presenting ideas, arguments, analysis, or reflections on a particular topic.' },
        { name: 'product requirements spec', description: 'A specification defining a product’s goals, features, functional requirements, constraints, and acceptance criteria.' },
        { name: 'book', description: 'A written work organized into chapters or sections, containing narrative, educational, or reference content.' },
        { name: 'meeting / conversation', description: 'A transcript or record of a discussion between participants, including dialogue, decisions, action items, and key topics.' },
        { name: 'war plans', description: 'A military planning document outlining strategic objectives, operational tactics, troop movements, resources, and mission execution.' },
        { name: 'sales report', description: 'A business report detailing sales transactions, revenue, performance metrics, trends, and customer or product breakdowns.' },
        { name: 'inventory report', description: 'A report tracking stock quantities, product identifiers, inventory locations, availability, and replenishment needs.' },
        { name: 'purchase orders', description: 'A commercial document specifying goods or services ordered, quantities, prices, suppliers, delivery terms, and payment details.' },
        { name: 'demand forecasting', description: 'An analytical document predicting future demand using historical data, market trends, seasonality, and statistical projections.' },
        { name: 'medical records', description: 'A healthcare document containing patient information, medical history, diagnoses, treatments, medications, test results, and clinical observations.' },
        { name: 'resume', description: 'A professional document detailing work experience, education, skills, qualifications, and achievements.' },
        { name: 'invoice', description: 'A billing document listing products or services, prices, taxes, payment terms, and amounts owed.' },
        { name: 'contract', description: 'A legal agreement defining obligations, rights, terms, conditions, and responsibilities between parties.' },
        { name: 'legal document', description: 'A document containing legal arguments, filings, policies, notices, or regulatory information.' },
        { name: 'financial statement', description: 'A report detailing financial performance, assets, liabilities, income, expenses, and cash flows.' },
        { name: 'research paper', description: 'An academic or scientific document presenting hypotheses, methodologies, findings, analysis, and references.' },
        { name: 'technical documentation', description: 'A document describing software, hardware, APIs, architecture, configuration, or implementation details.' },
        { name: 'user manual', description: 'An instructional document explaining how to install, operate, maintain, or troubleshoot a product or system.' },
        { name: 'blueprint', description: 'A technical drawing or specification describing physical structures, components, dimensions, and construction details.' },
        { name: 'presentation', description: 'A collection of slides communicating information, proposals, findings, or ideas through text and visuals.' },
        { name: 'email', description: 'Written electronic correspondence containing messages, participants, timestamps, and attachments.' },
        { name: 'news article', description: 'A journalistic document reporting events, developments, interviews, and factual information.' },
        { name: 'marketing material', description: 'Promotional content describing products, services, campaigns, audiences, and value propositions.' },
        { name: 'business proposal', description: 'A document proposing a project, partnership, service, or investment with objectives, costs, and expected outcomes.' },
        { name: 'project plan', description: 'A document defining project objectives, milestones, tasks, timelines, resources, and responsibilities.' },
        { name: 'policy / procedure', description: 'A document defining organizational rules, operational processes, compliance requirements, or standard procedures.' },
        { name: 'survey', description: 'A questionnaire or collection of responses used to gather opinions, feedback, or research data.' },
        { name: 'dataset', description: 'Structured information organized into records, fields, tables, or observations for analysis and processing.' },
        { name: 'receipt', description: 'A transaction record documenting purchased items, payments, dates, merchants, and totals.' },
        { name: 'shipping document', description: 'A logistics document detailing shipments, carriers, tracking information, destinations, and delivery details.' },
        { name: 'educational material', description: 'A learning resource containing lessons, explanations, exercises, assessments, or instructional content.' }
    ]
    for (const schemaDef of schemaDefs) {
        const newSchema = { ...createSchemaOp };
        newSchema.fields = [
            { name: 'docType', type: 'text', value: schemaDef.name },
            { name: 'description', type: 'text', value: schemaDef.description },
        ];
        operations.push(newSchema);
    }

    const schemaPropDefs = [
        // meeting / conversation
        { schemaType: 'meeting / conversation', name: 'talkers', description: 'A list of people who spoke, each with a participation score of low/medium/high.' },
        { schemaType: 'meeting / conversation', name: 'summary', description: 'A concise summary of the main topics discussed.' },
        { schemaType: 'meeting / conversation', name: 'decisions', description: 'A list of decisions reached during the meeting.' },
        { schemaType: 'meeting / conversation', name: 'action_items', description: 'A list of assigned tasks, including the responsible person and deadline if mentioned.' },
        { schemaType: 'meeting / conversation', name: 'disagreements', description: 'A list of disagreements or unresolved debates between participants.' },

        // code
        { schemaType: 'code', name: 'functions', description: 'A list of functions, including their names, parameters, and purposes.' },
        { schemaType: 'code', name: 'dependencies', description: 'A list of external libraries, packages, and modules used.' },
        { schemaType: 'code', name: 'complexity', description: 'An assessment of the code’s time and space complexity where applicable.' },
        { schemaType: 'code', name: 'bugs', description: 'Potential bugs, edge cases, or logical errors in the code.' },

        // essay
        { schemaType: 'essay', name: 'thesis', description: 'The central argument or main idea of the essay.' },
        { schemaType: 'essay', name: 'supporting_arguments', description: 'A list of arguments and evidence supporting the thesis.' },
        { schemaType: 'essay', name: 'tone', description: 'The overall writing tone, such as formal, persuasive, or analytical.' },

        // product requirements spec
        { schemaType: 'product requirements spec', name: 'features', description: 'A list of proposed product features and their intended functionality.' },
        { schemaType: 'product requirements spec', name: 'requirements', description: 'A list of functional and nonfunctional requirements.' },
        { schemaType: 'product requirements spec', name: 'acceptance_criteria', description: 'Conditions that must be met for the product or feature to be considered complete.' },
        { schemaType: 'product requirements spec', name: 'constraints', description: 'Technical, business, or operational limitations affecting implementation.' },

        // book
        { schemaType: 'book', name: 'characters', description: 'A list of major characters and their roles or relationships.' },
        { schemaType: 'book', name: 'themes', description: 'The major themes and recurring ideas explored throughout the book.' },
        { schemaType: 'book', name: 'chapter_summaries', description: 'A summary of each chapter and its important events or concepts.' },

        // war plans
        { schemaType: 'war plans', name: 'objectives', description: 'The stated strategic and operational objectives of the plan.' },
        { schemaType: 'war plans', name: 'units', description: 'Military units, personnel, or formations mentioned in the document.' },
        { schemaType: 'war plans', name: 'timeline', description: 'The sequence of planned operations and associated dates or times.' },
        { schemaType: 'war plans', name: 'resources', description: 'Equipment, supplies, personnel, and logistical resources identified in the plan.' },

        // sales report
        { schemaType: 'sales report', name: 'total_revenue', description: 'The total revenue reported for the period, including currency.' },
        { schemaType: 'sales report', name: 'top_products', description: 'The highest-performing products ranked by sales or revenue.' },
        { schemaType: 'sales report', name: 'sales_trends', description: 'Notable increases, decreases, and patterns in sales performance.' },

        // inventory report
        { schemaType: 'inventory report', name: 'stock_levels', description: 'A list of products and their available inventory quantities.' },
        { schemaType: 'inventory report', name: 'low_stock_items', description: 'Products whose stock levels are below stated reorder thresholds.' },
        { schemaType: 'inventory report', name: 'warehouse_locations', description: 'Storage locations associated with inventory items.' },

        // purchase orders
        { schemaType: 'purchase orders', name: 'supplier', description: 'The name and contact details of the supplier.' },
        { schemaType: 'purchase orders', name: 'line_items', description: 'A list of ordered products, quantities, unit prices, and totals.' },
        { schemaType: 'purchase orders', name: 'delivery_date', description: 'The requested or confirmed delivery date.' },
        { schemaType: 'purchase orders', name: 'order_total', description: 'The total monetary value of the purchase order.' },

        // demand forecasting
        { schemaType: 'demand forecasting', name: 'forecasted_demand', description: 'Predicted demand quantities by product and time period.' },
        { schemaType: 'demand forecasting', name: 'forecast_method', description: 'The methodology or model used to generate the forecast.' },
        { schemaType: 'demand forecasting', name: 'seasonality', description: 'Recurring seasonal patterns influencing predicted demand.' },

        // medical records
        { schemaType: 'medical records', name: 'diagnoses', description: 'Diagnoses and medical conditions explicitly documented in the record.' },
        { schemaType: 'medical records', name: 'medications', description: 'Prescribed medications, dosages, and frequencies.' },
        { schemaType: 'medical records', name: 'test_results', description: 'Recorded laboratory results, measurements, and reference ranges.' },
        { schemaType: 'medical records', name: 'treatment_plan', description: 'Documented treatments, follow-up instructions, and care recommendations.' },

        // resume
        { schemaType: 'resume', name: 'skills', description: 'A list of technical and professional skills.' },
        { schemaType: 'resume', name: 'work_experience', description: 'Previous employers, job titles, dates, and responsibilities.' },
        { schemaType: 'resume', name: 'education', description: 'Degrees, institutions, certifications, and relevant qualifications.' },

        // invoice
        { schemaType: 'invoice', name: 'invoice_number', description: 'The unique invoice identifier.' },
        { schemaType: 'invoice', name: 'vendor', description: 'The business or individual issuing the invoice.' },
        { schemaType: 'invoice', name: 'amount_due', description: 'The outstanding amount owed, including currency.' },
        { schemaType: 'invoice', name: 'due_date', description: 'The payment due date.' },

        // contract
        { schemaType: 'contract', name: 'parties', description: 'The parties entering into the agreement.' },
        { schemaType: 'contract', name: 'obligations', description: 'The responsibilities and commitments of each party.' },
        { schemaType: 'contract', name: 'termination', description: 'Conditions under which the agreement may be terminated.' },
        { schemaType: 'contract', name: 'effective_date', description: 'The date the agreement becomes effective.' },

        // legal document
        { schemaType: 'legal document', name: 'legal_entities', description: 'People, organizations, courts, or agencies named in the document.' },
        { schemaType: 'legal document', name: 'legal_claims', description: 'Claims, allegations, or legal positions explicitly stated.' },
        { schemaType: 'legal document', name: 'citations', description: 'References to laws, regulations, statutes, or judicial decisions.' },

        // financial statement
        { schemaType: 'financial statement', name: 'revenue', description: 'Total reported revenue for the financial period.' },
        { schemaType: 'financial statement', name: 'expenses', description: 'Reported operating and nonoperating expenses.' },
        { schemaType: 'financial statement', name: 'net_income', description: 'Reported net profit or loss.' },
        { schemaType: 'financial statement', name: 'assets_liabilities', description: 'Major assets, liabilities, and equity balances.' },

        // research paper
        { schemaType: 'research paper', name: 'research_question', description: 'The primary research question or hypothesis.' },
        { schemaType: 'research paper', name: 'methodology', description: 'Research methods, experiments, and data collection procedures.' },
        { schemaType: 'research paper', name: 'findings', description: 'Principal findings and supporting evidence.' },
        { schemaType: 'research paper', name: 'limitations', description: 'Limitations acknowledged by the researchers.' },

        // technical documentation
        { schemaType: 'technical documentation', name: 'components', description: 'The major system components and their responsibilities.' },
        { schemaType: 'technical documentation', name: 'api_endpoints', description: 'Documented API endpoints, methods, parameters, and responses.' },
        { schemaType: 'technical documentation', name: 'configuration', description: 'Configuration settings, environment variables, and defaults.' },
        { schemaType: 'technical documentation', name: 'dependencies', description: 'External services, libraries, and infrastructure dependencies.' },

        // user manual
        { schemaType: 'user manual', name: 'setup_steps', description: 'Instructions for installing or configuring the product.' },
        { schemaType: 'user manual', name: 'operating_instructions', description: 'Steps for using the product and its features.' },
        { schemaType: 'user manual', name: 'troubleshooting', description: 'Common problems, error messages, and recommended solutions.' },

        // blueprint
        { schemaType: 'blueprint', name: 'components', description: 'Identified physical components, assemblies, and their functions.' },
        { schemaType: 'blueprint', name: 'dimensions', description: 'Measurements, units, tolerances, and dimensional specifications.' },
        { schemaType: 'blueprint', name: 'materials', description: 'Materials and manufacturing specifications identified in the drawing.' },

        // presentation
        { schemaType: 'presentation', name: 'key_messages', description: 'The main ideas and conclusions communicated by the presentation.' },
        { schemaType: 'presentation', name: 'slide_summaries', description: 'A brief summary of each slide.' },
        { schemaType: 'presentation', name: 'recommendations', description: 'Recommendations or proposed actions presented.' },

        // email
        { schemaType: 'email', name: 'sender', description: 'The sender’s name and email address.' },
        { schemaType: 'email', name: 'recipients', description: 'The intended recipients and their email addresses.' },
        { schemaType: 'email', name: 'requests', description: 'Requests or actions expected from recipients.' },
        { schemaType: 'email', name: 'deadlines', description: 'Dates or deadlines mentioned in the correspondence.' },

        // news article
        { schemaType: 'news article', name: 'headline', description: 'The headline or title of the article.' },
        { schemaType: 'news article', name: 'key_events', description: 'The main events described, including dates and locations.' },
        { schemaType: 'news article', name: 'sources', description: 'People, organizations, and publications cited as sources.' },

        // marketing material
        { schemaType: 'marketing material', name: 'target_audience', description: 'The intended customer demographic or audience.' },
        { schemaType: 'marketing material', name: 'value_proposition', description: 'The main benefits and differentiators being promoted.' },
        { schemaType: 'marketing material', name: 'calls_to_action', description: 'Actions the material encourages readers to take.' },

        // business proposal
        { schemaType: 'business proposal', name: 'proposed_solution', description: 'The proposed product, service, project, or partnership.' },
        { schemaType: 'business proposal', name: 'budget', description: 'Estimated costs, pricing, and financial requirements.' },
        { schemaType: 'business proposal', name: 'expected_benefits', description: 'Anticipated outcomes, benefits, and return on investment.' },

        // project plan
        { schemaType: 'project plan', name: 'milestones', description: 'Project milestones and their target completion dates.' },
        { schemaType: 'project plan', name: 'deliverables', description: 'Expected outputs and work products.' },
        { schemaType: 'project plan', name: 'risks', description: 'Identified risks, dependencies, and mitigation strategies.' },
        { schemaType: 'project plan', name: 'owners', description: 'Individuals or teams responsible for project activities.' },

        // policy / procedure
        { schemaType: 'policy / procedure', name: 'rules', description: 'The policies, requirements, and restrictions established by the document.' },
        { schemaType: 'policy / procedure', name: 'procedures', description: 'Step-by-step processes that must be followed.' },
        { schemaType: 'policy / procedure', name: 'responsible_parties', description: 'Roles or departments responsible for compliance and execution.' },

        // survey
        { schemaType: 'survey', name: 'questions', description: 'The questions asked in the survey.' },
        { schemaType: 'survey', name: 'responses', description: 'Recorded answers and response distributions.' },
        { schemaType: 'survey', name: 'insights', description: 'Notable patterns, trends, and findings from the responses.' },

        // dataset
        { schemaType: 'dataset', name: 'columns', description: 'Field names, data types, and descriptions of each column.' },
        { schemaType: 'dataset', name: 'row_count', description: 'The number of records in the dataset.' },
        { schemaType: 'dataset', name: 'data_quality', description: 'Missing values, duplicates, inconsistencies, and other quality issues.' },

        // receipt
        { schemaType: 'receipt', name: 'merchant', description: 'The merchant or business that issued the receipt.' },
        { schemaType: 'receipt', name: 'items', description: 'Purchased items, quantities, and prices.' },
        { schemaType: 'receipt', name: 'total', description: 'The total amount paid, including taxes and fees.' },

        // shipping document
        { schemaType: 'shipping document', name: 'tracking_number', description: 'The shipment tracking identifier.' },
        { schemaType: 'shipping document', name: 'origin_destination', description: 'The shipment origin and destination addresses.' },
        { schemaType: 'shipping document', name: 'carrier', description: 'The company responsible for transporting the shipment.' },
        { schemaType: 'shipping document', name: 'delivery_status', description: 'The documented shipment status and expected delivery date.' },

        // educational material
        { schemaType: 'educational material', name: 'learning_objectives', description: 'The knowledge or skills learners are expected to acquire.' },
        { schemaType: 'educational material', name: 'key_concepts', description: 'The central concepts, definitions, and explanations taught.' },
        { schemaType: 'educational material', name: 'exercises', description: 'Practice questions, assignments, and assessment activities.' }
    ]
    for (const schemaPropDef of schemaPropDefs) {
        const newSchemaProp = { ...createSchemaPropOp };
        newSchemaProp.url = `http://localhost:3000/schemas/${encodeURIComponent(schemaPropDef.schemaType)}`;
        newSchemaProp.fields = [
            { name: 'propertyName', type: 'text', value: schemaPropDef.name },
            { name: 'propertyDescription', type: 'text', value: schemaPropDef.description },
        ];
        operations.push(newSchemaProp);
    }

    await doOperations(operations);

    log(`Batch Schema Requests DONE.`);

}

function listFiles(input) {
    const paths = [...input.files].map(f => f.webkitRelativePath);
    console.log(paths);
    return paths;
}

// async function batchUploadDocuments() {

//     const operations = [];
//     const uploadDocOp = { ...REQUESTS.find(x => x.id === "upload-doc") };

//     // Define behavior
//     const docDefs = listFiles(document.getElementById('files'));

//     for (const filename of docDefs) {
//         const newDocOp = { ...uploadDocOp };
//         newDocOp.fields = [
//             { name: 'sourceFile', type: 'text', value: './src/sampleDocuments/' + filename },
//             { name: 'presignedUrl', type: 'text', value: './src/mockBlobStorage/files/' },
//         ];
//         operations.push(newDocOp);
//     }

//     await doOperations(operations, 300);

//     log(`Batch Upload Requests DONE.`);

// }

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));


// Definitions: [{ name, description, properties: [{ name, description }] }]
// Skip schemas/properties already present in local state.
async function batchCreateSchemasOLD(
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
        ...requestConfig('upload-doc', {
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
            ...requestConfig('upload-doc', {
                sourceFile: SAMPLE_PATH + file.name,
                presignedUrl: BLOB_PATH
            }),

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
