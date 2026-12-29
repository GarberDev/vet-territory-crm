/**
 * Veterinary Territory Web CRM — Google Apps Script Web App Backend (SRS v5.0)
 *
 * Setup Instructions:
 * 1. Open your private Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and Save.
 * 3. Select "setupSheets" in the toolbar dropdown and click Run (authorize once).
 * 4. Open Project Settings (gear icon) -> Script Properties -> Add:
 *      API_TOKEN        = <paste token generated in Onboarding Wizard>
 *      AUTHORIZED_EMAIL = <optional: your Google email for defense-in-depth>
 *      LLM_API_KEY      = <optional: Gemini or OpenAI API key for AI Email proxy>
 *      LLM_PROVIDER     = <optional: "gemini" (default) or "openai">
 *      LLM_MODEL        = <optional: e.g. "gemini-2.5-flash" or "gpt-4o-mini">
 * 5. Click Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone (protected by API_TOKEN)
 * 6. Copy the /exec Web App URL into the CRM Onboarding Wizard.
 */

var SCHEMA = {
  Clinics: [
    'clinic_id',
    'customer_no',
    'ship_to_no',
    'mvso_customer_no',
    'customer_key',
    'nickname',
    'nickname_locked',
    'bill_to_name',
    'ship_to_name',
    'route_group_id',
    'latitude',
    'longitude',
    'geocode_status',
    'address_1',
    'address_2',
    'address_3',
    'city',
    'state',
    'zip_code',
    'phone',
    'fax',
    'billing_address_1',
    'billing_city',
    'billing_state',
    'billing_zip',
    'salesman_1_name',
    'salesman_2_name',
    'status',
    'default_inv_loc',
    'open_date',
    'last_invoice_date',
    'mvso_last_invoice_date',
    'mclub_flag',
    'customer_class_code',
    'customer_class_desc',
    'vectra_customer',
    'proheart_customer',
    'practice_mgmt_software',
    'print_statements',
    'credit_card_surcharge',
    'parent_no',
    'parent_name',
    'lunch_hours',
    'best_visit_days',
    'primary_distributor',
    'pinned_notes',
    'last_visit_date',
    'next_follow_up_date',
    'next_follow_up_note',
    'updated_at'
  ],
  Contacts: [
    'contact_id',
    'clinic_id',
    'full_name',
    'role',
    'is_primary',
    'best_days_times',
    'phone',
    'notes',
    'updated_at'
  ],
  Emails: [
    'email_id',
    'clinic_id',
    'contact_id',
    'email_address',
    'label',
    'contact_person_name',
    'is_primary',
    'include_in_promos',
    'source',
    'updated_at'
  ],
  Notes: [
    'note_id',
    'clinic_id',
    'noted_at',
    'interaction_type',
    'spoken_with',
    'note_body',
    'created_at'
  ],
  RouteGroups: [
    'route_group_id',
    'name',
    'hex_color',
    'sort_order'
  ],
  Schedule: [
    'schedule_date',
    'route_group_id',
    'event_notes',
    'updated_at'
  ],
  Config: [
    'key',
    'value'
  ]
};

var TEXT_COLUMNS = {
  Clinics: [
    'clinic_id', 'customer_no', 'ship_to_no', 'mvso_customer_no',
    'zip_code', 'phone', 'fax', 'billing_zip', 'default_inv_loc',
    'mclub_flag', 'customer_class_code', 'parent_no',
    'open_date', 'last_invoice_date', 'mvso_last_invoice_date',
    'last_visit_date', 'next_follow_up_date'
  ],
  Contacts: ['contact_id', 'clinic_id', 'phone'],
  Emails: ['email_id', 'clinic_id', 'contact_id'],
  Notes: ['note_id', 'clinic_id', 'noted_at', 'created_at'],
  RouteGroups: ['route_group_id', 'hex_color'],
  Schedule: ['schedule_date', 'route_group_id'],
  Config: ['key', 'value']
};

