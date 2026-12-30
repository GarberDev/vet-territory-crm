import * as XLSX from 'xlsx';
import { Clinic, ClinicEmail } from '../types';
import { formatPhone, formatZip, generateSmartNickname, makeId } from './formatters';

export interface ErpParseSummary {
  erpDataAsOf: string;
  rawRowCount: number;
  clinics: Clinic[];
  emails: ClinicEmail[];
  stats: {
    totalClinics: number;
    newClinics: number;
    updatedClinics: number;
    mvsoLinked: number;
    corporateConsolidated: number;
    shipToOnlyCount: number;
    needsGeocoding: number;
  };
}

interface RawErpRow {
  salesman1Name: string;
  salesman2Name: string;
  status: string;
  defaultInvLoc: string;
  openDate: string;
  lastInvoiceDate: string;
  customerKey: string;
  customerNo: string;
  billToName: string;
  shipToNo: string;
  shipToName: string;
  address1: string;
  address2: string;
  address3: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  fax: string;
  email: string;
  mclubFlag: string;
  customerClassCode: string;
  customerClassDesc: string;
  vectraCustomer: string;
  proheartCustomer: string;
  practiceMgmtSoftware: string;
  printStatements: string;
  creditCardSurcharge: string;
  parentNo: string;
  parentName: string;
}

