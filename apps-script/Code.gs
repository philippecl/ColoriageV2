/**
 * Kids Coloring & Painting Print App — Google Apps Script Backend
 * Deployed as Web App (Execute as: Me, Access: Anyone).
 * All POST requests use text/plain with JSON stringified body to avoid CORS preflight.
 */

var MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
var ACCEPTED_MIME = ['image/png', 'image/jpeg', 'image/webp'];
var PIN_MAX_FAILS = 5;
var PIN_LOCK_MS = 15 * 60 * 1000;

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ok_(data) {
  return jsonResponse_({ ok: true, data: data });
}

function fail_(code, message, retryAfterSeconds) {
  var err = { code: code, message: message };
  if (typeof retryAfterSeconds === 'number') {
    err.retry_after_seconds = retryAfterSeconds;
  }
  return jsonResponse_({ ok: false, error: err });
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function sha256Hex_(str) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(str),
    Utilities.Charset.UTF_8
  );
  return digest
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function generateId_(prefix) {
  var now = new Date();
  var datePart = Utilities.formatDate(now, 'UTC', 'yyyyMMdd');
  var rand = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0');
  return prefix + '_' + datePart + '_' + rand;
}

function slugify_(str) {
  return String(str || 'drawing')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'drawing';
}

function extForMime_(mime) {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSheetRows_(sheetName) {
  var sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = values[i][j];
    }
    obj._rowIndex = i + 1;
    rows.push(obj);
  }
  return rows;
}

function getSettingsMap_() {
  var rows = getSheetRows_('Settings');
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    map[String(rows[i].key)] = String(rows[i].value);
  }
  return map;
}

function setSetting_(key, value) {
  var sheet = getSpreadsheet_().getSheetByName('Settings');
  var values = sheet.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(key)) {
      sheet.getRange(i + 1, 2).setValue(String(value));
      return;
    }
  }
  sheet.appendRow([String(key), String(value)]);
}

function parseBool_(v, fallback) {
  if (v === true || v === false) return v;
  var s = String(v).trim().toUpperCase();
  if (s === 'TRUE' || s === '1' || s === 'YES') return true;
  if (s === 'FALSE' || s === '0' || s === 'NO') return false;
  return fallback;
}

function readKids_() {
  return getSheetRows_('Kids')
    .map(function (r) {
      return {
        id: String(r.id),
        name: String(r.name),
        birthdate: String(r.birthdate),
        preferred_characters: String(r.preferred_characters || ''),
        avatar_emoji: String(r.avatar_emoji || '🎨'),
        accent_color: String(r.accent_color || '#3B82F6'),
        active: parseBool_(r.active, true),
        sort_order: Number(r.sort_order) || 0,
      };
    })
    .sort(function (a, b) {
      return a.sort_order - b.sort_order;
    });
}

function readDrawings_() {
  var kids = readKids_();
  return getSheetRows_('Drawings').map(function (r) {
    var assigned = [];
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      var kidId = String(k.id || '');
      var kidName = String(k.name || '');
      var val = r[kidId];
      if (val === undefined && kidName) val = r[kidName];
      if (val === undefined && kidName) val = r[kidName.toLowerCase()];
      if (val !== undefined) {
        var norm = String(val).trim().toLowerCase();
        if (norm === 'y' || norm === 'yes' || norm === 'true' || norm === '1') {
          assigned.push(kidId);
        }
      }
    }
    return {
      id: String(r.id),
      drive_file_id: String(r.drive_file_id),
      drive_url: String(r.drive_url || ''),
      min_age: Number(r.min_age) || 0,
      max_age: Number(r.max_age) || 12,
      character_fr: String(r.character_fr || ''),
      character_nl: String(r.character_nl || ''),
      subject_fr: String(r.subject_fr || ''),
      subject_nl: String(r.subject_nl || ''),
      orientation: String(r.orientation) === 'landscape' ? 'landscape' : 'portrait',
      width: Number(r.width) || 0,
      height: Number(r.height) || 0,
      source_url: String(r.source_url || ''),
      source_type: String(r.source_type || 'upload'),
      added_at: String(r.added_at || ''),
      active: parseBool_(r.active, true),
      assigned_kids: assigned,
    };
  });
}