var DEFAULT_ROUTE_GROUPS = [
  ['rg_dark_purple', 'Dark Purple', '#5B21B6', 1],
  ['rg_dark_blue', 'Dark Blue', '#1D4ED8', 2],
  ['rg_dark_green', 'Dark Green', '#15803D', 3],
  ['rg_red', 'Red', '#DC2626', 4],
  ['rg_yellow', 'Yellow', '#CA8A04', 5],
  ['rg_orange', 'Orange', '#EA580C', 6],
  ['rg_light_purple', 'Light Purple', '#A855F7', 7],
  ['rg_turquoise', 'Turquoise', '#0D9488', 8],
  ['rg_pink', 'Pink', '#DB2777', 9],
  ['rg_light_green', 'Light Green', '#65A30D', 10]
];

var DEFAULT_CONFIG = [
  ['erp_data_as_of', ''],
  ['last_import_at', ''],
  ['rep_name', ''],
  ['promo_context', ''],
  ['email_signature', '']
];

var WRITE_ACTIONS = {
  upsert_clinic: true,
  bulk_set_route: true,
  upsert_contact: true,
  delete_contact: true,
  upsert_email: true,
  delete_email: true,
  add_note: true,
  upsert_schedule: true,
  sync_erp_import: true,
  save_config: true,
  upsert_route_group: true
};

/**
 * One-click schema initializer. Run once from the Apps Script toolbar.
 * Creates all 7 required tabs, sets headers, applies plain-text formatting
 * to protect leading zeros, and seeds default RouteGroups & Config rows.
 */
function setupSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tabNames = Object.keys(SCHEMA);

  for (var i = 0; i < tabNames.length; i++) {
    var name = tabNames[i];
    var headers = SCHEMA[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }

    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    } else {
      // Ensure headers match and append any missing columns cleanly
      var existing = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0];
      var mismatch = false;
      for (var c = 0; c < headers.length; c++) {
        if (String(existing[c] || '').trim() !== headers[c]) {
          mismatch = true;
          break;
        }
      }
      if (mismatch && sheet.getLastRow() === 1) {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        sheet.setFrozenRows(1);
        sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      }
    }

    // Apply plain-text formatting (@) to ID/ZIP/Phone columns so leading zeros are never stripped
    var textCols = TEXT_COLUMNS[name] || [];
    var maxRows = Math.max(sheet.getMaxRows(), 200);
    for (var t = 0; t < textCols.length; t++) {
      var colIdx = headers.indexOf(textCols[t]);
      if (colIdx >= 0) {
        sheet.getRange(2, colIdx + 1, maxRows - 1, 1).setNumberFormat('@');
      }
    }
  }

  // Seed default RouteGroups if empty
  var rgSheet = ss.getSheetByName('RouteGroups');
  if (rgSheet.getLastRow() <= 1) {
    rgSheet.getRange(2, 1, DEFAULT_ROUTE_GROUPS.length, 4).setValues(DEFAULT_ROUTE_GROUPS);
  }

  // Seed default Config keys if empty
  var cfgSheet = ss.getSheetByName('Config');
  if (cfgSheet.getLastRow() <= 1) {
    cfgSheet.getRange(2, 1, DEFAULT_CONFIG.length, 2).setValues(DEFAULT_CONFIG);
  }

  // Remove default empty "Sheet1" if it exists and has no data
  var sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && sheet1.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(sheet1);
  }

  return { ok: true, tabs: tabNames };
}

/**
 * Health check for direct browser GET visits.
 */
function doGet() {
  return jsonResponse({
    ok: true,
    service: 'VetTerritory CRM Apps Script API',
    version: '5.0',
    message: 'Use POST with Content-Type: text/plain;charset=utf-8 and JSON body { token, action, payload }.'
  });
}

/**
 * Main POST entrypoint. Accepts text/plain JSON body to avoid CORS preflight.
 */
