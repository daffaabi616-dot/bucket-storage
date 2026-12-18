'use strict';

/**
 * Parser multipart/form-data sederhana tanpa dependensi eksternal.
 * Mendukung banyak file dan field teks.
 */
function parseMultipart(buffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!match) return null;
  const boundary = Buffer.from(`--${(match[1] || match[2]).trim()}`);

  const fields = {};
  const files = [];
  let cursor = buffer.indexOf(boundary);

  while (cursor !== -1) {
    let start = cursor + boundary.length;

    // Boundary penutup: --boundary--
    if (buffer[start] === 0x2d && buffer[start + 1] === 0x2d) break;
    if (buffer[start] === 0x0d && buffer[start + 1] === 0x0a) start += 2;
    else if (buffer[start] === 0x0a) start += 1;

    const next = buffer.indexOf(boundary, start);
    if (next === -1) break;

    let end = next;
    if (buffer[end - 2] === 0x0d && buffer[end - 1] === 0x0a) end -= 2;
    else if (buffer[end - 1] === 0x0a) end -= 1;

    const part = buffer.subarray(start, end);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd === -1) {
      cursor = next;
      continue;
    }

    const headerText = part.subarray(0, headerEnd).toString('utf8');
    const body = Buffer.from(part.subarray(headerEnd + 4));

    const disposition = (/content-disposition:([^\r\n]*)/i.exec(headerText) || [])[1] || '';
    const nameMatch = /\bname="([^"]*)"/i.exec(disposition);
    const filenameMatch = /\bfilename="([^"]*)"/i.exec(disposition);
    const typeMatch = (/content-type:\s*([^\r\n;]+)/i.exec(headerText) || [])[1] || '';
    const fieldName = nameMatch ? nameMatch[1] : '';

    if (filenameMatch) {
      files.push({
        fieldName,
        filename: filenameMatch[1],
        contentType: typeMatch.trim() || 'application/octet-stream',
        data: body,
      });
    } else if (fieldName) {
      fields[fieldName] = body.toString('utf8');
    }

    cursor = next;
  }

  return { fields, files };
}

module.exports = { parseMultipart };