function readCooldownsAndCounts_() {
  var rows = getSheetRows_('PrintLog');
  var cooldowns = {};
  var counts = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var kidId = String(r.kid_id || '');
    var drawingId = String(r.drawing_id || '');
    var ts = String(r.timestamp || '');
    var eventType = String(r.event_type || 'print') === 'reset' ? 'reset' : 'print';

    if (eventType === 'print' && drawingId) {
      counts[drawingId] = (counts[drawingId] || 0) + 1;
    }

    if (kidId && ts) {
      var prev = cooldowns[kidId];
      if (!prev || Date.parse(ts) >= Date.parse(prev.last_timestamp)) {
        cooldowns[kidId] = { last_timestamp: ts, event_type: eventType };
      }
    }
  }
  return { cooldowns: cooldowns, print_counts: counts };
}

function readPublicSettings_() {
  var map = getSettingsMap_();
  return {
    cooldown_minutes: Number(map.cooldown_minutes) >= 0 ? Number(map.cooldown_minutes) : 15,
    default_language: map.default_language === 'nl' ? 'nl' : 'fr',
    printer_setup_done: parseBool_(map.printer_setup_done, false),
    printer_note: map.printer_note || '',
  };
}

function getSearchQuota_() {
  var props = PropertiesService.getScriptProperties();
  var dateKey = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd');
  var cap = Number(props.getProperty('SEARCH_DAILY_CAP')) || 30;
  var used = Number(props.getProperty('SEARCH_COUNT_' + dateKey)) || 0;
  return {
    used: used,
    cap: cap,
    remaining: Math.max(0, cap - used),
    date: dateKey,
  };
}

function checkPinWithLockout_(pin) {
  var props = PropertiesService.getScriptProperties();
  var nowMs = Date.now();
  var lockedUntil = Number(props.getProperty('PIN_LOCKED_UNTIL') || 0);
  if (lockedUntil > nowMs) {
    return {
      ok: false,
      code: 'LOCKED_OUT',
      message: 'Too many failed PIN attempts.',
      retry_after_seconds: Math.ceil((lockedUntil - nowMs) / 1000),
    };
  }

  var settings = getSettingsMap_();
  var expectedHash = settings.parent_pin_hash || sha256Hex_('1234');
  var submittedHash = sha256Hex_(String(pin || ''));

  if (submittedHash === expectedHash) {
    props.setProperty('PIN_FAIL_COUNT', '0');
    props.deleteProperty('PIN_LOCKED_UNTIL');
    return {
      ok: true,
      pin_is_default: parseBool_(settings.pin_is_default, true),
    };
  }

  var fails = Number(props.getProperty('PIN_FAIL_COUNT') || 0) + 1;
  props.setProperty('PIN_FAIL_COUNT', String(fails));
  if (fails >= PIN_MAX_FAILS) {
    var until = nowMs + PIN_LOCK_MS;
    props.setProperty('PIN_LOCKED_UNTIL', String(until));
    props.setProperty('PIN_FAIL_COUNT', '0');
    return {
      ok: false,
      code: 'LOCKED_OUT',
      message: 'PIN locked for 15 minutes.',
      retry_after_seconds: Math.ceil(PIN_LOCK_MS / 1000),
    };
  }

  return {
    ok: false,
    code: 'UNAUTHORIZED',
    message: 'Invalid PIN.',
  };
}

function requirePin_(pin) {
  var check = checkPinWithLockout_(pin);
  if (!check.ok) {
    return fail_(check.code, check.message, check.retry_after_seconds);
  }
  return null;
}