function doPost(e) {
  var lock = null;
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Missing POST body.' });
    }

    var body = JSON.parse(e.postData.contents);
    var token = String(body.token || '').trim();
    var action = String(body.action || '').trim();
    var payload = body.payload || {};
    var userEmail = String(body.userEmail || '').trim().toLowerCase();

    var props = PropertiesService.getScriptProperties();
    var expectedToken = String(props.getProperty('API_TOKEN') || '').trim();
    if (!expectedToken) {
      return jsonResponse({
        ok: false,
        code: 'TOKEN_NOT_CONFIGURED',
        error: 'API_TOKEN is not configured in Apps Script Project Settings -> Script Properties.'
      });
    }
    if (!token || token !== expectedToken) {
      return jsonResponse({
        ok: false,
        code: 'INVALID_TOKEN',
        error: 'Invalid API_TOKEN. Verify the token matches Script Properties and redeploy if changed.'
      });
    }

    var authorizedEmail = String(props.getProperty('AUTHORIZED_EMAIL') || '').trim().toLowerCase();
    if (authorizedEmail && userEmail && userEmail !== authorizedEmail) {
      return jsonResponse({
        ok: false,
        code: 'UNAUTHORIZED_EMAIL',
        error: 'Signed-in email does not match AUTHORIZED_EMAIL configured in Script Properties.'
      });
    }

    if (WRITE_ACTIONS[action]) {
      lock = LockService.getScriptLock();
      lock.waitLock(10000);
    }

    var result;
    switch (action) {
      case 'bootstrap':
        result = handleBootstrap();
        break;
      case 'upsert_clinic':
        result = handleUpsertClinic(payload);
        break;
      case 'bulk_set_route':
        result = handleBulkSetRoute(payload);
        break;
      case 'upsert_contact':
        result = handleUpsertById('Contacts', 'contact_id', payload);
        break;
      case 'delete_contact':
        result = handleDeleteById('Contacts', 'contact_id', payload.contact_id);
        break;
      case 'upsert_email':
        result = handleUpsertById('Emails', 'email_id', payload);
        break;
      case 'delete_email':
        result = handleDeleteById('Emails', 'email_id', payload.email_id);
        break;
      case 'add_note':
        result = handleAddNote(payload);
        break;
      case 'upsert_schedule':
        result = handleUpsertSchedule(payload);
        break;
      case 'sync_erp_import':
        result = handleSyncErpImport(payload);
        break;
      case 'save_config':
        result = handleSaveConfig(payload);
        break;
      case 'upsert_route_group':
        result = handleUpsertById('RouteGroups', 'route_group_id', payload);
        break;
      case 'generate_ai_email':
        result = handleGenerateAiEmail(payload, props);
        break;
      default:
        return jsonResponse({ ok: false, code: 'UNKNOWN_ACTION', error: 'Unknown action: ' + action });
    }

    return jsonResponse({ ok: true, data: result });
  } catch (err) {
    return jsonResponse({
      ok: false,
      code: 'SERVER_ERROR',
      error: err && err.message ? err.message : String(err)
    });
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        // ignore release error
      }
    }
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ===========================
 * Sheet Read / Write Helpers
 * =========================== */

function getRequiredSheet(tabName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    throw new Error('Missing required tab "' + tabName + '". Run setupSheets() in Apps Script first.');
  }
  return sheet;
}

function readSheetObjects(tabName) {
  var sheet = getRequiredSheet(tabName);
  var headers = SCHEMA[tabName];
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var lastCol = Math.max(sheet.getLastColumn(), headers.length);
  var raw = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  var sheetHeaders = raw[0].map(function (h) { return String(h || '').trim(); });
  var rows = [];

  for (var r = 1; r < raw.length; r++) {
    var rowArr = raw[r];
    var isBlank = true;
    for (var c = 0; c < headers.length; c++) {
      if (rowArr[c] !== '' && rowArr[c] !== null && rowArr[c] !== undefined) {
        isBlank = false;
        break;
      }
    }
    if (isBlank) continue;

    var obj = {};
    for (var h = 0; h < headers.length; h++) {
      var key = headers[h];
      var colIdx = sheetHeaders.indexOf(key);
      var val = colIdx >= 0 ? rowArr[colIdx] : '';
      obj[key] = normalizeOutValue(tabName, key, val);
    }
    rows.push(obj);
  }
  return rows;
}

