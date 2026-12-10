/**
 * GDAS Bali - Retreat Health Assessment receiver (Google Apps Script)
 *
 * What it does for every submission from the health-assessment web page:
 *   1. Builds a PDF of the guest's answers, with a summary for the ELC doctor on page 1.
 *   2. Saves the PDF in a Google Drive folder, in a subfolder per retreat.
 *   3. Emails the PDF to the team (and a copy to the guest, if they asked for one).
 *   4. Optionally logs one row per submission in a Google Sheet.
 *
 * Setup: see the setup guide. Fill in CONFIG, then Deploy > New deployment > Web app,
 * Execute as: Me, Who has access: Anyone. Paste the /exec URL into the web page (ENDPOINT).
 */

const CONFIG = {
  FOLDER_ID: 'PASTE_DRIVE_FOLDER_ID_HERE',       // Drive folder for the PDFs (from its URL)
  NOTIFY_TO: 'hayyi@thebalieden.com',            // team recipients, comma separated
  CC: '',                                        // optional, comma separated
  SHEET_ID: '',                                  // optional Google Sheet ID for a submissions log
  SEND_GUEST_COPY: true,                         // email the guest a copy when they tick the box
  FROM_NAME: 'GDAS Bali Health & Wellness',
  GUEST_REPLY_TO: 'hello@gdasbali.com',
  TIMEZONE: 'Asia/Makassar'
};

const GREEN = '#475638', BROWN = '#603813';

function doGet() {
  return ContentService.createTextOutput('GDAS Bali health assessment receiver is running.');
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.form !== 'gdas-health-assessment') throw new Error('Unknown form');
    if (d.website) return json_({ ok: true });                 // spam honeypot: ignore quietly
    if (!d.guest || !d.guest.name || !isEmail_(d.guest.email)) throw new Error('Name and a valid email are required');

    lock.waitLock(20000);
    const now = new Date();
    const stamp = Utilities.formatDate(now, CONFIG.TIMEZONE, 'yyyy-MM-dd HHmm');
    const fileName = stamp + ' - ' + safeName_(d.guest.name) + ' - ' + safeName_(d.retreat) + ' - Health Assessment.pdf';

    // Team PDF (with doctor summary) -> Drive + team email
    const teamPdf = toPdf_(buildHtml_(d, now, true), fileName);
    const folder = subfolder_(DriveApp.getFolderById(CONFIG.FOLDER_ID), d.retreat || 'Other');
    const file = folder.createFile(teamPdf);

    const f = d.flags || {};
    const yesCount = (f.yes || []).length;
    MailApp.sendEmail({
      to: CONFIG.NOTIFY_TO,
      cc: CONFIG.CC || undefined,
      replyTo: d.guest.email,
      name: CONFIG.FROM_NAME,
      subject: 'Health assessment: ' + d.guest.name + ' - ' + d.retreat + (yesCount ? ' (' + yesCount + ' to review)' : ''),
      htmlBody: teamEmail_(d, file.getUrl()),
      attachments: [teamPdf]
    });

    // Guest copy (answers only, no doctor summary)
    if (CONFIG.SEND_GUEST_COPY && d.guestCopy) {
      const guestPdf = toPdf_(buildHtml_(d, now, false), 'GDAS Bali - Your Health Assessment.pdf');
      MailApp.sendEmail({
        to: d.guest.email,
        replyTo: CONFIG.GUEST_REPLY_TO,
        name: CONFIG.FROM_NAME,
        subject: 'Your health assessment - GDAS Bali',
        htmlBody: guestEmail_(d),
        attachments: [guestPdf]
      });
    }

    if (CONFIG.SHEET_ID) {
      SpreadsheetApp.openById(CONFIG.SHEET_ID).getSheets()[0].appendRow([
        now, d.guest.name, d.guest.email, d.guest.phone || '', d.retreat, d.nights, d.guest.arrival || '',
        yesCount, f.phq2, f.gad2, f.stopBang === null ? '' : f.stopBang, file.getUrl()
      ]);
    }
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/* ------------------------------------------------------------------ */
/* PDF                                                                 */
/* ------------------------------------------------------------------ */