function detectImageDimensions_(bytes, mimeType) {
  try {
    var u = bytes.map(function (b) {
      return b < 0 ? b + 256 : b;
    });
    if (mimeType === 'image/png' && u.length >= 24) {
      var w = (u[16] << 24) | (u[17] << 16) | (u[18] << 8) | u[19];
      var h = (u[20] << 24) | (u[21] << 16) | (u[22] << 8) | u[23];
      if (w > 0 && h > 0) return { width: w, height: h };
    }
    if (mimeType === 'image/jpeg' && u.length > 4 && u[0] === 0xff && u[1] === 0xd8) {
      var i = 2;
      while (i + 9 < u.length) {
        if (u[i] !== 0xff) break;
        var marker = u[i + 1];
        var len = (u[i + 2] << 8) | u[i + 3];
        if (marker === 0xc0 || marker === 0xc2) {
          var jh = (u[i + 5] << 8) | u[i + 6];
          var jw = (u[i + 7] << 8) | u[i + 8];
          if (jw > 0 && jh > 0) return { width: jw, height: jh };
          break;
        }
        if (len < 2) break;
        i += 2 + len;
      }
    }
    if (mimeType === 'image/webp' && u.length >= 30) {
      var chunk = String.fromCharCode(u[12], u[13], u[14], u[15]);
      if (chunk === 'VP8X') {
        var xw = 1 + (u[24] | (u[25] << 8) | (u[26] << 16));
        var xh = 1 + (u[27] | (u[28] << 8) | (u[29] << 16));
        return { width: xw, height: xh };
      }
    }
  } catch (e) {
    // Fallback below
  }
  return { width: 0, height: 0 };
}

function getDriveFolder_() {
  var folderId = PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID');
  if (!folderId) throw new Error('DRIVE_FOLDER_ID is not configured in ScriptProperties.');
  return DriveApp.getFolderById(folderId);
}

/**
 * One-click initialization function. Run once from Apps Script editor.
 */