function writeSheetObjects(tabName, objects) {
  var sheet = getRequiredSheet(tabName);
  var headers = SCHEMA[tabName];
  var textColSet = {};
  var textCols = TEXT_COLUMNS[tabName] || [];
  for (var t = 0; t < textCols.length; t++) {
    textColSet[textCols[t]] = true;
  }

  var rows = objects.map(function (obj) {
    return headers.map(function (key) {
      var v = obj[key];
      if (v === undefined || v === null) return '';
      if (typeof v === 'boolean') return v;
      var s = String(v);
      // Protect leading zeros or phone/ZIP/ID strings from Sheets auto-conversion
      if (textColSet[key] && s !== '') {
        return "'" + s.replace(/^'/, '');
      }
      return v;
    });
  });

  // Clear existing data rows and write in a single batch
  var existingRows = sheet.getLastRow();
  if (existingRows > 1) {
    sheet.getRange(2, 1, existingRows - 1, headers.length).clearContent();
  }
  if (rows.length > 0) {
    var dataRange = sheet.getRange(2, 1, rows.length, headers.length);
    // Ensure plain-text format on protected columns before setting values
    for (var tc = 0; tc < textCols.length; tc++) {
      var colIdx = headers.indexOf(textCols[tc]);
      if (colIdx >= 0) {
        sheet.getRange(2, colIdx + 1, rows.length, 1).setNumberFormat('@');
      }
    }
    dataRange.setValues(rows);
  }
}

function normalizeOutValue(tabName, key, val) {
  if (val === null || val === undefined) return '';
  if (key === 'nickname_locked' || key === 'is_primary' || key === 'include_in_promos') {
    if (typeof val === 'boolean') return val;
    var low = String(val).trim().toLowerCase();
    return low === 'true' || low === '1' || low === 'yes';
  }
  if (key === 'latitude' || key === 'longitude' || key === 'sort_order') {
    if (val === '') return key === 'sort_order' ? 0 : null;
    var num = Number(val);
    return isNaN(num) ? (key === 'sort_order' ? 0 : null) : num;
  }
  if (val instanceof Date) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'UTC', 'yyyy-MM-dd');
  }
  return String(val).replace(/^'/, '');
}

function nowIso() {
  return new Date().toISOString();
}

/* ===========================
 * Action Handlers
 * =========================== */

function handleBootstrap() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var requiredTabs = Object.keys(SCHEMA);
  var presentTabs = [];
  var missingTabs = [];

  for (var i = 0; i < requiredTabs.length; i++) {
    if (ss.getSheetByName(requiredTabs[i])) {
      presentTabs.push(requiredTabs[i]);
    } else {
      missingTabs.push(requiredTabs[i]);
    }
  }

  if (missingTabs.length > 0) {
    return {
      tabsVerified: false,
      presentTabs: presentTabs,
      missingTabs: missingTabs,
      clinics: [],
      contacts: [],
      emails: [],
      notes: [],
      routeGroups: [],
      schedule: [],
      config: {}
    };
  }

  var configRows = readSheetObjects('Config');
  var configMap = {};
  for (var c = 0; c < configRows.length; c++) {
    if (configRows[c].key) {
      configMap[configRows[c].key] = configRows[c].value;
    }
  }

  return {
    tabsVerified: true,
    presentTabs: presentTabs,
    missingTabs: [],
    spreadsheetName: ss.getName(),
    clinics: readSheetObjects('Clinics'),
    contacts: readSheetObjects('Contacts'),
    emails: readSheetObjects('Emails'),
    notes: readSheetObjects('Notes'),
    routeGroups: readSheetObjects('RouteGroups'),
    schedule: readSheetObjects('Schedule'),
    config: configMap
  };
}