function toPdf_(html, name) {
  return Utilities.newBlob(html, 'text/html', 'assessment.html').getAs(MimeType.PDF).setName(name);
}

function buildHtml_(d, when, forTeam) {
  const f = d.flags || {};
  const dateStr = Utilities.formatDate(when, CONFIG.TIMEZONE, 'd MMMM yyyy, HH:mm');
  let h = '<html><head><meta charset="utf-8"><style>' +
    'body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;color:#1f1f1f}' +
    'h1{color:' + GREEN + ';font-size:18pt;margin:0 0 2px}' +
    '.sub{color:' + BROWN + ';font-size:11pt;margin:0 0 10px}' +
    '.meta{color:#666;font-size:8.5pt;margin-bottom:14px}' +
    'h2{background:' + GREEN + ';color:#fff;font-size:11pt;padding:6px 8px;margin:18px 0 6px}' +
    'h3{color:' + BROWN + ';font-size:10pt;margin:12px 0 4px;border-bottom:1px solid #d6dacd;padding-bottom:2px}' +
    'table{width:100%;border-collapse:collapse}' +
    'td{border-bottom:1px solid #e6e8df;padding:4px 6px;vertical-align:top}' +
    'td.q{width:62%}td.a{font-weight:bold}td.yes{color:#a3341f;font-weight:bold}' +
    '.box{border:1px solid #c5d4b0;background:#f1f6ea;padding:8px 10px;margin:8px 0}' +
    '.flag{color:#a3341f}' +
    '</style></head><body>';
  h += '<div style="color:' + GREEN + ';font-weight:bold;font-size:9pt;letter-spacing:1px">GDAS BALI &middot; HEALTH AND WELLNESS RESORT</div>';
  h += '<h1>Health Assessment Questionnaire</h1>';
  h += '<div class="sub">' + esc_(d.retreat) + ' &middot; ' + esc_(d.nights) + '</div>';
  h += '<div class="meta">' + esc_(d.guest.name) + ' &middot; ' + esc_(d.guest.email) + ' &middot; ' + esc_(d.guest.phone || '') +
       '<br>Submitted ' + esc_(dateStr) + ' (Bali time)</div>';

  if (forTeam) {
    h += '<h2>Summary for the ELC doctor</h2><div class="box">';
    h += '<b>PHQ-2 (mood):</b> ' + esc_(f.phq2) + (f.phq2 >= 3 ? ' <span class="flag">&ndash; 3 or more, follow up privately</span>' : '') + '<br>';
    h += '<b>GAD-2 (anxiety):</b> ' + esc_(f.gad2) + (f.gad2 >= 3 ? ' <span class="flag">&ndash; 3 or more, follow up privately</span>' : '') + '<br>';
    if (f.stopBang !== null && f.stopBang !== undefined) {
      h += '<b>STOP-Bang (sleep apnoea):</b> ' + esc_(f.stopBang) + ' of 8' + (f.stopBang >= 3 ? ' <span class="flag">&ndash; higher risk, discuss a sleep study</span>' : '') + '<br>';
    }
    h += '</div>';
    const yes = f.yes || [];
    h += '<h3>"Yes" answers to review (' + yes.length + ')</h3>';
    if (yes.length) {
      h += '<table>' + yes.map(function (y) {
        return '<tr><td class="q">' + esc_(y.q) + '<br><span style="color:#888;font-size:8pt">' + esc_(y.section) + '</span></td><td>' + esc_(y.d || '-') + '</td></tr>';
      }).join('') + '</table>';
    } else {
      h += '<p>None.</p>';
    }
    h += '<p style="color:#666;font-size:8.5pt">Clearance is recorded on the Part D sheet after the wellness consultation.</p>';
  }

  (d.sections || []).forEach(function (sec) {
    h += '<h2>' + esc_(sec.title) + '</h2><table>';
    (sec.rows || []).forEach(function (r) {
      if (r.type === 'sub') { h += '</table><h3>' + esc_(r.label) + '</h3><table>'; return; }
      const v = r.value === '' ? '-' : r.value;
      const cls = (r.type === 'yn' && r.value === 'Yes') ? 'yes' : 'a';
      h += '<tr><td class="q">' + esc_(r.label) + '</td><td class="' + cls + '">' + esc_(v) +
           (r.details ? '<br><span style="font-weight:normal">' + esc_(r.details) + '</span>' : '') + '</td></tr>';
    });
    h += '</table>';
  });
  h += '<p style="color:#888;font-size:8pt;margin-top:18px">Confidential health information. Handled in line with Indonesia\'s Personal Data Protection Law (Law No. 27 of 2022). The Bali Eden &middot; Eden Longevity Center &middot; GDAS Bali</p>';
  return h + '</body></html>';
}