function setupSheet() {
  var ss = getSpreadsheet_();

  function ensureSheet(name, headers) {
    var sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(headers);
    }
    return sh;
  }

  var kidsSheet = ensureSheet('Kids', [
    'id',
    'name',
    'birthdate',
    'preferred_characters',
    'avatar_emoji',
    'accent_color',
    'active',
    'sort_order',
  ]);
  if (kidsSheet.getLastRow() === 1) {
    kidsSheet.appendRow(['sasha', 'Sasha', '2018-07', 'Pokemon, Harry Potter, Stitch', '🦊', '#F97316', 'TRUE', 1]);
    kidsSheet.appendRow(['eliott', 'Eliott', '2021-12', 'Pokemon, Pat Patrouille, Dinosaure', '🚀', '#3B82F6', 'TRUE', 2]);
    kidsSheet.appendRow(['stijn', 'Stijn', '2023-12', 'Pat Patrouille, Bluey, Peppa', '🐻', '#10B981', 'TRUE', 3]);
  }

  ensureSheet('Drawings', [
    'id',
    'drive_file_id',
    'drive_url',
    'min_age',
    'max_age',
    'character_fr',
    'character_nl',
    'subject_fr',
    'subject_nl',
    'orientation',
    'width',
    'height',
    'source_url',
    'source_type',
    'added_at',
    'active',
    'sasha',
    'eliott',
    'stijn',
  ]);

  ensureSheet('PrintLog', ['id', 'timestamp', 'kid_id', 'drawing_id', 'event_type', 'override_by_parent']);

  var settingsSheet = ensureSheet('Settings', ['key', 'value']);
  if (settingsSheet.getLastRow() === 1) {
    settingsSheet.appendRow(['cooldown_minutes', '15']);
    settingsSheet.appendRow(['default_language', 'fr']);
    settingsSheet.appendRow(['parent_pin_hash', sha256Hex_('1234')]);
    settingsSheet.appendRow(['pin_is_default', 'TRUE']);
    settingsSheet.appendRow(['printer_setup_done', 'FALSE']);
    settingsSheet.appendRow(['printer_note', '']);
  }
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'bootstrap';

    if (action === 'bootstrap') {
      var stats = readCooldownsAndCounts_();
      return ok_({
        kids: readKids_(),
        drawings: readDrawings_(),
        cooldowns: stats.cooldowns,
        settings: readPublicSettings_(),
        server_time: new Date().toISOString(),
      });
    }

    if (action === 'getImageData') {
      var fileId = e && e.parameter && e.parameter.drive_file_id;
      if (!fileId) return fail_('BAD_REQUEST', 'Missing drive_file_id.');
      // Security: only allow reading Drive files registered in Drawings sheet
      var drawings = readDrawings_();
      var allowed = drawings.some(function (d) {
        return d.drive_file_id === String(fileId);
      });
      if (!allowed) return fail_('NOT_FOUND', 'Drawing not found.');

      var file = DriveApp.getFileById(String(fileId));
      var blob = file.getBlob();
      var mime = blob.getContentType();
      var b64 = Utilities.base64Encode(blob.getBytes());
      return ok_({
        mime_type: mime,
        data_url: 'data:' + mime + ';base64,' + b64,
      });
    }

    return fail_('UNKNOWN_ACTION', 'Unknown GET action: ' + action);
  } catch (err) {
    return fail_('SERVER_ERROR', String(err && err.message ? err.message : err));
  }
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents;
    if (!raw) return fail_('BAD_REQUEST', 'Missing request body.');
    var body = JSON.parse(raw);
    var action = body.action;

    if (action === 'verifyPin') {
      var res = checkPinWithLockout_(body.pin);
      if (!res.ok) return fail_(res.code, res.message, res.retry_after_seconds);
      return ok_({ valid: true, pin_is_default: res.pin_is_default });
    }

    if (action === 'logPrint') {
      var override = Boolean(body.override_by_parent);
      if (override) {
        var authErr = requirePin_(body.pin);
        if (authErr) return authErr;
      }
      return withLock_(function () {
        var sheet = getSpreadsheet_().getSheetByName('PrintLog');
        var printId = generateId_('prt');
        var ts = new Date().toISOString();
        sheet.appendRow([printId, ts, String(body.kid_id || ''), String(body.drawing_id || ''), 'print', override ? 'TRUE' : 'FALSE']);
        return ok_({
          print_id: printId,
          cooldown: { last_timestamp: ts, event_type: 'print' },
          server_time: ts,
        });
      });
    }

    // All remaining POST actions require parent PIN
    var pinErr = requirePin_(body.pin);
    if (pinErr) return pinErr;

    if (action === 'getParentData') {
      var stats = readCooldownsAndCounts_();
      var settingsMap = getSettingsMap_();
      var folderId = PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID') || '';
      return ok_({
        kids: readKids_(),
        drawings: readDrawings_(),
        cooldowns: stats.cooldowns,
        print_counts: stats.print_counts,
        settings: readPublicSettings_(),
        sheet_url: getSpreadsheet_().getUrl(),
        drive_folder_url: folderId ? 'https://drive.google.com/drive/folders/' + folderId : '',
        search_quota: getSearchQuota_(),
        pin_is_default: parseBool_(settingsMap.pin_is_default, true),
        server_time: new Date().toISOString(),
      });
    }

    if (action === 'syncDriveFolder') {
      return ok_(syncDriveFolder());
    }

    if (action === 'searchImages') {
      var props = PropertiesService.getScriptProperties();
      var provider = String(props.getProperty('SEARCH_PROVIDER') || 'google_cse').toLowerCase();
      var apiKey = props.getProperty('SEARCH_API_KEY');
      if (!apiKey) return fail_('CONFIG_ERROR', 'SEARCH_API_KEY not configured.');
      var quota = getSearchQuota_();
      if (quota.remaining <= 0) return fail_('QUOTA_EXCEEDED', 'Daily search cap reached.');

      var q = String(body.query || '').trim();
      if (!q) return fail_('BAD_REQUEST', 'Empty query.');
      var lang = body.lang === 'nl' ? 'nl' : 'fr';
      var images = [];

      if (provider === 'google_cse') {
        var cx = props.getProperty('SEARCH_CX');
        if (!cx) return fail_('CONFIG_ERROR', 'SEARCH_CX (Programmable Search Engine ID) not configured.');
        var num = Math.min(Number(body.count) || 10, 10);
        var cseUrl =
          'https://www.googleapis.com/customsearch/v1' +
          '?key=' + encodeURIComponent(apiKey) +
          '&cx=' + encodeURIComponent(cx) +
          '&searchType=image' +
          '&safe=active' +
          '&num=' + num +
          '&hl=' + encodeURIComponent(lang) +
          '&gl=' + encodeURIComponent(lang === 'nl' ? 'be' : 'fr') +
          '&q=' + encodeURIComponent(q);
        var cseResp = UrlFetchApp.fetch(cseUrl, { muteHttpExceptions: true });
        if (cseResp.getResponseCode() !== 200) {
          return fail_('SEARCH_ERROR', 'Google Custom Search returned HTTP ' + cseResp.getResponseCode());
        }
        var cseParsed = JSON.parse(cseResp.getContentText());
        images = (cseParsed.items || []).map(function (item) {
          var img = item.image || {};
          var domain = '';
          try {
            domain = String(item.displayLink || img.contextLink || '').replace(/^https?:\/\//, '').split('/')[0];
          } catch (err) {}
          return {
            title: String(item.title || ''),
            image_url: String(item.link || ''),
            thumbnail_url: String(img.thumbnailLink || item.link || ''),
            width: Number(img.width) || 0,
            height: Number(img.height) || 0,
            source_domain: domain,
          };
        });
      } else {
        var resp = UrlFetchApp.fetch('https://google.serper.dev/images', {
          method: 'post',
          contentType: 'application/json',
          headers: { 'X-API-KEY': apiKey },
          payload: JSON.stringify({
            q: q,
            num: Math.min(Number(body.count) || 20, 20),
            gl: lang === 'nl' ? 'be' : 'fr',
            hl: lang,
            safe: 'active',
          }),
          muteHttpExceptions: true,
        });
        if (resp.getResponseCode() !== 200) {
          return fail_('SEARCH_ERROR', 'Search API returned HTTP ' + resp.getResponseCode());
        }
        var parsed = JSON.parse(resp.getContentText());
        images = (parsed.images || []).map(function (item) {
          var domain = '';
          try {
            domain = String(item.domain || item.link || '').replace(/^https?:\/\//, '').split('/')[0];
          } catch (err) {}
          return {
            title: String(item.title || ''),
            image_url: String(item.imageUrl || ''),
            thumbnail_url: String(item.thumbnailUrl || item.imageUrl || ''),
            width: Number(item.imageWidth) || 0,
            height: Number(item.imageHeight) || 0,
            source_domain: domain,
          };
        });
      }

      props.setProperty('SEARCH_COUNT_' + quota.date, String(quota.used + 1));
      return ok_({ results: images, search_quota: getSearchQuota_() });
    }

    if (action === 'addDrawingFromUrl') {
      var imageUrl = String(body.image_url || '').trim();
      if (!imageUrl) return fail_('BAD_REQUEST', 'Missing image_url.');
      var imgResp = UrlFetchApp.fetch(imageUrl, { muteHttpExceptions: true, followRedirects: true });
      if (imgResp.getResponseCode() !== 200) {
        return fail_('HOTLINK_BLOCKED', 'Could not download image (HTTP ' + imgResp.getResponseCode() + ').');
      }
      var blob = imgResp.getBlob();
      var mime = String(blob.getContentType() || '').split(';')[0].trim().toLowerCase();
      if (ACCEPTED_MIME.indexOf(mime) === -1) return fail_('INVALID_MIME_TYPE', 'Unsupported MIME: ' + mime);
      var bytes = blob.getBytes();
      if (bytes.length > MAX_UPLOAD_BYTES) return fail_('FILE_TOO_LARGE', 'Image exceeds 10 MB.');

      return saveDrawingBlob_(blob, mime, bytes, body.metadata || {}, imageUrl, 'search');
    }

    if (action === 'addDrawingUpload') {
      var uMime = String(body.mime_type || '').toLowerCase();
      if (ACCEPTED_MIME.indexOf(uMime) === -1) return fail_('INVALID_MIME_TYPE', 'Unsupported MIME: ' + uMime);
      var rawBytes = Utilities.base64Decode(String(body.base64_data || ''));
      if (rawBytes.length > MAX_UPLOAD_BYTES) return fail_('FILE_TOO_LARGE', 'Image exceeds 10 MB.');
      var uBlob = Utilities.newBlob(rawBytes, uMime, String(body.filename || 'upload'));
      return saveDrawingBlob_(uBlob, uMime, rawBytes, body.metadata || {}, '', 'upload');
    }

    if (action === 'updateDrawing') {
      return withLock_(function () {
        var sheet = getSpreadsheet_().getSheetByName('Drawings');
        var rows = getSheetRows_('Drawings');
        var target = rows.find(function (r) {
          return String(r.id) === String(body.id);
        });
        if (!target) return fail_('NOT_FOUND', 'Drawing not found.');
        var m = body.metadata || {};
        var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
        headers.forEach(function (h, idx) {
          if (h === 'active' && typeof m.active === 'boolean') {
            sheet.getRange(target._rowIndex, idx + 1).setValue(m.active ? 'TRUE' : 'FALSE');
          } else if (m[h] !== undefined) {
            sheet.getRange(target._rowIndex, idx + 1).setValue(m[h]);
          }
        });
        return ok_({ id: String(body.id) });
      });
    }

    if (action === 'deleteDrawing') {
      return withLock_(function () {
        var sheet = getSpreadsheet_().getSheetByName('Drawings');
        var rows = getSheetRows_('Drawings');
        var target = rows.find(function (r) {
          return String(r.id) === String(body.id);
        });
        if (!target) return fail_('NOT_FOUND', 'Drawing not found.');
        try {
          DriveApp.getFileById(String(target.drive_file_id)).setTrashed(true);
        } catch (err) {
          // Ignore already trashed file errors
        }
        sheet.deleteRow(target._rowIndex);
        return ok_({ deleted: String(body.id) });
      });
    }

    if (action === 'upsertKid') {
      return withLock_(function () {
        var k = body.kid || {};
        var sheet = getSpreadsheet_().getSheetByName('Kids');
        var rows = getSheetRows_('Kids');
        var kidId = String(k.id || generateId_('kid'));
        var existing = rows.find(function (r) {
          return String(r.id) === kidId;
        });
        var vals = [
          kidId,
          String(k.name || ''),
          String(k.birthdate || ''),
          String(k.preferred_characters || ''),
          String(k.avatar_emoji || '🎨'),
          String(k.accent_color || '#3B82F6'),
          k.active === false ? 'FALSE' : 'TRUE',
          Number(k.sort_order) || rows.length + 1,
        ];
        if (existing) {
          sheet.getRange(existing._rowIndex, 1, 1, vals.length).setValues([vals]);
        } else {
          sheet.appendRow(vals);
        }
        return ok_({ id: kidId });
      });
    }

    if (action === 'resetCooldown') {
      return withLock_(function () {
        var sheet = getSpreadsheet_().getSheetByName('PrintLog');
        var ts = new Date().toISOString();
        sheet.appendRow([generateId_('prt'), ts, String(body.kid_id || ''), '', 'reset', 'TRUE']);
        return ok_({ cooldown: { last_timestamp: ts, event_type: 'reset' } });
      });
    }

    if (action === 'updateSettings') {
      return withLock_(function () {
        var s = body.settings || {};
        if (s.cooldown_minutes !== undefined) setSetting_('cooldown_minutes', String(Number(s.cooldown_minutes)));
        if (s.default_language === 'fr' || s.default_language === 'nl') setSetting_('default_language', s.default_language);
        if (s.printer_setup_done !== undefined) setSetting_('printer_setup_done', s.printer_setup_done ? 'TRUE' : 'FALSE');
        if (s.printer_note !== undefined) setSetting_('printer_note', String(s.printer_note));
        return ok_(readPublicSettings_());
      });
    }

    if (action === 'changePin') {
      var newPin = String(body.new_pin || '');
      if (!/^\d{4,8}$/.test(newPin)) return fail_('BAD_REQUEST', 'PIN must be 4-8 numeric digits.');
      return withLock_(function () {
        setSetting_('parent_pin_hash', sha256Hex_(newPin));
        setSetting_('pin_is_default', 'FALSE');
        return ok_({ changed: true });
      });
    }

    return fail_('UNKNOWN_ACTION', 'Unknown POST action: ' + action);
  } catch (err) {
    return fail_('SERVER_ERROR', String(err && err.message ? err.message : err));
  }
}