function handleUpsertClinic(payload) {
  if (!payload || !payload.clinic_id) {
    throw new Error('clinic_id is required.');
  }
  var clinics = readSheetObjects('Clinics');
  var ts = nowIso();
  var found = false;
  var updatedRecord = null;

  for (var i = 0; i < clinics.length; i++) {
    if (clinics[i].clinic_id === payload.clinic_id) {
      var merged = Object.assign({}, clinics[i], payload, { updated_at: ts });
      clinics[i] = merged;
      updatedRecord = merged;
      found = true;
      break;
    }
  }

  if (!found) {
    updatedRecord = Object.assign({}, payload, { updated_at: ts });
    clinics.push(updatedRecord);
  }

  writeSheetObjects('Clinics', clinics);
  return { clinic: updatedRecord };
}

function handleBulkSetRoute(payload) {
  var clinicIds = payload.clinic_ids || [];
  var routeGroupId = String(payload.route_group_id || '');
  if (!Array.isArray(clinicIds) || clinicIds.length === 0) {
    return { updatedCount: 0 };
  }

  var idSet = {};
  for (var i = 0; i < clinicIds.length; i++) {
    idSet[String(clinicIds[i])] = true;
  }

  var clinics = readSheetObjects('Clinics');
  var ts = nowIso();
  var updatedCount = 0;

  for (var c = 0; c < clinics.length; c++) {
    if (idSet[clinics[c].clinic_id]) {
      clinics[c].route_group_id = routeGroupId;
      clinics[c].updated_at = ts;
      updatedCount++;
    }
  }

  writeSheetObjects('Clinics', clinics);
  return { updatedCount: updatedCount, route_group_id: routeGroupId };
}

function handleUpsertById(tabName, idField, payload) {
  if (!payload || !payload[idField]) {
    throw new Error(idField + ' is required.');
  }
  var rows = readSheetObjects(tabName);
  var ts = nowIso();
  var found = false;
  var saved = null;

  // If setting is_primary=true on Contacts or Emails, unset sibling primaries for the same clinic
  if ((tabName === 'Contacts' || tabName === 'Emails') && payload.is_primary === true && payload.clinic_id) {
    for (var s = 0; s < rows.length; s++) {
      if (rows[s].clinic_id === payload.clinic_id && rows[s][idField] !== payload[idField]) {
        rows[s].is_primary = false;
      }
    }
  }

  for (var i = 0; i < rows.length; i++) {
    if (rows[i][idField] === payload[idField]) {
      saved = Object.assign({}, rows[i], payload);
      if (SCHEMA[tabName].indexOf('updated_at') >= 0) saved.updated_at = ts;
      rows[i] = saved;
      found = true;
      break;
    }
  }

  if (!found) {
    saved = Object.assign({}, payload);
    if (SCHEMA[tabName].indexOf('updated_at') >= 0) saved.updated_at = ts;
    rows.push(saved);
  }

  writeSheetObjects(tabName, rows);
  return { item: saved };
}

function handleDeleteById(tabName, idField, idValue) {
  if (!idValue) {
    throw new Error(idField + ' is required.');
  }
  var rows = readSheetObjects(tabName);
  var next = rows.filter(function (row) {
    return row[idField] !== idValue;
  });
  writeSheetObjects(tabName, next);
  return { deleted: rows.length - next.length };
}