function cellText(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(val).replace(/^'/, '').trim();
}

function normalizeDateCell(val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = String(val).trim();
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
  if (us) {
    let yr = Number(us[3]);
    if (yr < 100) yr += 2000;
    return `${yr}-${String(Number(us[1])).padStart(2, '0')}-${String(Number(us[2])).padStart(2, '0')}`;
  }
  return s;
}

function normalizeCustomerNo(val: unknown): string {
  const s = cellText(val);
  if (!s) return '';
  // Preserve 7-digit leading zeros if numeric export stripped them (typical ERP IDs are 7 chars)
  if (/^\d{1,6}$/.test(s)) {
    return s.padStart(7, '0');
  }
  return s;
}

function normalizeShipToNo(val: unknown): string {
  const s = cellText(val);
  if (!s) return '';
  return s;
}

function normalizeBoolYN(val: unknown): string {
  const s = cellText(val).toUpperCase();
  if (s === 'Y' || s === 'YES' || s === 'TRUE' || s === '1') return 'Y';
  if (s === 'N' || s === 'NO' || s === 'FALSE' || s === '0') return 'N';
  return s;
}

function splitEmails(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[;,\s]+/)
    .map((e) => e.trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
}

/**
 * Parses the Bill-To/Ship-To Customer List (.xlsx) according to SRS v5.0 §2:
 * - Extracts "Data as of: [Date]" from Rows 1-5 (prefers Row 2).
 * - Dynamically locates the header row where Col A === "Salesman 1 Name" (typically Row 6).
 * - Maps all 30 columns preserving leading zeros as text.
 * - Consolidates Bill-To + Ship-To by Customer No. to prevent wrong-state corporate AP pins.
 * - Links MVSO Online Store accounts (Class 84 / 4XXXXXX matching 0XXXXXX) onto parent clinic.
 * - Merges non-destructively against existing clinics (preserving locked nicknames, routes, coords, notes).
 */
export async function parseErpWorkbook(
  file: File,
  existingClinics: Clinic[] = []
): Promise<ErpParseSummary> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', raw: false, cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded Excel workbook contains no sheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  // Use formatted text matrix (raw: false) so Excel's leading zeros stay intact
  const matrix: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: false,
    defval: '',
    blankrows: false,
  });

  if (matrix.length < 2) {
    throw new Error('The spreadsheet appears empty.');
  }

  // 1. Extract "Data as of: [Date]" from Rows 1–5 (prefer Row 2)
  let erpDataAsOf = '';
  for (let r = 0; r < Math.min(6, matrix.length); r++) {
    const rowText = (matrix[r] || []).map((c) => cellText(c)).join(' ');
    const match = /Data\s+as\s+of\s*:\s*([A-Za-z0-9,\-\/\s]+?)(?:\s{2,}|$)/i.exec(rowText);
    if (match && match[1].trim()) {
      erpDataAsOf = match[1].trim();
      break;
    }
  }

  // 2. Dynamically locate Canonical Header Row where Column A equals "Salesman 1 Name"
  let headerRowIdx = -1;
  for (let r = 0; r < Math.min(15, matrix.length); r++) {
    const colA = cellText(matrix[r]?.[0]).toLowerCase();
    if (colA === 'salesman 1 name' || colA === 'salesman 1') {
      headerRowIdx = r;
      break;
    }
  }
  if (headerRowIdx === -1) {
    throw new Error(
      'Could not find the header row where Column A equals "Salesman 1 Name". Please upload the Bill-To/Ship-To Customer List (.xlsx) Cognos Import file.'
    );
  }

  const rawRows: RawErpRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length < 8) continue;
    const customerNo = normalizeCustomerNo(row[7]);
    const billToName = cellText(row[8]);
    const shipToName = cellText(row[10]);
    if (!customerNo && !billToName && !shipToName) continue;

    rawRows.push({
      salesman1Name: cellText(row[0]),
      salesman2Name: cellText(row[1]),
      status: cellText(row[2]) || 'A',
      defaultInvLoc: cellText(row[3]),
      openDate: normalizeDateCell(row[4]),
      lastInvoiceDate: normalizeDateCell(row[5]),
      customerKey: cellText(row[6]),
      customerNo,
      billToName,
      shipToNo: normalizeShipToNo(row[9]),
      shipToName,
      address1: cellText(row[11]),
      address2: cellText(row[12]),
      address3: cellText(row[13]),
      city: cellText(row[14]),
      state: cellText(row[15]).toUpperCase(),
      zipCode: formatZip(cellText(row[16])),
      phone: formatPhone(cellText(row[17])),
      fax: formatPhone(cellText(row[18])),
      email: cellText(row[19]),
      mclubFlag: cellText(row[20]),
      customerClassCode: cellText(row[21]),
      customerClassDesc: cellText(row[22]),
      vectraCustomer: normalizeBoolYN(row[23]),
      proheartCustomer: normalizeBoolYN(row[24]),
      practiceMgmtSoftware: cellText(row[25]),
      printStatements: normalizeBoolYN(row[26]),
      creditCardSurcharge: normalizeBoolYN(row[27]),
      parentNo: cellText(row[28]),
      parentName: cellText(row[29]),
    });
  }

  if (rawRows.length === 0) {
    throw new Error('No customer rows were found beneath the header row.');
  }

  // 3. Separate MVSO Online Store rows (Class 84 or 7-digit 4XXXXXX) vs standard accounts
  const standardByCust = new Map<string, { billTo?: RawErpRow; shipTos: RawErpRow[] }>();
  const mvsoRows: RawErpRow[] = [];

  for (const row of rawRows) {
    const isMvso =
      row.customerClassCode === '84' ||
      row.customerClassDesc.toUpperCase().includes('MVSO') ||
      /^4\d{6}$/.test(row.customerNo);

    if (isMvso) {
      mvsoRows.push(row);
      continue;
    }

    const bucket = standardByCust.get(row.customerNo) || { shipTos: [] };
    const keyLower = row.customerKey.toLowerCase();
    if (keyLower.includes('ship')) {
      bucket.shipTos.push(row);
    } else if (keyLower.includes('bill')) {
      bucket.billTo = row;
    } else if (row.shipToNo && row.shipToNo !== '0000' && row.shipToNo !== '0') {
      bucket.shipTos.push(row);
    } else {
      bucket.billTo = row;
    }
    standardByCust.set(row.customerNo, bucket);
  }

  // Map existing clinics for non-destructive merge
  const existingById = new Map<string, Clinic>();
  for (const c of existingClinics) {
    existingById.set(c.clinic_id, c);
  }

  const consolidatedClinics: Clinic[] = [];
  const seededEmails: ClinicEmail[] = [];
  const clinicByCustomerNo = new Map<string, Clinic[]>();

  let corporateConsolidated = 0;
  let shipToOnlyCount = 0;
  let mvsoLinked = 0;
  const now = new Date().toISOString();

  const buildClinicRecord = (
    primaryRow: RawErpRow,
    billToRow: RawErpRow | undefined,
    clinicId: string,
    isCorporateConsolidated: boolean
  ): Clinic => {
    const existing = existingById.get(clinicId);
    const autoNickname = generateSmartNickname(
      primaryRow.shipToName || billToRow?.shipToName || '',
      billToRow?.billToName || primaryRow.billToName || '',
      primaryRow.address2 || billToRow?.address2 || ''
    );

    const addressChanged =
      existing &&
      (existing.address_1 !== primaryRow.address1 ||
        existing.city !== primaryRow.city ||
        existing.state !== primaryRow.state ||
        existing.zip_code !== primaryRow.zipCode);

    const clinic: Clinic = {
      clinic_id: clinicId,
      customer_no: primaryRow.customerNo || billToRow?.customerNo || '',
      ship_to_no: primaryRow.shipToNo || '',
      mvso_customer_no: existing?.mvso_customer_no || '',
      customer_key: primaryRow.customerKey || (primaryRow.shipToNo ? 'Ship-To' : 'Bill-To'),
      nickname: existing?.nickname_locked ? existing.nickname : autoNickname,
      nickname_locked: existing?.nickname_locked || false,
      bill_to_name: billToRow?.billToName || primaryRow.billToName || '',
      ship_to_name: primaryRow.shipToName || billToRow?.shipToName || '',
      route_group_id: existing?.route_group_id || '',
      latitude: addressChanged ? null : (existing?.latitude ?? null),
      longitude: addressChanged ? null : (existing?.longitude ?? null),
      geocode_status: addressChanged ? 'pending' : (existing?.geocode_status || (existing?.latitude != null ? 'ok' : 'pending')),
      address_1: primaryRow.address1 || billToRow?.address1 || '',
      address_2: primaryRow.address2 || billToRow?.address2 || '',
      address_3: primaryRow.address3 || billToRow?.address3 || '',
      city: primaryRow.city || billToRow?.city || '',
      state: primaryRow.state || billToRow?.state || '',
      zip_code: primaryRow.zipCode || billToRow?.zipCode || '',
      phone: primaryRow.phone || billToRow?.phone || '',
      fax: primaryRow.fax || billToRow?.fax || '',
      billing_address_1: billToRow?.address1 || '',
      billing_city: billToRow?.city || '',
      billing_state: billToRow?.state || '',
      billing_zip: billToRow?.zipCode || '',
      salesman_1_name: primaryRow.salesman1Name || billToRow?.salesman1Name || '',
      salesman_2_name: primaryRow.salesman2Name || billToRow?.salesman2Name || '',
      status: primaryRow.status || billToRow?.status || 'A',
      default_inv_loc: primaryRow.defaultInvLoc || billToRow?.defaultInvLoc || '',
      open_date: primaryRow.openDate || billToRow?.openDate || '',
      last_invoice_date: primaryRow.lastInvoiceDate || billToRow?.lastInvoiceDate || '',
      mvso_last_invoice_date: existing?.mvso_last_invoice_date || '',
      mclub_flag: primaryRow.mclubFlag || billToRow?.mclubFlag || '',
      customer_class_code: primaryRow.customerClassCode || billToRow?.customerClassCode || '',
      customer_class_desc: primaryRow.customerClassDesc || billToRow?.customerClassDesc || '',
      vectra_customer: primaryRow.vectraCustomer || billToRow?.vectraCustomer || 'N',
      proheart_customer: primaryRow.proheartCustomer || billToRow?.proheartCustomer || 'N',
      practice_mgmt_software: existing?.practice_mgmt_software || primaryRow.practiceMgmtSoftware || billToRow?.practiceMgmtSoftware || '',
      print_statements: primaryRow.printStatements || billToRow?.printStatements || 'N',
      credit_card_surcharge: primaryRow.creditCardSurcharge || billToRow?.creditCardSurcharge || 'N',
      parent_no: primaryRow.parentNo || billToRow?.parentNo || '',
      parent_name: primaryRow.parentName || billToRow?.parentName || '',
      lunch_hours: existing?.lunch_hours || '',
      best_visit_days: existing?.best_visit_days || '',
      primary_distributor: existing?.primary_distributor || '',
      pinned_notes: existing?.pinned_notes || '',
      last_visit_date: existing?.last_visit_date || '',
      next_follow_up_date: existing?.next_follow_up_date || '',
      next_follow_up_note: existing?.next_follow_up_note || '',
      updated_at: now,
    };

    // Seed emails from primary physical clinic row
    const seenEmailSet = new Set<string>();
    for (const addr of splitEmails(primaryRow.email)) {
      const lower = addr.toLowerCase();
      if (seenEmailSet.has(lower)) continue;
      seenEmailSet.add(lower);
      const isCorpAp = !primaryRow.shipToNo && Boolean(clinic.parent_name) && /ap|billing|acct|invoice/i.test(lower);
      seededEmails.push({
        email_id: makeId('em'),
        clinic_id: clinicId,
        contact_id: '',
        email_address: addr,
        label: isCorpAp ? 'Billing / AP' : 'Primary Cognos',
        contact_person_name: '',
        is_primary: !isCorpAp,
        include_in_promos: !isCorpAp,
        source: 'Cognos Import',
        updated_at: now,
      });
    }

    // Seed separate Bill-To email if corporate consolidated
    if (isCorporateConsolidated && billToRow && billToRow.email) {
      for (const addr of splitEmails(billToRow.email)) {
        const lower = addr.toLowerCase();
        if (seenEmailSet.has(lower)) continue;
        seenEmailSet.add(lower);
        const differentState = billToRow.state && primaryRow.state && billToRow.state !== primaryRow.state;
        const label = differentState || clinic.parent_name ? 'Billing / AP' : 'Primary Cognos';
        seededEmails.push({
          email_id: makeId('em'),
          clinic_id: clinicId,
          contact_id: '',
          email_address: addr,
          label,
          contact_person_name: '',
          is_primary: seenEmailSet.size === 1 && label !== 'Billing / AP',
          include_in_promos: label !== 'Billing / AP',
          source: 'Cognos Import',
          updated_at: now,
        });
      }
    }

    return clinic;
  };

  // 4. Consolidate each Customer No.
  for (const [custNo, bucket] of standardByCust.entries()) {
    const billTo = bucket.billTo;
    const shipTos = bucket.shipTos;

    if (shipTos.length > 0) {
      if (!billTo) shipToOnlyCount += shipTos.length;
      if (billTo) corporateConsolidated += shipTos.length;

      const created: Clinic[] = [];
      for (const st of shipTos) {
        const shipKey = st.shipToNo || String(created.length + 1).padStart(4, '0');
        const clinicId = `${custNo}-${shipKey}`;
        const clinic = buildClinicRecord(st, billTo, clinicId, Boolean(billTo));
        consolidatedClinics.push(clinic);
        created.push(clinic);
      }
      clinicByCustomerNo.set(custNo, created);
    } else if (billTo) {
      const clinicId = `${custNo}-MAIN`;
      const clinic = buildClinicRecord(billTo, billTo, clinicId, false);
      consolidatedClinics.push(clinic);
      clinicByCustomerNo.set(custNo, [clinic]);
    }
  }

  // 5. Link MVSO Online Store accounts (4XXXXXX -> 0XXXXXX) onto parent clinic
  for (const mvso of mvsoRows) {
    let matchedClinics: Clinic[] | undefined;
    if (/^4\d{6}$/.test(mvso.customerNo)) {
      const parentCustNo = '0' + mvso.customerNo.slice(1);
      matchedClinics = clinicByCustomerNo.get(parentCustNo);
    }

    if (matchedClinics && matchedClinics.length > 0) {
      mvsoLinked++;
      for (const target of matchedClinics) {
        target.mvso_customer_no = mvso.customerNo;
        if (mvso.lastInvoiceDate) {
          target.mvso_last_invoice_date = mvso.lastInvoiceDate;
        }
        for (const addr of splitEmails(mvso.email)) {
          seededEmails.push({
            email_id: makeId('em'),
            clinic_id: target.clinic_id,
            contact_id: '',
            email_address: addr,
            label: 'MVSO',
            contact_person_name: '',
            is_primary: false,
            include_in_promos: true,
            source: 'Cognos Import (MVSO)',
            updated_at: now,
          });
        }
      }
    } else {
      // Standalone MVSO account with no matching 0XXXXXX clinic
      const clinicId = `${mvso.customerNo}-MVSO`;
      const clinic = buildClinicRecord(mvso, mvso, clinicId, false);
      clinic.mvso_customer_no = mvso.customerNo;
      clinic.mvso_last_invoice_date = mvso.lastInvoiceDate;
      consolidatedClinics.push(clinic);
    }
  }

  let newClinics = 0;
  let updatedClinics = 0;
  let needsGeocoding = 0;

  for (const c of consolidatedClinics) {
    if (existingById.has(c.clinic_id)) {
      updatedClinics++;
    } else {
      newClinics++;
    }
    if (c.latitude == null || c.longitude == null) {
      needsGeocoding++;
    }
  }

  return {
    erpDataAsOf: erpDataAsOf || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    rawRowCount: rawRows.length,
    clinics: consolidatedClinics,
    emails: seededEmails,
    stats: {
      totalClinics: consolidatedClinics.length,
      newClinics,
      updatedClinics,
      mvsoLinked,
      corporateConsolidated,
      shipToOnlyCount,
      needsGeocoding,
    },
  };
}