/**
 * Scans DRIVE_FOLDER_ID for PNG/JPEG/WebP images not yet listed in the Drawings
 * sheet and registers them with default metadata so they appear in the app.
 * Can be run manually from the Apps Script editor or called via POST syncDriveFolder.
 */
function syncDriveFolder() {
  return withLock_(function () {
    var folder = getDriveFolder_();
    var sheet = getSpreadsheet_().getSheetByName('Drawings');
    var existingRows = getSheetRows_('Drawings');
    var existingFileIds = {};
    for (var i = 0; i < existingRows.length; i++) {
      existingFileIds[String(existingRows[i].drive_file_id)] = true;
    }

    var files = folder.getFiles();
    var added = 0;
    var nowIso = new Date().toISOString();

    while (files.hasNext()) {
      var file = files.next();
      if (file.isTrashed()) continue;
      var fileId = file.getId();
      if (existingFileIds[fileId]) continue;

      var mime = String(file.getMimeType() || '').toLowerCase();
      if (ACCEPTED_MIME.indexOf(mime) === -1) continue;

      var blob = file.getBlob();
      var bytes = blob.getBytes();
      var dims = detectImageDimensions_(bytes, mime);
      var orientation = dims.width > 0 && dims.width > dims.height ? 'landscape' : 'portrait';
      var baseName = String(file.getName() || 'Coloriage')
        .replace(/\.[^/.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();

      sheet.appendRow([
        generateId_('drw'),
        fileId,
        file.getUrl(),
        3,
        10,
        '',
        '',
        baseName || 'Coloriage',
        baseName || 'Kleurplaat',
        orientation,
        dims.width,
        dims.height,
        '',
        'drive_sync',
        nowIso,
        'TRUE',
      ]);
      added++;
    }

    return { added: added };
  });
}

function saveDrawingBlob_(blob, mime, bytes, meta, sourceUrl, sourceType) {
  return withLock_(function () {
    var folder = getDriveFolder_();
    var id = generateId_('drw');
    var slug = slugify_(meta.subject_fr || meta.subject_nl || 'drawing');
    var fileName = id + '_' + slug + '.' + extForMime_(mime);
    blob.setName(fileName);
    var file = folder.createFile(blob);
    var dims = detectImageDimensions_(bytes, mime);
    var w = Number(meta.width) || dims.width;
    var h = Number(meta.height) || dims.height;
    var orientation = meta.orientation === 'landscape' || (w > 0 && w > h) ? 'landscape' : 'portrait';
    var ts = new Date().toISOString();
    var sheet = getSpreadsheet_().getSheetByName('Drawings');

    sheet.appendRow([
      id,
      file.getId(),
      file.getUrl(),
      Number(meta.min_age) || 3,
      Number(meta.max_age) || 10,
      String(meta.character_fr || ''),
      String(meta.character_nl || ''),
      String(meta.subject_fr || ''),
      String(meta.subject_nl || ''),
      orientation,
      w,
      h,
      sourceUrl,
      sourceType,
      ts,
      'TRUE',
    ]);

    return ok_({
      id: id,
      drive_file_id: file.getId(),
      drive_url: file.getUrl(),
      width: w,
      height: h,
      orientation: orientation,
      added_at: ts,
    });
  });
}