function handleAddNote(payload) {
  if (!payload || !payload.clinic_id || !payload.note_body) {
    throw new Error('clinic_id and note_body are required.');
  }
  var notes = readSheetObjects('Notes');
  var ts = nowIso();
  var noteRecord = {
    note_id: payload.note_id || ('note_' + new Date().getTime() + '_' + Math.floor(Math.random() * 1000)),
    clinic_id: payload.clinic_id,
    noted_at: payload.noted_at || ts.slice(0, 10),
    interaction_type: payload.interaction_type || 'Visit',
    spoken_with: payload.spoken_with || '',
    note_body: payload.note_body,
    created_at: ts
  };
  notes.push(noteRecord);
  writeSheetObjects('Notes', notes);

  // Update clinic.last_visit_date if Visit (or follow-up fields if supplied)
  var isVisit = noteRecord.interaction_type === 'Visit' ||
    noteRecord.interaction_type === 'Lunch & Learn' ||
    noteRecord.interaction_type === 'Vendor Co-Travel';
  var hasFollowUp = Boolean(payload.next_follow_up_date || payload.next_follow_up_note);

  if (isVisit || hasFollowUp) {
    var clinics = readSheetObjects('Clinics');
    for (var i = 0; i < clinics.length; i++) {
      if (clinics[i].clinic_id === payload.clinic_id) {
        if (isVisit) {
          var visitDate = String(noteRecord.noted_at).slice(0, 10);
          if (!clinics[i].last_visit_date || visitDate >= clinics[i].last_visit_date) {
            clinics[i].last_visit_date = visitDate;
          }
        }
        if (payload.next_follow_up_date !== undefined) {
          clinics[i].next_follow_up_date = payload.next_follow_up_date;
        }
        if (payload.next_follow_up_note !== undefined) {
          clinics[i].next_follow_up_note = payload.next_follow_up_note;
        }
        clinics[i].updated_at = ts;
        break;
      }
    }
    writeSheetObjects('Clinics', clinics);
  }

  return { note: noteRecord };
}

function handleUpsertSchedule(payload) {
  if (!payload || !payload.schedule_date) {
    throw new Error('schedule_date is required.');
  }
  var rows = readSheetObjects('Schedule');
  var ts = nowIso();
  var found = false;

  if (!payload.route_group_id && !payload.event_notes) {
    // Clear the scheduled day
    var filtered = rows.filter(function (r) {
      return r.schedule_date !== payload.schedule_date;
    });
    writeSheetObjects('Schedule', filtered);
    return { schedule: null, cleared: true };
  }

  var record = {
    schedule_date: payload.schedule_date,
    route_group_id: payload.route_group_id || '',
    event_notes: payload.event_notes || '',
    updated_at: ts
  };

  for (var i = 0; i < rows.length; i++) {
    if (rows[i].schedule_date === payload.schedule_date) {
      rows[i] = record;
      found = true;
      break;
    }
  }
  if (!found) {
    rows.push(record);
  }

  writeSheetObjects('Schedule', rows);
  return { schedule: record };
}

/**
 * Non-destructive batch ERP import.
 * Updates ERP-owned columns only; preserves locked nicknames, route_group_id,
 * lunch_hours, best_visit_days, primary_distributor, pinned_notes, visit dates,
 * and existing geocoded coordinates unless newly provided.
 */