/* ------------------------------------------------------------------ */
/* Emails                                                              */
/* ------------------------------------------------------------------ */

function teamEmail_(d, url) {
  const f = d.flags || {}, yes = f.yes || [];
  let h = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">';
  h += '<p>A new health assessment has been submitted.</p>';
  h += '<p><b>Guest:</b> ' + esc_(d.guest.name) + '<br><b>Retreat:</b> ' + esc_(d.retreat) + ', ' + esc_(d.nights) +
       '<br><b>Arrival:</b> ' + esc_(d.guest.arrival || '-') + '<br><b>Email:</b> ' + esc_(d.guest.email) +
       '<br><b>Phone:</b> ' + esc_(d.guest.phone || '-') + '</p>';
  h += '<p><b>To review:</b> ' + yes.length + ' "Yes" answer(s); PHQ-2 ' + esc_(f.phq2) + '; GAD-2 ' + esc_(f.gad2) +
       (f.stopBang !== null && f.stopBang !== undefined ? '; STOP-Bang ' + esc_(f.stopBang) + '/8' : '') + '</p>';
  if (yes.length) h += '<ul>' + yes.map(function (y) { return '<li>' + esc_(y.q) + (y.d ? ' &ndash; <i>' + esc_(y.d) + '</i>' : '') + '</li>'; }).join('') + '</ul>';
  h += '<p>The full PDF is attached and saved in Drive: <a href="' + url + '">open the file</a>.</p>';
  return h + '<p style="color:#888;font-size:12px">Confidential health information. Please do not forward outside the care team.</p></div>';
}

function guestEmail_(d) {
  const first = String(d.guest.name || '').split(' ')[0];
  return '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">' +
    '<p>Dear ' + esc_(first) + ',</p>' +
    '<p>Thank you for completing your health assessment for your ' + esc_(d.retreat) + '. A copy of your answers is attached.</p>' +
    '<p>Our Eden Longevity Center doctor will review it before your pre-arrival introduction. If anything about your health changes before you arrive, please reply to this email.</p>' +
    '<p>We look forward to welcoming you.<br>GDAS Bali Health &amp; Wellness Team</p></div>';
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function subfolder_(root, name) {
  const it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function esc_(t) { return String(t === undefined || t === null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function isEmail_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e || '').trim()); }
function safeName_(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 60); }

/** Run once from the editor to grant Drive and Mail permissions and test the setup. */
function testSetup() {
  const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID);
  Logger.log('Drive folder OK: ' + folder.getName());
  MailApp.sendEmail(CONFIG.NOTIFY_TO, 'GDAS health assessment - test', 'The health assessment receiver is set up correctly.');
  Logger.log('Test email sent to ' + CONFIG.NOTIFY_TO);
}