function handleSyncErpImport(payload) {
  var incomingClinics = payload.clinics || [];
  var incomingEmails = payload.emails || [];
  var erpDataAsOf = payload.erp_data_as_of || '';
  var ts = nowIso();

  var existingClinics = readSheetObjects('Clinics');
  var byId = {};
  for (var i = 0; i < existingClinics.length; i++) {
    byId[existingClinics[i].clinic_id] = existingClinics[i];
  }

  var addedCount = 0;
  var updatedCount = 0;

  var erpOwnedFields = [
    'customer_no', 'ship_to_no', 'mvso_customer_no', 'customer_key',
    'bill_to_name', 'ship_to_name',
    'address_1', 'address_2', 'address_3', 'city', 'state', 'zip_code',
    'phone', 'fax',
    'billing_address_1', 'billing_city', 'billing_state', 'billing_zip',
    'salesman_1_name', 'salesman_2_name', 'status', 'default_inv_loc',
    'open_date', 'last_invoice_date', 'mvso_last_invoice_date',
    'mclub_flag', 'customer_class_code', 'customer_class_desc',
    'vectra_customer', 'proheart_customer',
    'print_statements', 'credit_card_surcharge', 'parent_no', 'parent_name'
  ];

  for (var j = 0; j < incomingClinics.length; j++) {
    var inc = incomingClinics[j];
    if (!inc || !inc.clinic_id) continue;
    var existing = byId[inc.clinic_id];

    if (existing) {
      // Update ERP-owned fields only
      for (var f = 0; f < erpOwnedFields.length; f++) {
        var field = erpOwnedFields[f];
        if (inc[field] !== undefined) {
          existing[field] = inc[field];
        }
      }
      // Update practice_mgmt_software only if user hasn't entered one
      if (!existing.practice_mgmt_software && inc.practice_mgmt_software) {
        existing.practice_mgmt_software = inc.practice_mgmt_software;
      }
      // Update nickname only if not locked by user
      if (!existing.nickname_locked && inc.nickname) {
        existing.nickname = inc.nickname;
      }
      // Update coordinates if newly geocoded
      if ((existing.latitude === null || existing.latitude === '') && inc.latitude !== null && inc.latitude !== undefined && inc.latitude !== '') {
        existing.latitude = inc.latitude;
        existing.longitude = inc.longitude;
        existing.geocode_status = inc.geocode_status || 'ok';
      }
      existing.updated_at = ts;
      updatedCount++;
    } else {
      var fresh = Object.assign({
        route_group_id: '',
        nickname_locked: false,
        latitude: null,
        longitude: null,
        geocode_status: 'pending',
        lunch_hours: '',
        best_visit_days: '',
        primary_distributor: '',
        pinned_notes: '',
        last_visit_date: '',
        next_follow_up_date: '',
        next_follow_up_note: ''
      }, inc, { updated_at: ts });
      existingClinics.push(fresh);
      byId[fresh.clinic_id] = fresh;
      addedCount++;
    }
  }

  writeSheetObjects('Clinics', existingClinics);

  // Merge newly discovered ERP emails without duplicating or overwriting user emails
  var emailsAdded = 0;
  if (incomingEmails.length > 0) {
    var existingEmails = readSheetObjects('Emails');
    var emailKeySet = {};
    for (var e = 0; e < existingEmails.length; e++) {
      var k = String(existingEmails[e].clinic_id) + '|' + String(existingEmails[e].email_address || '').trim().toLowerCase();
      emailKeySet[k] = true;
    }

    for (var ne = 0; ne < incomingEmails.length; ne++) {
      var em = incomingEmails[ne];
      if (!em || !em.clinic_id || !em.email_address) continue;
      var normKey = String(em.clinic_id) + '|' + String(em.email_address).trim().toLowerCase();
      if (!emailKeySet[normKey]) {
        existingEmails.push(Object.assign({
          email_id: em.email_id || ('em_' + new Date().getTime() + '_' + ne),
          contact_id: '',
          contact_person_name: '',
          is_primary: false,
          include_in_promos: em.label !== 'Billing / AP',
          source: 'ERP'
        }, em, { updated_at: ts }));
        emailKeySet[normKey] = true;
        emailsAdded++;
      }
    }
    if (emailsAdded > 0) {
      writeSheetObjects('Emails', existingEmails);
    }
  }

  // Update Config metadata
  var configUpdates = { last_import_at: ts };
  if (erpDataAsOf) configUpdates.erp_data_as_of = erpDataAsOf;
  handleSaveConfig({ entries: configUpdates });

  return {
    addedCount: addedCount,
    updatedCount: updatedCount,
    emailsAdded: emailsAdded,
    erp_data_as_of: erpDataAsOf,
    last_import_at: ts
  };
}

function handleSaveConfig(payload) {
  var entries = payload.entries || payload || {};
  var rows = readSheetObjects('Config');
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].key) map[rows[i].key] = rows[i].value;
  }

  var keys = Object.keys(entries);
  for (var k = 0; k < keys.length; k++) {
    var key = keys[k];
    if (key === 'entries') continue;
    map[key] = entries[key] === null || entries[key] === undefined ? '' : String(entries[key]);
  }

  var out = Object.keys(map).map(function (key) {
    return { key: key, value: map[key] };
  });
  writeSheetObjects('Config', out);
  return { config: map };
}

/**
 * Optional server-side LLM proxy so the user's API key stays inside ScriptProperties
 * and is never exposed in GitHub or browser localStorage.
 */
function handleGenerateAiEmail(payload, props) {
  var apiKey = String(props.getProperty('LLM_API_KEY') || '').trim();
  if (!apiKey) {
    return {
      configured: false,
      error: 'LLM_API_KEY is not set in Apps Script Script Properties.'
    };
  }

  var provider = String(props.getProperty('LLM_PROVIDER') || 'gemini').trim().toLowerCase();
  var model = String(props.getProperty('LLM_MODEL') || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash')).trim();

  var clinicName = payload.clinicNickname || payload.clinicName || 'your clinic';
  var pocName = payload.pocName || 'Team';
  var goal = payload.goal || 'Follow-Up';
  var roughNotes = payload.roughNotes || '';
  var recentNotes = payload.recentNotes || '';
  var promoContext = payload.promoContext || '';
  var signature = payload.signature || '';

  var systemPrompt = [
    'You are an experienced veterinary pharmaceutical & distributor territory sales representative.',
    'Write concise, warm, field-authentic emails to veterinary clinics (practice managers, buyers, DVMs).',
    'Return ONLY valid JSON with keys "subject" and "body". No markdown fences.'
  ].join(' ');

  var userPrompt = [
    'Clinic: ' + clinicName,
    'Recipient: ' + pocName,
    'Goal: ' + goal,
    roughNotes ? ('Rep Rough Notes: ' + roughNotes) : '',
    recentNotes ? ('Recent Clinic Notes:\n' + recentNotes) : '',
    promoContext ? ('Current Promo Context: ' + promoContext) : '',
    signature ? ('Email Signature:\n' + signature) : '',
    'Respond with JSON: {"subject": "...", "body": "..."}'
  ].filter(Boolean).join('\n\n');

  var rawText = '';
  if (provider === 'openai') {
    var openaiUrl = String(props.getProperty('LLM_ENDPOINT') || 'https://api.openai.com/v1/chat/completions');
    var openaiResp = UrlFetchApp.fetch(openaiUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + apiKey },
      payload: JSON.stringify({
        model: model,
        temperature: 0.6,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ]
      }),
      muteHttpExceptions: true
    });
    var openaiJson = JSON.parse(openaiResp.getContentText());
    if (openaiResp.getResponseCode() >= 400) {
      throw new Error((openaiJson.error && openaiJson.error.message) || 'OpenAI API error');
    }
    rawText = openaiJson.choices[0].message.content;
  } else {
    var geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);
    var geminiResp = UrlFetchApp.fetch(geminiUrl, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        contents: [{ parts: [{ text: systemPrompt + '\n\n' + userPrompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.6 }
      }),
      muteHttpExceptions: true
    });
    var geminiJson = JSON.parse(geminiResp.getContentText());
    if (geminiResp.getResponseCode() >= 400) {
      throw new Error((geminiJson.error && geminiJson.error.message) || 'Gemini API error');
    }
    rawText = geminiJson.candidates[0].content.parts[0].text;
  }

  var cleaned = String(rawText || '').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  var parsed = JSON.parse(cleaned);
  return {
    configured: true,
    subject: parsed.subject || ('Following up — ' + clinicName),
    body: parsed.body || cleaned
  };
}
